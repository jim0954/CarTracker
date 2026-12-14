// --- 程式進入點 ---
import * as store from './store.js';
import { isCloudMode } from './config.js';
import { AUTH_ERROR_CODES } from './api.js';
import { startSession, showLogin, showLoading, hideLoading } from './session.js';
import { initModals, showToast, openConfirmModal } from './utils.js';
import { renderApp } from './render/app.js';
import { initTabs } from './actions/tabs.js';
import { initVehicleActions } from './actions/vehicle.js';
import { initRecordActions, editRecord, deleteRecord } from './actions/record.js';
import { initItemActions, initApplianceActions, addMaintenanceItem, editMaintenanceItem, deleteMaintenanceItem, quickCompleteMaintenance, showItemHistory } from './actions/item.js';
import { initBackupActions } from './actions/backup.js';
import { initTheme, onThemeChange } from './theme.js';
import { initDateInputs } from './date-input.js';

// 動態產生的卡片/表格按鈕以 data-action 委派處理
const delegatedActions = {
  'edit-item': editMaintenanceItem,
  'delete-item': deleteMaintenanceItem,
  'complete-item': quickCompleteMaintenance,
  'item-history': showItemHistory,
  'add-item-to-appliance': addMaintenanceItem,
  'edit-record': editRecord,
  'delete-record': deleteRecord
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const handler = delegatedActions[btn.dataset.action];
  if (handler) handler(btn.dataset.id);
});

initModals();
initDateInputs();
initTabs();
initVehicleActions();
initRecordActions();
initItemActions();
initApplianceActions();
initBackupActions();
initTheme();
onThemeChange(() => renderApp());

function handleCloudError(err) {
  if (AUTH_ERROR_CODES.includes(err.code)) showLogin(err.message);
  else showToast(err.message, 'error');
}

function updateSyncIndicator({ pending, error }) {
  const btn = document.getElementById('btn-sync');
  const icon = document.getElementById('sync-icon');
  if (pending > 0) {
    icon.className = 'fa-solid fa-circle-notch fa-spin text-emerald-400';
    btn.title = '同步中…';
  } else if (error) {
    icon.className = 'fa-solid fa-triangle-exclamation text-rose-400';
    btn.title = '同步失敗，點擊重新載入';
  } else {
    icon.className = 'fa-solid fa-rotate';
    btn.title = '重新整理';
  }
}

// 這台裝置還有啟用雲端前的本機資料時，詢問是否上傳
function offerLocalUpload() {
  const local = store.getPendingLocalData();
  if (!local) return;
  const message = `這台裝置上有啟用雲端前的本機資料（${local.vehicles.length} 台車、${local.records.length} 筆紀錄），要合併上傳到你的雲端帳號嗎？`
    + '\n\n選「取消」之後不再詢問，仍可在「資料備份」用匯入功能上傳。';
  openConfirmModal('上傳本機資料', message, async () => {
    showLoading('上傳本機資料中…');
    try {
      const result = await store.uploadLocalData(local);
      showToast(`已上傳 ${result.vehicles} 台車、${result.records} 筆紀錄`);
    } catch (err) {
      handleCloudError(err);
    } finally {
      hideLoading();
    }
  }, () => store.dismissLocalUpload());
}

async function loadCloudData(user) {
  // 有快取先顯示，再背景更新
  if (store.loadCloudCache(user.email)) renderApp();
  else showLoading('從雲端載入資料…');
  try {
    await store.reloadFromCloud();
    hideLoading();
    offerLocalUpload();
  } catch (err) {
    handleCloudError(err);
  } finally {
    hideLoading();
  }
}

function initCloudMode() {
  store.onChange(renderApp);
  store.onSyncState(updateSyncIndicator);
  store.setErrorHandler(handleCloudError);

  document.getElementById('backup-desc').textContent =
    '資料儲存在雲端（Google 試算表），換手機或電腦登入同一個 Google 帳號即可使用。也可以匯出備份檔自行保存。';
  document.getElementById('import-desc').textContent = '以備份檔取代你在雲端的所有資料';
  document.getElementById('btn-email-backup').classList.remove('hidden');

  // 點左上角標題也可以重新整理
  document.getElementById('btn-brand').addEventListener('click', () => document.getElementById('btn-sync').click());

  document.getElementById('btn-sync').addEventListener('click', () => {
    if (store.hasPendingSync()) return;
    store.reloadFromCloud()
      .then(() => showToast('已更新為雲端最新資料'))
      .catch(handleCloudError);
  });

  // 恢復網路時補送離線期間暫存的變更
  window.addEventListener('online', () => {
    if (!store.hasUnsentChanges()) return;
    store.reloadFromCloud()
      .then(() => showToast('離線時的變更已上傳'))
      .catch(handleCloudError);
  });

  // 還有資料尚未同步時，離開頁面前提醒
  window.addEventListener('beforeunload', (e) => {
    if (store.hasPendingSync()) e.preventDefault();
  });

  startSession(loadCloudData);
}

// 可加到主畫面並離線開啟（需 https 或 localhost）
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Service worker 註冊失敗', err));
}

// 本機模式直接使用瀏覽器資料；雲端模式需先登入
if (isCloudMode) {
  initCloudMode();
} else {
  store.load();
  renderApp();
}
