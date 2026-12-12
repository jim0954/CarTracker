// --- 車輛：切換、更新里程、新增/編輯/刪除 ---
import * as store from '../store.js';
import { formatNumber, showToast, openModal, closeModal, openConfirmModal } from '../utils.js';
import { renderApp } from '../render/app.js';

// 依類型切換欄位：居家（一個家）不需要車牌、里程與年份，家電在保養頁另外新增
function updateVehicleForm() {
  const type = document.getElementById('vehicle-input-type').value;
  const isHome = type === 'home';
  document.querySelectorAll('#vehicle-type-seg .type-seg').forEach(btn => {
    const on = btn.dataset.type === type;
    btn.setAttribute('aria-checked', on);
    btn.className = `type-seg flex flex-col items-center gap-1 py-2.5 rounded-xl border text-sm font-semibold transition ${on
      ? 'bg-emerald-600 border-emerald-500 text-white'
      : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'}`;
  });
  const isNew = !document.getElementById('vehicle-edit-id').value;
  document.getElementById('vehicle-field-plate').classList.toggle('hidden', isHome);
  document.getElementById('vehicle-field-mileage-year').classList.toggle('hidden', isHome);
  document.getElementById('vehicle-input-plate').required = !isHome;
  document.getElementById('vehicle-input-mileage').required = !isHome;
  document.getElementById('vehicle-label-name').textContent = isHome ? '家的名稱' : '車輛名稱 / 型號';
  document.getElementById('btn-save-vehicle').textContent = isHome ? '儲存' : '儲存車輛';
  document.getElementById('btn-delete-vehicle').textContent = isHome ? '刪除這個家' : '刪除此車';
  document.getElementById('vehicle-input-name').placeholder = isHome ? '例如: 中和家' : '例如: SYM DRG BT 158 / Toyota RAV4';
  document.getElementById('vehicle-input-notes').placeholder = isHome ? '例如: 地址、管委會電話' : '例如: 家用休旅、日常通勤';
  document.getElementById('vehicle-modal-title').innerHTML = isNew
    ? `<i class="fa-solid fa-plus text-emerald-400"></i> ${isHome ? '新增家' : '新增車輛'}`
    : `<i class="fa-solid ${isHome ? 'fa-house' : 'fa-car-side'} text-emerald-400"></i> ${isHome ? '管理家' : '管理車輛資訊'}`;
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
  updateVehicleForm();

  document.getElementById('btn-vehicle-new').classList.toggle('hidden', !isEdit);
  document.getElementById('btn-delete-vehicle').classList.toggle('hidden', !isEdit);

  openModal('modal-vehicle');
}

export function initVehicleActions() {
  document.getElementById('vehicle-type-seg').addEventListener('click', (e) => {
    const btn = e.target.closest('.type-seg');
    if (!btn) return;
    document.getElementById('vehicle-input-type').value = btn.dataset.type;
    updateVehicleForm();
  });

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
    if (e.target.value === '__new__') {
      e.target.value = store.getCurrentVehicle().id;
      openVehicleModal(null);
      return;
    }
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
    store.saveVehicle({
      id: id || undefined, name, type, year, notes,
      plate: isHome ? '' : plate,
      currentMileage: isHome ? 0 : mileage
    });
    closeModal('modal-vehicle');
    renderApp();
    showToast(isHome ? (id ? '已儲存！' : '已新增，接著按「新增家電」加入家裡的家電') : '車輛資料已儲存！');
  });

  document.getElementById('btn-delete-vehicle').addEventListener('click', () => {
    const v = store.getCurrentVehicle();
    const isHome = v.type === 'home';
    const [title, msg] = isHome
      ? ['刪除家', `確定要刪除「${v.name}」嗎？這將會一併移除所有家電的保養項目與紀錄！`]
      : ['刪除車輛', `確定要刪除「${v.name} (${v.plate})」嗎？這將會一併移除該車的所有保養項目與紀錄！`];
    openConfirmModal(title, msg, () => {
      store.deleteVehicle(v.id);
      closeModal('modal-vehicle');
      renderApp();
      showToast(isHome ? '已刪除' : '車輛已刪除');
    });
  });
}
