// --- 保養項目：新增 / 編輯 / 刪除 / 新增更換紀錄 ---
import * as store from '../store.js';
import { showToast, openModal, closeModal, openConfirmModal, todayStr, formatNumber, escapeHtml, itemLabel } from '../utils.js';
import { HOME_TEMPLATES } from '../home-templates.js';
import { renderApp } from '../render/app.js';
import { itemHistory } from '../render/maintenance.js';
import { openRecordModalForType, editRecord } from './record.js';

export function quickCompleteMaintenance(itemId) {
  const item = store.getItem(itemId);
  if (!item) return;

  openRecordModalForType('maintenance', '', [itemId]);
}

// 更換歷史：每次更換的日期、里程、間隔、店家、規格與金額；點一筆編輯該次紀錄
export function showItemHistory(itemId) {
  const item = store.getItem(itemId);
  if (!item) return;
  const history = itemHistory(item, store.getRecords(item.vehicleId));
  const isHome = isHomeItem(item);
  const gaps = isHome ? [] : history.map(h => h.gapKm).filter(g => g !== null);
  const total = history.reduce((sum, h) => sum + (h.part ? h.part.price : 0), 0);

  document.getElementById('item-history-title').textContent = `${itemLabel(item)} ${isHome ? '保養歷史' : '更換歷史'}`;
  document.getElementById('item-history-summary').textContent = [
    `共 ${history.length} 次`,
    gaps.length ? `平均間隔 ${formatNumber(Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length))} km` : '',
    total ? `合計 $${formatNumber(total)}` : ''
  ].filter(Boolean).join(' · ');

  const list = document.getElementById('item-history-list');
  list.innerHTML = history.length === 0 ? '<li class="py-3 text-slate-500 text-xs">尚無更換紀錄</li>' : history.map(({ record, part, gapKm }) => `
    <li>
      <button type="button" data-history-record="${escapeHtml(record.id)}" class="w-full text-left flex items-start justify-between gap-3 py-2.5 hover:bg-slate-700/40 rounded-lg px-1 transition">
        <div class="min-w-0">
          <span class="font-mono text-slate-200">${escapeHtml(record.date)}${isHome ? '' : ` · ${formatNumber(record.mileage)} km`}</span>
          ${gapKm !== null && !isHome ? `<span class="text-[11px] text-slate-500 ml-1 whitespace-nowrap">+${formatNumber(gapKm)} km</span>` : ''}
          <span class="block text-xs text-slate-500 truncate">${escapeHtml([record.vendor, part && part.spec].filter(Boolean).join(' · '))}</span>
        </div>
        <span class="shrink-0 font-mono text-slate-300">${part && part.price ? `$${formatNumber(part.price)}` : ''}</span>
      </button>
    </li>`).join('');
  openModal('modal-item-history');
}

const isHomeItem = item => (store.getVehicles().find(v => v.id === item.vehicleId) || {}).type === 'home';

// 週期時間只能選一種單位：有週數就顯示週，否則顯示月
function setIntervalTime(item) {
  const weeks = Number(item.intervalWeeks) > 0;
  document.getElementById('item-input-interval-time').value = (weeks ? item.intervalWeeks : item.intervalMonths) || '';
  document.getElementById('item-input-interval-unit').value = weeks ? 'weeks' : 'months';
}

// 居家的備註會顯示在項目名稱後面，提示寫濾網型號這類簡短說明
function setNotesPlaceholder(isHome) {
  document.getElementById('item-input-notes').placeholder = isHome
    ? '例如: 怡悅抗病毒 HEPA + 蜂巢活性碳'
    : '例如: 10W-40 全合成 / 原廠空氣濾芯';
}

// 居家：家電名稱的下拉建議（這個家已有的家電）
function fillApplianceNames(vehicleId) {
  const names = [...new Set(store.getItems(vehicleId).map(it => it.appliance).filter(Boolean))];
  document.getElementById('appliance-names').innerHTML = names.map(n => `<option value="${escapeHtml(n)}"></option>`).join('');
}

export function editMaintenanceItem(itemId) {
  const item = store.getItem(itemId);
  if (!item) return;
  fillApplianceNames(item.vehicleId);
  document.getElementById('item-input-appliance').value = item.appliance || '';

  document.getElementById('item-modal-title').innerHTML = '<i class="fa-solid fa-gear text-emerald-400"></i> 編輯保養項目週期';
  document.getElementById('item-edit-id').value = item.id;
  document.getElementById('item-input-name').value = item.name;
  document.getElementById('item-input-interval-km').value = item.intervalKm || '';
  setIntervalTime(item);
  document.getElementById('item-input-last-km').value = item.lastKm || 0;
  document.getElementById('item-input-last-km').required = !isHomeItem(item);
  document.getElementById('item-input-last-date').value = item.lastDate || '';
  document.getElementById('item-input-last-date').required = !isHomeItem(item);
  document.getElementById('item-input-notes').value = item.notes || '';
  setNotesPlaceholder(isHomeItem(item));
  openModal('modal-item');
}

export function deleteMaintenanceItem(itemId) {
  const item = store.getItem(itemId);
  if (!item) return;

  openConfirmModal('刪除保養項目', `確定要刪除「${itemLabel(item)}」嗎？`, () => {
    store.deleteItem(itemId);
    renderApp();
    showToast('保養項目已移除');
  });
}

// 新增保養項目；從家電群組裡的按鈕開啟時帶入家電名稱
export function addMaintenanceItem(appliance = '') {
  const v = store.getCurrentVehicle();
  document.getElementById('item-modal-title').innerHTML = `<i class="fa-solid fa-plus text-emerald-400"></i> ${appliance ? '新增保養項目' : '新增自訂保養項目'}`;
  document.getElementById('item-edit-id').value = '';
  document.getElementById('item-input-name').value = '';
  const isHome = v.type === 'home';
  fillApplianceNames(v.id);
  document.getElementById('item-input-appliance').value = appliance;
  document.getElementById('item-input-interval-km').value = isHome ? '' : '5000';
  setIntervalTime(isHome ? { intervalMonths: 3 } : { intervalMonths: 6 });
  document.getElementById('item-input-last-km').value = v.currentMileage || 0;
  document.getElementById('item-input-last-km').required = !isHome;
  document.getElementById('item-input-last-date').value = todayStr();
  document.getElementById('item-input-last-date').required = !isHome;
  document.getElementById('item-input-notes').value = '';
  setNotesPlaceholder(isHome);
  openModal('modal-item');
  if (appliance) document.getElementById('item-input-name').focus();
}

export function initItemActions() {
  document.getElementById('item-history-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-history-record]');
    if (!btn) return;
    closeModal('modal-item-history');
    editRecord(btn.dataset.historyRecord);
  });

  document.getElementById('btn-add-maintenance-item').addEventListener('click', () => addMaintenanceItem());

  document.getElementById('form-item').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = store.getCurrentVehicle();
    const editId = document.getElementById('item-edit-id').value;
    const name = document.getElementById('item-input-name').value.trim();
    // 里程與時間可只填一個，空白存成 0；居家不看里程
    const isHome = v.type === 'home';
    const intervalKm = isHome ? 0 : parseInt(document.getElementById('item-input-interval-km').value, 10) || 0;
    const time = parseInt(document.getElementById('item-input-interval-time').value, 10) || 0;
    const inWeeks = document.getElementById('item-input-interval-unit').value === 'weeks';
    const intervalMonths = inWeeks ? 0 : time;
    const intervalWeeks = inWeeks ? time : 0;
    const lastKm = isHome ? 0 : parseInt(document.getElementById('item-input-last-km').value, 10) || 0;
    const lastDate = document.getElementById('item-input-last-date').value;
    const notes = document.getElementById('item-input-notes').value.trim();

    if (!intervalKm && !time) {
      showToast(isHome ? '請填寫週期時間' : '週期里程與週期時間至少要填一個', 'error');
      return;
    }

    const fields = { name, intervalKm, intervalMonths, intervalWeeks, lastKm, lastDate, notes };
    // 居家：記下家電名稱；類別沿用同名家電的類別（決定圖示），新家電則為「其他」
    if (isHome) {
      fields.appliance = document.getElementById('item-input-appliance').value.trim();
      const editing = editId ? store.getItem(editId) : null;
      const sameAppliance = store.getItems(v.id).find(it => it.appliance === fields.appliance && it.category);
      fields.category = (editing && editing.appliance === fields.appliance && editing.category)
        || (sameAppliance && sameAppliance.category) || 'other';
    }
    if (editId) {
      store.saveItem({ id: editId, ...fields });
    } else {
      store.saveItem({ vehicleId: v.id, ...fields });
    }

    closeModal('modal-item');
    renderApp();
    showToast('保養項目已儲存！');
  });
}

// --- 居家：新增家電（一次加入這台家電要追蹤的保養項目） ---
const intervalText = it => it.weeks ? `每 ${it.weeks} 週` : `每 ${it.months} 個月`;

function renderApplianceItems() {
  const tpl = HOME_TEMPLATES.find(t => t.key === document.getElementById('appliance-input-category').value);
  const box = document.getElementById('appliance-items');
  // 沒有建議項目的類別（其他）：直接在這裡填第一個保養項目，之後可在家電裡再加
  const field = 'bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none';
  box.innerHTML = tpl.items.length === 0
    ? `<div class="flex flex-col gap-2">
        <input type="text" id="appliance-custom-name" required placeholder="保養項目名稱，例如: 刷頭更換" class="w-full ${field}">
        <div class="flex items-center gap-2">
          <span class="text-xs text-slate-400">每</span>
          <input type="number" inputmode="numeric" id="appliance-custom-interval" required min="1" value="3" class="w-20 ${field}">
          <select id="appliance-custom-unit" class="${field}"><option value="months">個月</option><option value="weeks">週</option></select>
        </div>
        <p class="text-xs text-slate-400">還有其他項目的話，加入後點開這台家電按「在這台家電新增項目」。</p>
      </div>`
    : tpl.items.map((it, i) => `
      <label class="flex items-center gap-2.5 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 cursor-pointer">
        <input type="checkbox" data-tpl-index="${i}" ${it.optional ? '' : 'checked'} class="accent-emerald-500 w-4 h-4">
        <span class="flex-1 text-sm text-slate-200">${escapeHtml(it.name)}</span>
        <span class="text-xs text-slate-400 font-mono">${intervalText(it)}</span>
      </label>`).join('');
}

function openApplianceModal() {
  fillApplianceNames(store.getCurrentVehicle().id);
  document.getElementById('appliance-input-name').value = '';
  document.getElementById('appliance-input-category').value = HOME_TEMPLATES[0].key;
  document.getElementById('appliance-input-last-date').value = '';
  renderApplianceItems();
  openModal('modal-appliance');
}

export function initApplianceActions() {
  document.getElementById('appliance-input-category').innerHTML =
    HOME_TEMPLATES.map(t => `<option value="${t.key}">${t.name}</option>`).join('');
  document.getElementById('appliance-input-category').addEventListener('change', renderApplianceItems);
  document.getElementById('btn-add-appliance').addEventListener('click', openApplianceModal);

  document.getElementById('form-appliance').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = store.getCurrentVehicle();
    const appliance = document.getElementById('appliance-input-name').value.trim();
    const tpl = HOME_TEMPLATES.find(t => t.key === document.getElementById('appliance-input-category').value);
    const lastDate = document.getElementById('appliance-input-last-date').value;
    const picked = [...document.querySelectorAll('#appliance-items input:checked')].map(cb => tpl.items[cb.dataset.tplIndex]);
    const customName = document.getElementById('appliance-custom-name');
    if (customName) {
      const n = parseInt(document.getElementById('appliance-custom-interval').value, 10) || 0;
      const weeks = document.getElementById('appliance-custom-unit').value === 'weeks';
      picked.push({ name: customName.value.trim(), months: weeks ? 0 : n, weeks: weeks ? n : 0 });
    }

    picked.forEach(it => store.saveItem({
      vehicleId: v.id, appliance, category: tpl.key, name: it.name, notes: it.notes || '',
      intervalKm: 0, intervalMonths: it.months || 0, intervalWeeks: it.weeks || 0, lastKm: 0, lastDate
    }));
    closeModal('modal-appliance');
    renderApp();
    showToast(picked.length ? `已加入「${appliance}」${picked.length} 個保養項目` : '沒有勾選項目，可在清單按「自訂保養項目」新增', picked.length ? 'success' : 'error');
  });
}
