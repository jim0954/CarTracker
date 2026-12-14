// --- 用車紀錄：記一筆 / 編輯 / 刪除 ---
import * as store from '../store.js';
import { showToast, openModal, closeModal, openConfirmModal, todayStr, itemLabel } from '../utils.js';
import { renderApp } from '../render/app.js';
import { renderRecordsTab } from '../render/records.js';
import { recordParts } from '../parts.js';

// --- 保養項目明細編輯 ---
const inputCls = 'bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none';

// 明細與保養項目的連結：從標籤加入時記下項目 ID，之後改名稱（例如「機油」→「美孚機油 5W-30」）仍會連結；
// 手動輸入的明細則以名稱相同的項目連結
let editingItems = [];

function partRows() {
  return [...document.querySelectorAll('#record-parts .part-row')];
}

function rowItemId(row) {
  const id = row.dataset.itemId;
  if (id && editingItems.some(it => it.id === id)) return id;
  const name = row.querySelector('.part-name').value.trim();
  const byName = editingItems.find(it => itemLabel(it) === name);
  return byName ? byName.id : '';
}

function readParts() {
  return partRows()
    .map(row => {
      const part = {
        name: row.querySelector('.part-name').value.trim(),
        spec: row.querySelector('.part-spec').value.trim(),
        price: parseFloat(row.querySelector('.part-price').value) || 0
      };
      const itemId = rowItemId(row);
      if (itemId) part.itemId = itemId;
      return part;
    })
    .filter(p => p.name);
}

// 項目金額變動時，總額改為各項加總
function syncAmountFromParts() {
  const total = readParts().reduce((sum, p) => sum + p.price, 0);
  if (total > 0) document.getElementById('record-input-amount').value = Math.round(total * 100) / 100;
}

function refreshChips() {
  const linked = new Set(partRows().map(rowItemId));
  document.querySelectorAll('#record-item-chips button').forEach(chip => {
    const active = linked.has(chip.dataset.id);
    chip.className = `px-2.5 py-1 rounded-full text-xs border transition ${active
      ? 'bg-emerald-600 border-emerald-500 text-white'
      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`;
  });
}

function addPartRow(part = {}) {
  const row = document.createElement('div');
  row.className = 'part-row bg-slate-800/60 rounded-lg p-2 flex flex-col gap-1.5';
  row.innerHTML = `
    <div class="flex gap-1.5">
      <input type="text" class="part-name ${inputCls} flex-1 min-w-0 text-sm" placeholder="項目名稱">
      <input type="number" inputmode="decimal" min="0" step="any" class="part-price ${inputCls} w-24 text-sm font-mono" placeholder="金額">
      <button type="button" class="part-remove px-2 text-slate-500 hover:text-rose-400" title="移除"><i class="fa-solid fa-xmark"></i></button>
    </div>
    <input type="text" class="part-spec ${inputCls} text-xs" placeholder="規格 / 說明（選填）">
  `;
  row.dataset.itemId = part.itemId || '';
  row.querySelector('.part-name').value = part.name || '';
  row.querySelector('.part-spec').value = part.spec || '';
  row.querySelector('.part-price').value = part.price ? part.price : '';
  row.querySelector('.part-remove').addEventListener('click', () => {
    row.remove();
    syncAmountFromParts();
    refreshChips();
  });
  row.querySelector('.part-price').addEventListener('input', syncAmountFromParts);
  row.querySelector('.part-name').addEventListener('input', refreshChips);
  document.getElementById('record-parts').appendChild(row);
  return row;
}

// 居家：換濾網（換新 / 更換）或找人清洗時，同一台家電的「濾網清潔」也算一併完成，自動加進這筆紀錄
// 例如除濕機「濾網換新」→「濾網清潔」、冷氣「找人清洗」→「濾網清潔」；加入的列看得到，不需要可以移除
const RESETS_CLEANING = /換新|更換|找人/;
const FILTER_CLEANING = /濾網.*清潔/;

function linkedCleaning(item) {
  const v = store.getVehicles().find(x => x.id === item.vehicleId);
  if (!v || v.type !== 'home' || !item.appliance || !RESETS_CLEANING.test(item.name)) return [];
  return editingItems.filter(it => it.id !== item.id && it.appliance === item.appliance && FILTER_CLEANING.test(it.name));
}

function addItemWithLinked(item) {
  const row = addPartRow({ name: itemLabel(item), itemId: item.id });
  linkedCleaning(item).forEach(it => {
    if (partRows().some(r => rowItemId(r) === it.id)) return;
    addPartRow({ name: itemLabel(it), itemId: it.id, spec: `隨「${item.name}」一併完成` }).dataset.autoFor = item.id;
  });
  return row;
}

// 點保養項目標籤：未加入就新增一列，已加入就移除（連同它自動帶入的清潔項目）
function toggleItemPart(item) {
  const existing = partRows().find(row => rowItemId(row) === item.id);
  if (existing) {
    existing.remove();
    partRows().filter(r => r.dataset.autoFor === item.id).forEach(r => r.remove());
    syncAmountFromParts();
  } else {
    addItemWithLinked(item).querySelector('.part-price').focus();
  }
  refreshChips();
}

function populateParts(vehicle, parts) {
  editingItems = store.getItems(vehicle.id);
  const chips = document.getElementById('record-item-chips');
  chips.innerHTML = '';
  editingItems.forEach(it => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.dataset.id = it.id;
    chip.textContent = itemLabel(it);
    chip.addEventListener('click', () => toggleItemPart(it));
    chips.appendChild(chip);
  });
  document.getElementById('record-parts').innerHTML = '';
  parts.forEach(p => addPartRow(p));
  refreshChips();
}

function toggleRecordTypeSections(type) {
  const secMaint = document.getElementById('section-maintenance-items');
  const secFuel = document.getElementById('section-fuel-inputs');

  if (type === 'maintenance') {
    secMaint.classList.remove('hidden');
    secFuel.classList.add('hidden');
  } else if (type === 'fuel') {
    secMaint.classList.add('hidden');
    secFuel.classList.remove('hidden');
  } else {
    secMaint.classList.add('hidden');
    secFuel.classList.add('hidden');
  }
}

// 居家沒有里程：欄位隱藏（css .vehicle-only），也不能留著必填，否則表單送不出去；用詞改成設備適用
function applyRecordKind(v, isEdit) {
  const isHome = !!(v && v.type === 'home');
  document.getElementById('record-input-mileage').required = !isHome;
  document.getElementById('record-modal-title').innerHTML = isEdit
    ? `<i class="fa-solid fa-pen-to-square text-emerald-400"></i> ${isHome ? '編輯保養紀錄' : '編輯用車紀錄'}`
    : `<i class="fa-solid fa-pen-nib text-emerald-400"></i> ${isHome ? '新增保養紀錄' : '新增用車紀錄'}`;
  document.getElementById('record-label-vendor').textContent = isHome ? '購買通路 / 廠商' : '保養店家 / 加油站';
  document.getElementById('record-input-vendor').placeholder = isHome ? '例如: 原廠官網、蝦皮' : '例如: SYM 益民車業 / 中油中和站';
  document.getElementById('record-input-notes').placeholder = isHome ? '例如: 濾網型號、剩餘備品數量…' : '備註使用的機油番號、保固期限或零件料號...';
}

export function openRecordModalForType(type, prefillTitle = '', prefillItemIds = []) {
  const v = store.getCurrentVehicle();
  document.getElementById('record-edit-id').value = '';
  document.getElementById('btn-delete-record').classList.add('hidden');
  document.getElementById('record-input-date').value = todayStr();
  document.getElementById('record-input-mileage').value = v.currentMileage || 0;
  applyRecordKind(v, false);
  document.getElementById('record-input-title').value = prefillTitle || (type === 'fuel' ? '加滿 95 無鉛汽油' : '');
  document.getElementById('record-input-amount').value = '';
  document.getElementById('record-input-vendor').value = '';
  document.getElementById('record-input-notes').value = '';
  document.getElementById('fuel-input-liters').value = '';
  document.getElementById('fuel-input-unit-price').value = '31.5';
  document.getElementById('fuel-input-full').checked = true;

  const radio = document.querySelector(`input[name="record-type"][value="${type}"]`);
  if (radio) radio.checked = true;
  toggleRecordTypeSections(type);

  // 從項目按「新增」開啟：帶入該項目（居家換濾網時連同同一台家電的濾網清潔）
  populateParts(v, []);
  prefillItemIds.map(id => store.getItem(id)).filter(Boolean).forEach(addItemWithLinked);
  refreshChips();
  openModal('modal-record');
}

export function editRecord(recordId) {
  const rec = store.getRecord(recordId);
  if (!rec) return;

  const v = store.getCurrentVehicle();
  document.getElementById('record-edit-id').value = rec.id;
  document.getElementById('btn-delete-record').classList.remove('hidden');
  document.getElementById('record-input-date').value = rec.date;
  document.getElementById('record-input-mileage').value = rec.mileage || 0;
  applyRecordKind(store.getCurrentVehicle(), true);
  document.getElementById('record-input-title').value = rec.title;
  document.getElementById('record-input-amount').value = rec.amount;
  document.getElementById('record-input-vendor').value = rec.vendor || '';
  const { parts, notes } = recordParts(rec);
  document.getElementById('record-input-notes').value = notes;

  const radio = document.querySelector(`input[name="record-type"][value="${rec.type}"]`);
  if (radio) radio.checked = true;
  toggleRecordTypeSections(rec.type);

  populateParts(v, parts);

  if (rec.type === 'fuel' && rec.details) {
    document.getElementById('fuel-input-liters').value = rec.details.liters || '';
    document.getElementById('fuel-input-unit-price').value = rec.details.pricePerLiter || '';
    document.getElementById('fuel-input-full').checked = !!rec.details.isFullTank;
  }

  openModal('modal-record');
}

export function deleteRecord(recordId) {
  const isHome = store.getCurrentVehicle().type === 'home';
  openConfirmModal('刪除紀錄', isHome ? '確定要刪除這筆紀錄嗎？刪除後無法還原。' : '確定要刪除這筆用車紀錄嗎？刪除後無法還原。', () => {
    store.deleteRecord(recordId);
    closeModal('modal-record');
    renderApp();
    showToast('紀錄已刪除');
  });
}

// 依公升數與單價自動計算金額
function autoCalcGasAmount() {
  const liters = parseFloat(document.getElementById('fuel-input-liters').value) || 0;
  const price = parseFloat(document.getElementById('fuel-input-unit-price').value) || 0;
  if (liters > 0 && price > 0) {
    document.getElementById('record-input-amount').value = Math.round(liters * price);
  }
}

export function initRecordActions() {
  document.getElementById('btn-delete-record').addEventListener('click', () => {
    deleteRecord(document.getElementById('record-edit-id').value);
  });
  document.querySelectorAll('input[name="record-type"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      toggleRecordTypeSections(e.target.value);
    });
  });

  ['btn-open-record-modal', 'btn-fab-record'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => openRecordModalForType('maintenance'));
  });

  document.getElementById('btn-quick-fuel').addEventListener('click', () => {
    openRecordModalForType('fuel');
  });

  document.getElementById('fuel-input-liters').addEventListener('input', autoCalcGasAmount);
  document.getElementById('fuel-input-unit-price').addEventListener('input', autoCalcGasAmount);
  document.getElementById('btn-add-part').addEventListener('click', () => {
    addPartRow().querySelector('.part-name').focus();
  });

  document.getElementById('form-record').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = store.getCurrentVehicle();
    const editId = document.getElementById('record-edit-id').value;
    const type = document.querySelector('input[name="record-type"]:checked').value;
    const date = document.getElementById('record-input-date').value;
    const mileage = v.type === 'home' ? 0 : parseInt(document.getElementById('record-input-mileage').value, 10);
    let title = document.getElementById('record-input-title').value.trim();
    const amount = parseFloat(document.getElementById('record-input-amount').value) || 0;
    const vendor = document.getElementById('record-input-vendor').value.trim();
    const notes = document.getElementById('record-input-notes').value.trim();

    const parts = type === 'maintenance' ? readParts() : [];
    if (!title) title = parts.map(p => p.name).join('、');
    if (!title) {
      showToast('請填寫名稱，或加入至少一個保養項目', 'error');
      return;
    }

    let details = {};
    if (type === 'fuel') {
      details = {
        liters: parseFloat(document.getElementById('fuel-input-liters').value) || 0,
        pricePerLiter: parseFloat(document.getElementById('fuel-input-unit-price').value) || 0,
        isFullTank: document.getElementById('fuel-input-full').checked
      };
    } else if (type === 'maintenance') {
      // 有連結保養項目的明細，儲存時會更新該項目的上次更換
      const itemIds = [...new Set(parts.map(p => p.itemId).filter(Boolean))];
      details = { itemIds, parts };
    }

    if (editId) {
      store.saveRecord({ id: editId, date, mileage, type, title, amount, vendor, notes, details });
    } else {
      store.saveRecord({ vehicleId: v.id, date, mileage, type, title, amount, vendor, notes, details });
    }

    closeModal('modal-record');
    renderApp();
    showToast(v.type === 'home' ? '保養紀錄已儲存！' : '用車紀錄已儲存！');
  });

  // 搜尋與篩選
  document.getElementById('record-search-input').addEventListener('input', () => {
    renderRecordsTab(store.getCurrentVehicle());
  });
  document.getElementById('record-filter-type').addEventListener('change', () => {
    renderRecordsTab(store.getCurrentVehicle());
  });
}
