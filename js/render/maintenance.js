// --- 分頁 1：保養項目 ---
import * as store from '../store.js';
import { formatNumber, escapeHtml, parseDate, addMonths, daysBetween, todayStr, itemLabel } from '../utils.js';
import { homeIcon } from '../home-templates.js';
import { recordParts } from '../parts.js';

function toYmd(date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
}

// 「加入 Google 日曆」連結：以預計到期日（雲端推算）或月數到期日建立全天事件
// 只看里程且尚無推算到期日時無法決定日期，回傳空字串
function calendarUrl(vehicle, item, fallbackDate, nextMileage) {
  const due = item.dueDate ? parseDate(item.dueDate) : fallbackDate;
  if (!due) return '';
  const end = new Date(due);
  end.setDate(end.getDate() + 1);
  const lines = vehicle.type === 'home'
    ? [`家：${vehicle.name}`, `家電：${item.appliance || '未填'}`]
    : [`車輛：${vehicle.name}（${vehicle.plate}）`];
  if (nextMileage !== null) lines.push(`建議保養里程：${formatNumber(nextMileage)} km`);
  lines.push(vehicle.type === 'home' ? `上次保養：${item.lastDate || '未填'}` : `上次更換：${formatNumber(item.lastKm)} km（${item.lastDate || '未填'}）`);
  if (item.notes) lines.push(`備註：${item.notes}`);
  lines.push('', '由 CarTracker 建立');
  const details = lines.join('\n');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `🔧 ${vehicle.name} ${itemLabel(item)} 保養到期`,
    dates: `${toYmd(due)}/${toYmd(end)}`,
    details
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

// 依里程與時間（月或週）推算狀態；週期可只設其中一個（0 或空白代表不看該條件）
function itemStatus(vehicle, item) {
  const hasKm = Number(item.intervalKm) > 0;
  const lastDate = parseDate(item.lastDate);
  const months = Number(item.intervalMonths) > 0 ? Number(item.intervalMonths) : 0;
  const weeks = Number(item.intervalWeeks) > 0 ? Number(item.intervalWeeks) : 0;
  const hasTime = (months > 0 || weeks > 0) && !!lastDate;
  const intervalText = [
    hasKm ? `每 ${formatNumber(item.intervalKm)} km` : '',
    months ? `${months} 個月` : '',
    weeks ? `${weeks} 週` : ''
  ].filter(Boolean).join(' / ') || '未設定週期';

  // 有時間週期但還沒記錄過（例如剛加入的家電）：提醒記錄第一次
  if (!hasKm && !lastDate && (months || weeks)) {
    return { status: 'due-soon', progress: 0, daysLeft: -Infinity, nextMileage: null, nextDate: null, remainText: '尚未記錄', intervalText };
  }

  const nextMileage = hasKm ? item.lastKm + Number(item.intervalKm) : null;
  const remainingKm = hasKm ? nextMileage - vehicle.currentMileage : Infinity;
  const kmPercent = hasKm ? ((vehicle.currentMileage - item.lastKm) / item.intervalKm) * 100 : 0;

  let nextDate = null;
  let diffDays = Infinity;
  let timePercent = 0;
  if (hasTime) {
    const byMonths = months ? addMonths(lastDate, months) : null;
    const byWeeks = weeks ? new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate() + weeks * 7) : null;
    nextDate = [byMonths, byWeeks].filter(Boolean).sort((a, b) => a - b)[0];
    const today = parseDate(todayStr());
    diffDays = daysBetween(today, nextDate);
    timePercent = (daysBetween(lastDate, today) / daysBetween(lastDate, nextDate)) * 100;
  }
  const progress = Math.min(100, Math.max(0, kmPercent, timePercent));
  const intervalDays = hasTime ? daysBetween(lastDate, nextDate) : Infinity;

  const daysThreshold = vehicle.type === 'home' || intervalDays < 28 ? Math.min(14, Math.floor(intervalDays / 4)) : 14;
  let status = 'normal'; // 'normal' | 'due-soon' | 'overdue'
  if (remainingKm <= 0 || diffDays <= 0) status = 'overdue';
  // 里程門檻：剩 500 km，短週期（例如每 1,000 km 的機油）改為剩週期的 10%
  // 時間門檻：剩 14 天；居家或以週為單位的短週期（例如每 2 週清濾網）改為剩週期的 1/4
  else if (remainingKm <= Math.min(500, item.intervalKm * 0.1) || diffDays <= daysThreshold) status = 'due-soon';

  // 逾期時以已超過的條件顯示，否則以較接近的條件顯示
  const kmCloser = hasKm && (!hasTime || remainingKm <= 0 || (diffDays > 0 && remainingKm / item.intervalKm <= diffDays / intervalDays));
  const prefix = status === 'overdue' ? '逾期' : '剩';
  const remainText = !hasKm && !hasTime ? '未設定週期'
    : kmCloser ? `${prefix} ${formatNumber(Math.abs(remainingKm))} km`
    : `${prefix} ${formatNumber(Math.abs(diffDays))} 天`;
  return { status, progress, daysLeft: diffDays, nextMileage, nextDate, remainText, intervalText };
}

const STATUS_STYLE = {
  overdue: { text: 'text-rose-400', bar: 'bg-rose-500', dot: 'bg-rose-500 animate-pulse', rank: 0 },
  'due-soon': { text: 'text-amber-400', bar: 'bg-amber-500', dot: 'bg-amber-500', rank: 1 },
  normal: { text: 'text-emerald-400', bar: 'bg-emerald-500', dot: 'bg-emerald-500', rank: 2 }
};

// 這個項目的歷次更換（新到舊）：明細名稱相同，或紀錄有關聯這個項目
export function itemHistory(item, records) {
  const list = records
    .filter(r => r.type === 'maintenance')
    .map(record => {
      const parts = recordParts(record).parts;
      const part = parts.find(p => p.itemId === item.id) || parts.find(p => p.name === itemLabel(item));
      const linked = (record.details && record.details.itemIds || []).includes(item.id);
      return part || linked ? { record, part } : null;
    })
    .filter(Boolean)
    .sort((a, b) => String(b.record.date).localeCompare(String(a.record.date)) || b.record.mileage - a.record.mileage);
  return list.map((h, i) => ({ ...h, gapKm: list[i + 1] ? h.record.mileage - list[i + 1].record.mileage : null }));
}

// 一個項目一列：名稱、剩餘量、進度條與上次更換；點一下展開詳細資料與操作
// inGroup：放在家電群組裡（家電名稱與圖示已在群組標題，這裡不再重複）
function itemRow(vehicle, item, info, historyCount, inGroup = false) {
  const style = STATUS_STYLE[info.status];
  const calUrl = calendarUrl(vehicle, item, info.nextDate, info.nextMileage);
  // 操作按鈕等寬排成一列，圖示在上、文字在下
  const btn = 'flex-1 min-w-0 flex flex-col items-center gap-1 py-2 rounded-lg text-[11px] whitespace-nowrap transition';
  const grey = 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-50';

  const row = document.createElement('details');
  row.className = 'record-row';
  row.innerHTML = `
    <summary class="list-none ${inGroup ? 'pl-8 pr-4 py-2.5' : 'px-4 py-3'} cursor-pointer hover:bg-slate-800/40 transition">
      <div class="flex items-center gap-2.5">
        <span class="w-2.5 h-2.5 shrink-0 rounded-full ${style.dot}"></span>
${vehicle.type === 'home' && !inGroup ? `<i class="fa-solid ${homeIcon(item.category)} w-4 shrink-0 text-center text-xs text-slate-400"></i>` : ''}
        ${vehicle.type === 'home'
          ? `<span class="truncate flex-1 min-w-0"><span class="font-semibold text-slate-50">${escapeHtml(item.name)}</span>${item.notes ? `<span class="ml-1.5 text-xs text-slate-400">${escapeHtml(item.notes)}</span>` : ''}</span>`
          : `<span class="font-semibold text-slate-50 truncate flex-1">${escapeHtml(item.name)}</span>`}
        <span class="shrink-0 text-xs font-bold ${style.text}">${escapeHtml(info.remainText)}</span>
        <i class="record-chevron fa-solid fa-chevron-down text-[10px] text-slate-600 transition-transform"></i>
      </div>
      <div class="ml-5 mt-2 mr-5 bg-slate-800 rounded-full h-1.5 overflow-hidden">
        <div class="${style.bar} h-1.5 rounded-full" style="width: ${info.progress}%"></div>
      </div>
      <div class="ml-5 mt-1.5 text-[11px] text-slate-500 font-mono">${vehicle.type === 'home'
        ? `${item.appliance && !inGroup ? `<span class="font-sans text-slate-400">${escapeHtml(item.appliance)}</span> · ` : ''}${item.lastDate ? `上次 ${escapeHtml(item.lastDate)}` : '尚未記錄，點開按「新增」記錄'}`
        : `上次 ${formatNumber(item.lastKm)} km · ${escapeHtml(item.lastDate) || '未填'}`}</div>
    </summary>
    <div class="${inGroup ? 'pr-4 pb-3 pl-[3.25rem]' : 'px-4 pb-3 pl-9'} text-xs text-slate-400 space-y-1">
      ${item.notes ? `<p class="text-slate-300">${escapeHtml(item.notes)}</p>` : ''}
      <p>週期：${escapeHtml(info.intervalText)}</p>
      ${info.nextMileage !== null ? `<p>建議保養里程：<span class="font-mono text-slate-300">${formatNumber(info.nextMileage)} km</span></p>` : ''}
      ${item.dueDate ? `<p>預計到期日：<span class="font-mono text-slate-300">${escapeHtml(item.dueDate)}</span></p>` : ''}
      <div class="flex gap-1.5 pt-2 -ml-5">
        <button data-action="complete-item" data-id="${escapeHtml(item.id)}" class="${btn} bg-emerald-600 hover:bg-emerald-500 text-white font-bold"><i class="fa-solid fa-plus"></i>新增</button>
        <button data-action="item-history" data-id="${escapeHtml(item.id)}" class="${btn} ${grey}"><i class="fa-solid fa-clock-rotate-left"></i>歷史 ${historyCount}</button>
        <button data-action="edit-item" data-id="${escapeHtml(item.id)}" class="${btn} ${grey}"><i class="fa-solid fa-pen"></i>編輯</button>
        ${calUrl ? `<a href="${escapeHtml(calUrl)}" target="_blank" rel="noopener" class="${btn} ${grey}" title="加入 Google 日曆"><i class="fa-regular fa-calendar-plus"></i>日曆</a>` : ''}
        <button data-action="delete-item" data-id="${escapeHtml(item.id)}" class="${btn} ${grey} hover:text-rose-400" title="刪除項目"><i class="fa-solid fa-trash-can"></i>刪除</button>
      </div>
    </div>
  `;
  return row;
}

// 居家：同一台家電的項目收成一列，標題是家電名稱，顯示最需要處理的那一項；點開看全部子項目
function applianceRow(vehicle, name, rows, records) {
  const top = rows[0];
  const style = STATUS_STYLE[top.info.status];
  const group = document.createElement('details');
  group.className = 'record-row';
  group.dataset.appliance = name;
  const next = [top.item.name, top.item.notes].filter(Boolean).join(' ');
  group.innerHTML = `
    <summary class="list-none px-4 py-3 cursor-pointer hover:bg-slate-800/40 transition">
      <div class="flex items-center gap-2.5">
        <span class="w-2.5 h-2.5 shrink-0 rounded-full ${style.dot}"></span>
        <i class="fa-solid ${homeIcon(top.item.category)} w-4 shrink-0 text-center text-xs text-slate-400"></i>
        <span class="font-semibold text-slate-50 truncate flex-1 min-w-0">${escapeHtml(name)}</span>
        <span class="shrink-0 text-xs font-bold ${style.text}">${escapeHtml(top.info.remainText)}</span>
        <i class="record-chevron fa-solid fa-chevron-down text-[10px] text-slate-600 transition-transform"></i>
      </div>
      <div class="ml-5 mt-2 mr-5 bg-slate-800 rounded-full h-1.5 overflow-hidden">
        <div class="${style.bar} h-1.5 rounded-full" style="width: ${top.info.progress}%"></div>
      </div>
      <div class="ml-5 mt-1.5 text-[11px] text-slate-500 truncate">下一項：<span class="text-slate-400">${escapeHtml(next)}</span>${rows.length > 1 ? ` · 共 ${rows.length} 項` : ''}</div>
    </summary>
    <div class="border-t border-slate-800 bg-slate-900/40 divide-y divide-slate-800"></div>
  `;
  const list = group.lastElementChild;
  rows.forEach(({ item, info }) => list.appendChild(itemRow(vehicle, item, info, itemHistory(item, records).length, true)));
  // 在這台家電新增項目（例如另外加一片 HEPA 濾網），開啟時自動帶入家電名稱
  const add = document.createElement('div');
  add.className = 'pl-8 pr-4 py-2';
  add.innerHTML = `<button type="button" data-action="add-item-to-appliance" class="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 py-1"><i class="fa-solid fa-plus"></i>在這台家電新增項目</button>`;
  add.firstElementChild.dataset.id = name;
  list.appendChild(add);
  return group;
}

export function renderMaintenanceTab(vehicle) {
  const container = document.getElementById('maintenance-items-grid');
  // 重新繪製後保留已展開的家電群組（例如記一筆之後）
  const openGroups = new Set([...container.querySelectorAll(':scope > details[open][data-appliance]')].map(d => d.dataset.appliance));
  container.innerHTML = '';

  // 需要注意的排前面，同狀態依進度由高到低
  // 居家只看日期，同狀態改依剩餘天數由少到多（長週期項目進度較高，但不一定比較快到期）
  const isHome = vehicle.type === 'home';
  const rows = store.getItems(vehicle.id)
    .map(item => ({ item, info: itemStatus(vehicle, item) }))
    .sort((a, b) => STATUS_STYLE[a.info.status].rank - STATUS_STYLE[b.info.status].rank
      || (isHome && a.info.daysLeft !== b.info.daysLeft ? (a.info.daysLeft < b.info.daysLeft ? -1 : 1) : 0)
      || b.info.progress - a.info.progress);
  const alertCount = rows.filter(r => r.info.status !== 'normal').length;

  const records = store.getRecords(vehicle.id);
  if (isHome) {
    // rows 已依急迫度排序，所以每組第一項就是最需要處理的，群組也依此順序排列
    const groups = new Map();
    rows.forEach(r => {
      const key = r.item.appliance || '其他';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });
    groups.forEach((list, name) => {
      const row = applianceRow(vehicle, name, list, records);
      if (openGroups.has(name)) row.open = true;
      container.appendChild(row);
    });
  } else {
    rows.forEach(({ item, info }) => container.appendChild(itemRow(vehicle, item, info, itemHistory(item, records).length)));
  }
  container.classList.toggle('hidden', rows.length === 0);

  // Update Alert Badges
  const heroAlert = document.getElementById('hero-alert-count');
  heroAlert.textContent = alertCount;
  heroAlert.classList.toggle('text-amber-400', alertCount > 0);
  heroAlert.classList.toggle('text-slate-300', alertCount === 0);
  ['badge-tab-alert', 'badge-tab-alert-mobile'].forEach(id => {
    const badge = document.getElementById(id);
    badge.textContent = alertCount;
    badge.classList.toggle('hidden', alertCount === 0);
  });
}
