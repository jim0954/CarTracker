// --- 整體畫面（車輛選單、車輛摘要列）---
import * as store from '../store.js';
import { formatNumber } from '../utils.js';
import { renderMaintenanceTab } from './maintenance.js';
import { renderRecordsTab } from './records.js';
import { renderFuelTab } from './fuel.js';
import { renderStatsTab } from './stats.js';
import { activateTab, activeTab } from '../actions/tabs.js';

const TYPE_BADGE = {
  moto: { icon: 'fa-motorcycle', label: '機車', color: 'bg-emerald-500/15 text-emerald-400' },
  car: { icon: 'fa-car', label: '汽車', color: 'bg-sky-500/15 text-sky-400' },
  home: { icon: 'fa-house', label: '居家', color: 'bg-amber-500/15 text-amber-400' }
};

const optionLabel = v => (v.type === 'home' || !v.plate ? v.name : `${v.name} (${v.plate})`);

export function renderApp() {
  const vehicle = store.getCurrentVehicle();

  // 尚未建立車輛時只顯示歡迎畫面
  const isEmpty = !vehicle;
  document.getElementById('empty-welcome').classList.toggle('hidden', !isEmpty);
  ['hero-section', 'main-content', 'vehicle-select-wrap', 'mobile-nav', 'btn-fab-record'].forEach(id => {
    document.getElementById(id).classList.toggle('hidden', isEmpty);
  });
  if (isEmpty) return;

  // 1. 車輛下拉選單
  const select = document.getElementById('vehicle-select');
  select.dataset.type = vehicle.type; // 明亮主題依車種顯示汽車或機車車牌樣式
  select.innerHTML = '';
  // 同時有車輛與居家時分組顯示
  const vehicles = store.getVehicles();
  const groups = [['車輛', vehicles.filter(v => v.type !== 'home')], ['居家', vehicles.filter(v => v.type === 'home')]]
    .filter(([, list]) => list.length);
  groups.forEach(([label, list]) => {
    const parent = groups.length > 1 ? select.appendChild(Object.assign(document.createElement('optgroup'), { label })) : select;
    list.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = optionLabel(v);
      if (v.id === vehicle.id) opt.selected = true;
      parent.appendChild(opt);
    });
  });
  // 選單最後一項：直接新增車輛或家（選了會開新增視窗，不會切換）
  select.appendChild(Object.assign(document.createElement('option'), { value: '__new__', textContent: '＋ 新增車輛或家…' }));

  // 居家隱藏里程與加油相關畫面（css/app.css 的 .vehicle-only）
  const isHome = vehicle.type === 'home';
  document.documentElement.dataset.kind = isHome ? 'home' : 'vehicle';
  if (isHome && activeTab() === 'fuel') activateTab('maintenance');

  // 2. 車輛摘要列
  const typeBadge = document.getElementById('vehicle-badge-type');
  const badge = TYPE_BADGE[vehicle.type] || TYPE_BADGE.car;
  typeBadge.innerHTML = `<i class="fa-solid ${badge.icon}"></i>`;
  typeBadge.title = badge.label;
  typeBadge.className = `w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm ${badge.color}`;

  document.getElementById('hero-current-mileage').textContent = formatNumber(vehicle.currentMileage);
  // 明亮主題的里程表字輪：補零到 6 位數（見 css/theme.css）
  const digits = String(Math.max(0, Math.floor(Number(vehicle.currentMileage) || 0))).padStart(6, '0');
  document.getElementById('hero-odometer').innerHTML = [...digits].map(d => `<span>${d}</span>`).join('');
  document.getElementById('current-mileage-label').textContent = formatNumber(vehicle.currentMileage);

  // 該車累計花費
  const vehicleRecords = store.getRecords(vehicle.id);
  const totalCost = vehicleRecords.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  document.getElementById('hero-total-cost').textContent = formatNumber(totalCost);

  renderMaintenanceTab(vehicle);
  renderRecordsTab(vehicle);
  renderFuelTab(vehicle);
  renderStatsTab(vehicle);
}
