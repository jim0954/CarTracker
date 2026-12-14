// --- 電腦版日期欄位：可以直接打數字 ---
// 瀏覽器內建的日期欄位依電腦地區顯示（例如 12/12/2026 月在前），打「20261212」會打錯格。
// 有滑鼠鍵盤的裝置改成文字欄：可輸入 20261212、2026/12/12 或 2026-12-12，離開欄位時整理成 2026-12-12；
// 右邊保留日曆按鈕可以點選。手機維持原生日期選擇器（比打字方便）。

// 回傳 yyyy-mm-dd；空白回傳 ''；看不懂或不存在的日期回傳 null
export function normalizeDate(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{4})(\d{2})(\d{2})$/) || s.match(/^(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const INVALID_MSG = '請輸入日期，例如 20261212 或 2026-12-12';

function check(input) {
  const v = normalizeDate(input.value);
  input.setCustomValidity(v === null ? INVALID_MSG : '');
  return v;
}

function tidy(input) {
  const v = check(input);
  if (v !== null && v !== input.value) input.value = v;
}

function enhance(input) {
  const wrap = document.createElement('div');
  wrap.className = 'relative';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);

  // 程式設定值（例如開視窗時帶入今天）也要清掉上次留下的錯誤提示
  const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(input, 'value', {
    configurable: true,
    get() { return native.get.call(this); },
    set(v) { native.set.call(this, v); this.setCustomValidity(normalizeDate(v) === null ? INVALID_MSG : ''); }
  });

  input.type = 'text';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.maxLength = 12;
  input.placeholder = '例如 20261212';
  input.classList.add('pr-9', 'font-mono');
  input.dataset.dateText = '';
  input.addEventListener('input', () => check(input));
  input.addEventListener('blur', () => tidy(input));

  // 日曆按鈕：用隱藏的原生日期欄位開啟選擇器
  const picker = document.createElement('input');
  picker.type = 'date';
  picker.tabIndex = -1;
  picker.setAttribute('aria-hidden', 'true');
  picker.className = 'absolute right-0 bottom-0 w-px h-px opacity-0 pointer-events-none';
  picker.addEventListener('change', () => {
    input.value = picker.value;
    check(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = '選擇日期';
  btn.setAttribute('aria-label', '選擇日期');
  btn.className = 'absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-700 transition';
  btn.innerHTML = '<i class="fa-regular fa-calendar"></i>';
  btn.addEventListener('click', () => {
    picker.value = normalizeDate(input.value) || '';
    try { picker.showPicker(); } catch (e) { picker.focus(); picker.click(); }
  });
  wrap.append(picker, btn);
}

export function initDateInputs() {
  const desktop = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!desktop) return;
  document.querySelectorAll('input[type="date"]').forEach(enhance);
  // 在欄位裡直接按 Enter 送出時還沒 blur：送出前先整理成 yyyy-mm-dd（capture 先於表單自己的 submit 處理）
  document.addEventListener('submit', (e) => {
    e.target.querySelectorAll('input[data-date-text]').forEach(tidy);
  }, true);
}
