# CarTracker 汽機車保養紀錄

給家人一起使用的汽機車保養、加油、花費紀錄網頁。每個人用自己的 Google 帳號登入、管理自己的車輛；
保養快到期時會出現在 Google 日曆，並寄 Email 提醒。

**線上版：** https://jim0954.github.io/CarTracker/

## 功能
- 多台車輛管理（汽車 / 機車）
- 居家家電保養：一個家當成一台車，家裡的除濕機、暖風機、冷氣、洗衣機等濾網與清潔都是這個家的保養項目；同一台家電收成一列，顯示最快到期的項目，點開看全部子項目；新增家電時選類別帶入建議項目（或「其他」自訂），週期可設月或週
- 家電換濾網或找人清洗時，同一台的「濾網清潔」自動一併重設；項目名稱後可加備註（例如濾網規格）
- 保養項目依「里程」與「月數」自動判斷狀態：良好 / 即將到期 / 已逾期
- 依平均每日里程推算「預計到期日」
- 用車流水帳：保養、加油、稅金保險、改裝其他；金額可不填，可刪除單筆紀錄，刪除後項目的上次日期自動退回
- 保養紀錄逐項記錄零件規格與金額，總額自動加總
- 每個保養項目可查看歷次更換紀錄（日期、里程、間隔、金額）
- 加油紀錄自動計算油耗（km/L）與每公里油資
- 每月花費趨勢與支出類別圖表
- 匯出 JSON 備份 / CSV 表格，匯入還原；每三個月自動寄一份備份到每個人的信箱，也可隨時手動寄給自己
- 從其他汽機車紀錄軟體搬資料過來（[docs/IKNOW99.md](docs/IKNOW99.md)）
- Google 日曆：保養到期事件自動建立並邀請擁有者；也可手動「加入 Google 日曆」
- 每日 Email 提醒（即將到期 / 已到期）
- 手機可「加到主畫面」使用（PWA），支援離線開啟；離線時記的帳先暫存，連線後自動上傳
- 登入一次維持 30 天；共用裝置可取消「在此裝置保持登入」，關閉瀏覽器即登出
- 兩套介面可切換：深色經典（預設）與明亮「車廠」版（里程表字輪、車牌樣式選單），在右上角帳號選單切換，各裝置分開記住

## 運作模式
| 模式 | 條件 | 資料存放 |
|---|---|---|
| 本機模式 | `js/config.js` 未填設定 | 只存在目前瀏覽器 |
| 雲端模式 | `js/config.js` 填入 GAS 網址與 OAuth Client ID | 管理者的 Google 試算表，各自帳號隔離 |

雲端模式的設定步驟請看 **[docs/SETUP.md](docs/SETUP.md)**。

## 想自己架一套？
線上版只開放給管理者加入「成員」名單的帳號，其他人登入會顯示「尚未開通」。
想自己使用的話：
1. Fork 這個專案，並在 fork 的 repo 開啟 GitHub Pages（Settings → Pages → 部署 `main` 分支根目錄）
2. 用你自己的 Google 帳號完整走一次 [docs/SETUP.md](docs/SETUP.md)
3. 把你的 Apps Script 網址與 OAuth 用戶端 ID 填入 `js/config.js`

完成後就是一套獨立的系統：資料存在你自己的 Google 試算表，與線上版互不相通。

## 架構
```
瀏覽器（GitHub Pages）── Google 登入取得 ID Token
   │  POST { action, idToken, payload }
   ▼
Google Apps Script（以管理者身分執行）
   ├─ 驗證 ID Token、比對「成員」白名單
   ├─ Google 試算表：成員 / 車輛 / 保養項目 / 紀錄 / 設定
   ├─ Google 日曆：保養到期事件
   └─ 每日 8 點排程：重新推算到期日、補建日曆事件、寄 Email 提醒
```

## 專案結構
```
index.html            主頁面
manifest.webmanifest  PWA 設定
sw.js                 Service Worker（離線快取）
css/app.css           自訂樣式
js/config.js          雲端設定（GAS 網址、OAuth Client ID）
js/main.js            程式進入點
js/store.js           資料存取層（本機 / 雲端樂觀更新同步）
js/api.js             呼叫 GAS 後台
js/auth.js            Google 登入
js/session.js         登入畫面與使用者選單
js/render/            各分頁畫面
js/actions/           各功能的事件處理
js/iknow99.js         其他汽機車紀錄軟體的資料轉換
js/parts.js           保養紀錄的項目明細
gas/                  Google Apps Script 後台程式
tests/gas/            後台單元測試與本機模擬後台
tests/web/            前端單元測試
docs/SETUP.md         Google 端設定教學
docs/IKNOW99.md       從其他汽機車紀錄軟體搬資料
```
前端不需要打包工具，GitHub Pages 直接部署 `main` 分支根目錄。

## 本機開發
ES 模組無法用 `file://` 直接開啟，需要啟動本機伺服器：

```bash
npx serve . -l 5173
```
用瀏覽器開啟 `http://localhost:5173`（雲端模式的 Google 登入只接受 SETUP.md 步驟 5 授權過的網址）。

單元測試（不需要 Google 帳號）：

```bash
node tests/gas/run.js
node tests/web/iknow99.test.mjs
node tests/web/parts.test.mjs
```

更新後台程式（已設定 clasp）：

```bash
clasp push
```
推送後到 Apps Script「部署 → 管理部署作業 → 編輯 → 新版本」發布。

## 開發進度
- [x] 第 0 階段：整理專案、上傳 GitHub
- [x] 第 1 階段：資料存取層、XSS 修正
- [x] 第 2 階段：Google Apps Script + 試算表後台，各自 Google 帳號登入
- [x] 第 3 階段：Google 日曆保養提醒、每日 Email 提醒
- [x] 第 4 階段：PWA 手機加到主畫面
- [x] 第 5 階段：完成 Google 端設定並上線雲端模式；登入維持 30 天、「在此裝置保持登入」
- [x] 第 6 階段：從其他汽機車紀錄軟體匯入；保養紀錄逐項記錄金額、項目更換歷史
- [x] 第 7 階段：手機版面精簡（車輛摘要、保養、紀錄、加油頁統一樣式）
- [x] 第 8 階段：程式碼與安全性檢視修正（離線暫存補送、日期時區、油耗計算、驗證配額與公式注入防護）
- [x] 第 9 階段：備份信（每三個月自動寄送、可手動寄給自己）
- [x] 第 10 階段：上方工具列精簡（點摘要列里程即可更新、點標題重新整理）
- [x] 第 11 階段：明亮「車廠」介面，與深色經典介面並存可切換
- [x] 第 12 階段：居家家電保養（一個家整合多台家電、家電類別範本、以週為單位的週期）
- [x] 第 13 階段：家電使用調整（家電分組、換濾網連動重設、刪除紀錄退回日期、電腦版日期可直接輸入、日曆只在有變動時更新、網站更新重新整理即生效）
- [ ] 選做：LINE 推播、共用車輛、收據拍照、保險 / 驗車 / 稅金提醒
- [ ] 選做：外部函式庫（Tailwind、FontAwesome、Chart.js）改為自行代管或預先編譯
