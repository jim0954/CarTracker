// --- 車輛：切換、更新里程、新增/編輯/刪除 ---
import * as store from '../store.js';
import { formatNumber, showToast, openModal, closeModal, openConfirmModal } from '../utils.js';
import { renderApp } from '../render/app.js';
import { HOME_TEMPLATES } from '../home-templates.js';

const intervalText = it => it.weeks ? `每 ${it.weeks} 週` : `每 ${it.months} 個月`;

// 依類型切換欄位：居家設備不需要車牌與里程；新增時可選類別帶入保養項目
function updateVehicleForm() {
  const isHome = document.getElementById('vehicle-input-type').value === 'home';
  const isNew = !document.getElementById('vehicle-edit-id').value;
  document.getElementById('vehicle-field-plate').classList.toggle('hidden', isHome);
  document.getElementById('vehicle-field-mileage').classList.toggle('hidden', isHome);
  document.getElementById('vehicle-input-plate').required = !isHome;
  document.getElementById('vehicle-input-mileage').required = !isHome;
  document.getElementById('vehicle-field-category').classList.toggle('hidden', !(isHome && isNew));
  document.getElementById('vehicle-label-name').textContent = isHome ? '設備名稱（位置與型號）' : '車輛名稱 / 型號';
  document.getElementById('vehicle-input-name').placeholder = isHome ? '例如: 主臥 日立 RD-360HH' : '例如: SYM DRG BT 158 / Toyota RAV4';
  document.getElementById('vehicle-label-year').textContent = isHome ? '購買年份 (年)' : '出廠年份 (年)';
  document.getElementById('vehicle-input-notes').placeholder = isHome ? '例如: 備品濾網 x1、濾網型號' : '例如: 家用休旅、日常通勤';
  document.getElementById('vehicle-modal-title').innerHTML = isNew
    ? `<i class="fa-solid fa-plus text-emerald-400"></i> ${isHome ? '新增居家設備' : '新增車輛'}`
    : `<i class="fa-solid ${isHome ? 'fa-house' : 'fa-car-side'} text-emerald-400"></i> ${isHome ? '管理設備資訊' : '管理車輛資訊'}`;
  updateCategoryHint();
}

function updateCategoryHint() {
  const tpl = HOME_TEMPLATES.find(t => t.key === document.getElementById('vehicle-input-category').value);
  document.getElementById('vehicle-category-hint').textContent = tpl && tpl.items.length
    ? `會帶入：${tpl.items.map(it => `${it.name}（${intervalText(it)}）`).join('、')}。之後可修改或刪除。`
    : '不帶入項目，儲存後自己新增。';
}

function openVehicleModal(v) {
  const isEdit = !!v;
  document.getElementById('vehicle-edit-id').value = isEdit ? v.id : '';
  document.getElementById('vehicle-input-name').value = isEdit ? v.name : '';
  document.getElementById('vehicle-input-plate').value = isEdit ? v.plate : '';
  document.getElementById('vehicle-input-type').value = isEdit ? v.type : 'moto';
  document.getElementById('vehicle-input-mileage').value = isEdit ? v.currentMileage : '';
  document.getElementById('vehicle-input-year').value = isEdit ? v.year : new Date().getFullYear();
  document.getElementById('vehicle-input-notes').value = isEdit ? v.notes || '' : '';
  document.getElementById('vehicle-input-category').value = HOME_TEMPLATES[0].key;
  updateVehicleForm();

  document.getElementById('btn-vehicle-new').classList.toggle('hidden', !isEdit);
  document.getElementById('btn-delete-vehicle').classList.toggle('hidden', !isEdit);

  openModal('modal-vehicle');
}

export function initVehicleActions() {
  document.getElementById('vehicle-input-category').innerHTML =
    HOME_TEMPLATES.map(t => `<option value="${t.key}">${t.name}</option>`).join('');
  document.getElementById('vehicle-input-type').addEventListener('change', updateVehicleForm);
  document.getElementById('vehicle-input-category').addEventListener('change', updateCategoryHint);

  // 快速更新里程
  document.getElementById('btn-quick-mileage').addEventListener('click', () => {
    const v = store.getCurrentVehicle();
    document.getElementById('input-new-mileage').value = v.currentMileage;
    openModal('modal-mileage');
  });

  document.getElementById('form-mileage').addEventListener('submit', (e) => {
    e.preventDefault();
    const newMileage = parseInt(document.getElementById('input-new-mileage').value, 10);
    const v = store.getCurrentVehicle();

    if (isNaN(newMileage) || newMileage < 0) {
      showToast('請輸入有效的里程數字', 'error');
      return;
    }

    store.updateMileage(v.id, newMileage);
    closeModal('modal-mileage');
    renderApp();
    showToast(`里程已成功更新為 ${formatNumber(newMileage)} km`);
  });

  // 切換車輛
  document.getElementById('vehicle-select').addEventListener('change', (e) => {
    store.setCurrentVehicle(e.target.value);
    renderApp();
    showToast(`已切換至 ${store.getCurrentVehicle().name}`);
  });

  // 開啟車輛管理：有車時編輯目前車輛，沒有車時直接新增
  document.getElementById('btn-open-vehicle-modal').addEventListener('click', () => {
    openVehicleModal(store.getCurrentVehicle());
  });
  document.getElementById('btn-vehicle-new').addEventListener('click', () => openVehicleModal(null));
  document.getElementById('btn-welcome-add-vehicle').addEventListener('click', () => openVehicleModal(null));

  document.getElementById('form-vehicle').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('vehicle-edit-id').value;
    const name = document.getElementById('vehicle-input-name').value.trim();
    const plate = document.getElementById('vehicle-input-plate').value.trim();
    const type = document.getElementById('vehicle-input-type').value;
    const mileage = parseInt(document.getElementById('vehicle-input-mileage').value, 10) || 0;
    const year = parseInt(document.getElementById('vehicle-input-year').value, 10) || 2023;
    const notes = document.getElementById('vehicle-input-notes').value.trim();

    const isHome = type === 'home';
    const saved = store.saveVehicle({
      id: id || undefined, name, type, year, notes,
      plate: isHome ? '' : plate,
      currentMileage: isHome ? 0 : mileage
    });
    // 新增居家設備：依類別帶入保養項目（上次日期留空，記錄第一次保養後開始計算）
    const tpl = !id && isHome ? HOME_TEMPLATES.find(t => t.key === document.getElementById('vehicle-input-category').value) : null;
    (tpl ? tpl.items : []).forEach(it => store.saveItem({
      vehicleId: saved.id, name: it.name, notes: it.notes || '',
      intervalKm: 0, intervalMonths: it.months || 0, intervalWeeks: it.weeks || 0, lastKm: 0, lastDate: ''
    }));
    closeModal('modal-vehicle');
    renderApp();
    showToast(isHome ? '設備已儲存！' : '車輛資料已儲存！');
  });

  document.getElementById('btn-delete-vehicle').addEventListener('click', () => {
    const v = store.getCurrentVehicle();
    const label = v.type === 'home' ? v.name : `${v.name} (${v.plate})`;
    openConfirmModal('刪除', `確定要刪除「${label}」嗎？這將會一併移除它的所有保養項目與紀錄！`, () => {
      store.deleteVehicle(v.id);
      closeModal('modal-vehicle');
      renderApp();
      showToast('已刪除');
    });
  });
}
