// --- 業務邏輯：所有操作都限定在登入者（email）自己的資料 ---

// 寫入期間鎖定，避免兩人同時存檔互相覆蓋
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

// 前端（樂觀更新）會自行產生 ID；格式正確才採用，否則由後台產生
function clientId_(id, prefix) {
  return typeof id === 'string' && new RegExp(`^${prefix}_[A-Za-z0-9-]{6,64}$`).test(id) ? id : newId_(prefix);
}

// 有同 ID 資料：屬於自己則回傳該列，屬於別人則拒絕；沒有則回傳 null（視為新增）
function findExisting_(table, email, id) {
  if (!id) return null;
  const row = table.rows.find(r => r.id === id);
  if (row && row.owner !== email) throw new AppError_('NOT_FOUND', '找不到資料或沒有權限');
  return row || null;
}

function findOwned_(table, email, id) {
  const row = table.rows.find(r => r.id === id && r.owner === email);
  if (!row) throw new AppError_('NOT_FOUND', '找不到資料或沒有權限');
  return row;
}

function stripPrivate_(row) {
  const { _row, owner, ...rest } = row;
  return rest;
}

// --- 前端資料格式轉換 ---
function vehicleToClient_(row) {
  const { createdAt, updatedAt, ...v } = stripPrivate_(row);
  return v;
}

function itemToClient_(row) {
  const { updatedAt, calendarEventId, notified, ...item } = stripPrivate_(row);
  return item;
}

// 試算表為平面欄位，前端的紀錄把加油 / 保養細節放在 details
function recordToClient_(row) {
  const r = stripPrivate_(row);
  let details = {};
  if (r.type === 'fuel') {
    details = { liters: r.liters || 0, pricePerLiter: r.pricePerLiter || 0, isFullTank: r.isFullTank };
  } else if (r.type === 'maintenance') {
    details = { itemIds: r.itemIds, parts: r.parts || [] };
  }
  return {
    id: r.id, vehicleId: r.vehicleId, date: r.date, mileage: r.mileage, type: r.type,
    title: r.title, amount: r.amount, vendor: r.vendor, notes: r.notes, details,
    itemsBefore: beforeMap_(r.itemsBefore)
  };
}

function recordFromClient_(rec) {
  const d = rec.details || {};
  return {
    date: rec.date, mileage: rec.mileage, type: rec.type, title: rec.title,
    amount: rec.amount, vendor: rec.vendor, notes: rec.notes,
    liters: rec.type === 'fuel' ? d.liters : '',
    pricePerLiter: rec.type === 'fuel' ? d.pricePerLiter : '',
    isFullTank: rec.type === 'fuel' ? !!d.isFullTank : false,
    itemIds: rec.type === 'maintenance' ? d.itemIds || [] : [],
    parts: rec.type === 'maintenance' ? cleanParts_(d.parts) : []
  };
}

// 保養項目明細：[{ name, spec, price, itemId? }]；itemId 為連結的保養項目
function cleanParts_(parts) {
  return (Array.isArray(parts) ? parts : [])
    .map(p => {
      const part = { name: String(p.name || '').trim(), spec: String(p.spec || '').trim(), price: Number(p.price) || 0 };
      if (p.itemId) part.itemId = String(p.itemId);
      return part;
    })
    .filter(p => p.name);
}

// 「更新前狀態」：{ 項目ID: { lastDate, lastKm } }，空白欄讀回來是 []
function beforeMap_(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

// 刪除保養紀錄後退回項目的上次日期與里程：
// 只處理「目前狀態就是這筆紀錄設定的」項目（之後手動改過或有更新的紀錄就不動），
// 改成剩下紀錄中最新的一筆，或這筆紀錄存下的更新前狀態（可能是尚未記錄）；兩者都沒有就維持原樣
// ids 指定只處理哪些項目（編輯紀錄時用），預設為這筆紀錄的所有項目
function revertItemsAfterDelete_(email, rec, ids = rec.itemIds || []) {
  if (rec.type !== 'maintenance' || !ids.length) return;
  const items = readTable_('items');
  const remaining = readTable_('records').rows.filter(r => r.owner === email && r.vehicleId === rec.vehicleId && r.type === 'maintenance' && r.id !== rec.id);
  const before = beforeMap_(rec.itemsBefore);
  ids.forEach(id => {
    const it = items.rows.find(r => r.id === id && r.owner === email);
    if (!it || String(it.lastDate) !== String(rec.date) || Number(it.lastKm || 0) !== Number(rec.mileage || 0)) return;
    const candidates = remaining
      .filter(r => (r.itemIds || []).indexOf(id) !== -1)
      .map(r => ({ lastDate: String(r.date), lastKm: Number(r.mileage) || 0 }));
    if (before[id]) candidates.push({ lastDate: String(before[id].lastDate || ''), lastKm: Number(before[id].lastKm) || 0 });
    if (!candidates.length) return;
    candidates.sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.lastKm - a.lastKm);
    updateRow_(items, it._row, { lastDate: candidates[0].lastDate, lastKm: candidates[0].lastKm, updatedAt: new Date() });
  });
}

// 編輯保養紀錄後同步項目：移除的項目、或日期 / 里程改過的紀錄先退回，再套用這筆紀錄還沒更新過的項目；
// 已更新過且沒有變動的項目不動，保留使用者之後手動改的日期。回傳新的「更新前狀態」
function syncItemsAfterEdit_(email, old, rec) {
  const oldIds = old.type === 'maintenance' ? old.itemIds || [] : [];
  const newIds = rec.itemIds || [];
  const moved = String(old.date) !== String(rec.date) || Number(old.mileage || 0) !== Number(rec.mileage || 0);
  const isSetBy = (it, r) => String(it.lastDate) === String(r.date) && Number(it.lastKm || 0) === Number(r.mileage || 0);

  const reset = oldIds.filter(id => moved || newIds.indexOf(id) === -1);
  revertItemsAfterDelete_(email, old, reset);
  const before = { ...beforeMap_(old.itemsBefore) };
  reset.forEach(id => { delete before[id]; });

  const items = readTable_('items');
  newIds.filter(id => !(id in before)).forEach(id => {
    const it = items.rows.find(r => r.id === id && r.owner === email && r.vehicleId === old.vehicleId);
    if (!it || isSetBy(it, rec)) return;
    // 退不回去（舊紀錄沒存更新前狀態）的項目仍停在修改前的日期，直接改成新的
    const stuck = reset.indexOf(id) !== -1 && isSetBy(it, old);
    if (!stuck && !isNewerChange_(rec, it)) return;
    if (!stuck) before[id] = { lastDate: it.lastDate || '', lastKm: Number(it.lastKm) || 0 };
    updateRow_(items, it._row, { lastKm: rec.mileage, lastDate: rec.date, updatedAt: new Date() });
  });
  return before;
}

// 補登較舊的保養紀錄時，不覆蓋項目較新的「上次更換」
function isNewerChange_(record, item) {
  if (!item.lastDate) return true;
  const recDate = String(record.date);
  const itemDate = String(item.lastDate);
  return recDate > itemDate || (recDate === itemDate && Number(record.mileage) >= Number(item.lastKm || 0));
}

function pick_(obj, keys) {
  const out = {};
  keys.forEach(k => { if (k in obj) out[k] = obj[k]; });
  return out;
}

const VEHICLE_FIELDS = ['name', 'plate', 'type', 'year', 'currentMileage', 'notes'];
const ITEM_FIELDS = ['name', 'appliance', 'category', 'intervalKm', 'intervalMonths', 'intervalWeeks', 'lastKm', 'lastDate', 'notes'];

// --- 讀取全部 ---
function svcBootstrap_(email) {
  const own = rows => rows.filter(r => r.owner === email);
  return {
    vehicles: own(readTable_('vehicles').rows).map(vehicleToClient_),
    maintenanceItems: own(readTable_('items').rows).map(itemToClient_),
    records: own(readTable_('records').rows).map(recordToClient_)
  };
}

// --- 車輛 ---
function svcSaveVehicle_(email, data) {
  return withLock_(() => {
    const table = readTable_('vehicles');
    const now = new Date();
    const existing = findExisting_(table, email, data.id);
    if (existing) {
      const row = existing;
      const changes = { ...pick_(data, VEHICLE_FIELDS), updatedAt: now };
      updateRow_(table, row._row, changes);
      // 里程變動會影響到期日推算；車名 / 車牌變動需更新日曆事件標題
      const renamed = ('name' in data && data.name !== row.name) || ('plate' in data && data.plate !== row.plate);
      return { vehicle: vehicleToClient_({ ...row, ...changes }), items: refreshDueDates_(email, row.id, true, renamed) };
    }
    const row = {
      ...pick_(data, VEHICLE_FIELDS),
      id: clientId_(data.id, 'v'), owner: email,
      initialMileage: data.currentMileage || 0,
      createdAt: now, updatedAt: now
    };
    appendRows_(table, [row]);
    return { vehicle: vehicleToClient_(row), items: [] };
  });
}

// 一併刪除該車的保養項目與紀錄
function svcDeleteVehicle_(email, vehicleId) {
  return withLock_(() => {
    const vehicles = readTable_('vehicles');
    const row = findOwned_(vehicles, email, vehicleId);
    readTable_('items').rows
      .filter(r => r.owner === email && r.vehicleId === vehicleId)
      .forEach(r => deleteItemEvent_(r.calendarEventId));
    ['records', 'items'].forEach(key => {
      const table = readTable_(key);
      deleteRows_(table, table.rows.filter(r => r.owner === email && r.vehicleId === vehicleId).map(r => r._row));
    });
    deleteRows_(vehicles, [row._row]);
    return { id: vehicleId };
  });
}

// --- 保養項目 ---
function svcSaveItem_(email, data) {
  return withLock_(() => {
    const table = readTable_('items');
    const now = new Date();
    const existing = findExisting_(table, email, data.id);
    if (existing) {
      const row = existing;
      const changes = { ...pick_(data, ITEM_FIELDS), updatedAt: now };
      updateRow_(table, row._row, changes);
      return { item: refreshDueDates_(email, row.vehicleId, true, [row.id]).find(it => it.id === row.id) };
    }
    findOwned_(readTable_('vehicles'), email, data.vehicleId);
    const row = { ...pick_(data, ITEM_FIELDS), id: clientId_(data.id, 'item'), owner: email, vehicleId: data.vehicleId, updatedAt: now };
    appendRows_(table, [row]);
    return { item: refreshDueDates_(email, data.vehicleId).find(it => it.id === row.id) };
  });
}

function svcDeleteItem_(email, itemId) {
  return withLock_(() => {
    const table = readTable_('items');
    const row = findOwned_(table, email, itemId);
    deleteItemEvent_(row.calendarEventId);
    deleteRows_(table, [row._row]);
    return { id: itemId };
  });
}

// --- 用車紀錄 ---
// 新增紀錄時：里程較高則更新車輛里程；保養紀錄重設勾選項目的上次里程與日期
// 回傳 { record, vehicle, items } 讓前端一次更新
function svcSaveRecord_(email, data) {
  return withLock_(() => {
    const records = readTable_('records');
    const now = new Date();

    const existing = findExisting_(records, email, data.id);
    if (existing) {
      const row = existing;
      const changes = { ...recordFromClient_(data), updatedAt: now };
      changes.itemsBefore = syncItemsAfterEdit_(email, row, changes);
      updateRow_(records, row._row, changes);
      const result = { record: recordToClient_({ ...row, ...changes }) };
      // 里程改高時與新增紀錄相同，一併更新車輛里程
      const vehicleTable = readTable_('vehicles');
      const vRow = vehicleTable.rows.find(r => r.id === row.vehicleId && r.owner === email);
      if (vRow && Number(changes.mileage) > Number(row.mileage || 0) && Number(changes.mileage) > Number(vRow.currentMileage || 0)) {
        updateRow_(vehicleTable, vRow._row, { currentMileage: changes.mileage, updatedAt: now });
        result.vehicle = { ...vehicleToClient_(vRow), currentMileage: Number(changes.mileage) };
      }
      result.items = refreshDueDates_(email, row.vehicleId);
      return result;
    }

    const vehicles = readTable_('vehicles');
    const vehicleRow = findOwned_(vehicles, email, data.vehicleId);
    const row = {
      ...recordFromClient_(data),
      id: clientId_(data.id, 'rec'), owner: email, vehicleId: data.vehicleId,
      createdAt: now, updatedAt: now
    };
    // 記下這筆紀錄會更新的項目原本的狀態，刪除紀錄時用來退回
    const items = readTable_('items');
    const touched = row.itemIds
      .map(itemId => items.rows.find(r => r.id === itemId && r.owner === email && r.vehicleId === data.vehicleId))
      .filter(itemRow => itemRow && isNewerChange_(row, itemRow));
    row.itemsBefore = {};
    touched.forEach(itemRow => { row.itemsBefore[itemRow.id] = { lastDate: itemRow.lastDate || '', lastKm: Number(itemRow.lastKm) || 0 }; });
    appendRows_(records, [row]);

    let vehicle = vehicleToClient_(vehicleRow);
    if (Number(row.mileage) > Number(vehicleRow.currentMileage || 0)) {
      updateRow_(vehicles, vehicleRow._row, { currentMileage: row.mileage, updatedAt: now });
      vehicle = { ...vehicle, currentMileage: Number(row.mileage) };
    }

    touched.forEach(itemRow => {
      updateRow_(items, itemRow._row, { lastKm: row.mileage, lastDate: row.date, updatedAt: now });
    });

    // items 為該車全部保養項目（含重新推算的到期日）
    return { record: recordToClient_(row), vehicle, items: refreshDueDates_(email, data.vehicleId) };
  });
}

function svcDeleteRecord_(email, recordId) {
  return withLock_(() => {
    const table = readTable_('records');
    const row = findOwned_(table, email, recordId);
    deleteRows_(table, [row._row]);
    revertItemsAfterDelete_(email, row);
    return { id: recordId, items: refreshDueDates_(email, row.vehicleId) };
  });
}

// --- 匯入（本機資料搬到雲端）---
// 預設先刪除登入者在雲端的所有資料再寫入；append 為 true 時保留既有資料、合併新增
// ID 全部重新產生
function svcImportAll_(email, data, append) {
  return withLock_(() => {
    const now = new Date();
    const vehicleIdMap = {};
    const itemIdMap = {};

    const vehicleRows = (data.vehicles || []).map(v => {
      const id = newId_('v');
      vehicleIdMap[v.id] = id;
      return {
        ...pick_(v, VEHICLE_FIELDS), id, owner: email,
        initialMileage: v.initialMileage || 0, createdAt: now, updatedAt: now
      };
    });

    const itemRows = (data.maintenanceItems || []).filter(it => vehicleIdMap[it.vehicleId]).map(it => {
      const id = newId_('item');
      itemIdMap[it.id] = id;
      return { ...pick_(it, ITEM_FIELDS), id, owner: email, vehicleId: vehicleIdMap[it.vehicleId], updatedAt: now };
    });

    const recordRows = (data.records || []).filter(r => vehicleIdMap[r.vehicleId]).map(r => {
      const flat = recordFromClient_(r);
      flat.itemIds = flat.itemIds.map(id => itemIdMap[id]).filter(Boolean);
      flat.parts = flat.parts.map(({ itemId, ...p }) => (itemIdMap[itemId] ? { ...p, itemId: itemIdMap[itemId] } : p));
      return { ...flat, id: newId_('rec'), owner: email, vehicleId: vehicleIdMap[r.vehicleId], createdAt: now, updatedAt: now };
    });

    [['records', recordRows], ['items', itemRows], ['vehicles', vehicleRows]].forEach(([key, rows]) => {
      if (!append) {
        const table = readTable_(key);
        const own = table.rows.filter(r => r.owner === email);
        if (key === 'items') own.forEach(r => deleteItemEvent_(r.calendarEventId));
        deleteRows_(table, own.map(r => r._row));
      }
      appendRows_(readTable_(key), rows);
    });
    // 大量匯入時先不建立日曆事件（避免一次寄出大量邀請），由每日排程補建
    vehicleRows.forEach(v => refreshDueDates_(email, v.id, false));

    return { vehicles: vehicleRows.length, maintenanceItems: itemRows.length, records: recordRows.length };
  });
}
