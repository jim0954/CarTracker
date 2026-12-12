// 居家（一個家整合多台家電）：類型、家電欄位、週數週期、日曆說明與提醒信
const assert = require('assert');
const { createContext } = require('./gas-mock');
const ctx = createContext({ dir: process.argv[2] || require('path').join(__dirname, '../../gas'), ownerEmail: 'owner@gmail.com' });
const G = ctx.__get;
G('setup')();
const plain = v => JSON.parse(JSON.stringify(v));
const O = 'owner@gmail.com';
const fmt = G('formatDate_');
const today = G('today_')();
const plus = d => fmt(new Date(today.getTime() + d * 86400000));

const v = plain(G('svcSaveVehicle_')(O, { name: '中和家', plate: '', type: 'home', year: 2024, currentMileage: 0 }).vehicle);
assert.strictEqual(v.type, 'home');
const sheetRow = G('readTable_')('vehicles').rows.find(r => r.id === v.id);
assert.strictEqual(sheetRow.type, 'home', 'stored as 居家 and read back');

// 每 2 週清潔：到期日 = 上次 + 14 天
const clean = plain(G('svcSaveItem_')(O, { vehicleId: v.id, appliance: '寶寶臥室 日立 RD-360HH', category: 'dehumidifier', name: '濾網清潔', intervalKm: 0, intervalMonths: 0, intervalWeeks: 2, lastKm: 0, lastDate: plus(-10) }).item);
assert.strictEqual(clean.intervalWeeks, 2);
assert.strictEqual(clean.appliance, '寶寶臥室 日立 RD-360HH');
assert.strictEqual(clean.category, 'dehumidifier');
assert.strictEqual(clean.dueDate, plus(4));
const replace = plain(G('svcSaveItem_')(O, { vehicleId: v.id, appliance: '寶寶臥室 日立 RD-360HH', category: 'dehumidifier', name: '濾網換新', intervalKm: 0, intervalMonths: 12, intervalWeeks: 0, lastKm: 0, lastDate: plus(-10) }).item);

// 日曆：說明不含里程與車牌；2 週項目最多提前 3 天提醒
const cal = [...ctx._calendars.values()][0];
const ev = [...cal.events.values()].find(e => e.title.includes('濾網清潔'));
assert.strictEqual(ev.title, '🔧 中和家 寶寶臥室 日立 RD-360HH 濾網清潔 保養到期');
assert.ok(ev.description.includes('家：中和家') && ev.description.includes('家電：寶寶臥室 日立 RD-360HH') && !ev.description.includes('km'), ev.description);
assert.deepStrictEqual(ev.reminders, [3 * 1440 - 540, 1440 - 540]);

// 保養紀錄（里程 0）更新上次日期
const rec = plain(G('svcSaveRecord_')(O, { vehicleId: v.id, date: plus(0), mileage: 0, type: 'maintenance', title: '濾網清潔', amount: 0, details: { itemIds: [clean.id], parts: [] } }));
assert.strictEqual(rec.items.find(i => i.id === clean.id).dueDate, plus(14));
assert.strictEqual(rec.items.find(i => i.id === replace.id).lastDate, plus(-10), 'other item untouched');

// 提醒信：剩 5 天的 2 週項目不算「即將到期」（提前上限 3 天），剩 3 天才寄
const items = G('readTable_')('items');
G('updateRow_')(items, items.rows.find(r => r.id === clean.id)._row, { dueDate: plus(5) });
G('sendReminders_')();
assert.strictEqual(ctx._mail.length, 0, 'not yet');
G('updateRow_')(items, items.rows.find(r => r.id === clean.id)._row, { dueDate: plus(3) });
G('sendReminders_')();
assert.strictEqual(ctx._mail.length, 1);
assert.ok(ctx._mail[0].htmlBody.includes('車輛 / 家') && ctx._mail[0].htmlBody.includes('寶寶臥室 日立 RD-360HH 濾網清潔') && ctx._mail[0].htmlBody.includes('—'));

// 舊試算表：類型下拉選單只有機車 / 汽車（沒重新初始化）。先存成汽車的「家」改成居家、或新增居家，都要寫得進去
const vt = G('readTable_')('vehicles');
const typeCol = vt.columns.find(c => c.col[0] === 'type').index + 1;
vt.sheet.getRange(2, typeCol, vt.sheet.getMaxRows() - 1, 1).setDataValidation({ list: ['機車', '汽車'] });
assert.throws(() => vt.sheet.getRange(2, typeCol).setValue('居家'), /validation/, 'mock rejects labels missing from the dropdown');
const asCar = plain(G('svcSaveVehicle_')(O, { name: '老家', plate: 'X', type: 'car', year: 2024, currentMileage: 0 }).vehicle);
G('svcSaveVehicle_')(O, { id: asCar.id, name: '老家', plate: '', type: 'home', currentMileage: 0 });
const boot = plain(G('svcBootstrap_')(O));
assert.strictEqual(boot.vehicles.find(x => x.id === asCar.id).type, 'home', 'car switched to home');
const vt2 = G('readTable_')('vehicles');
assert.ok(vt2.sheet.getRange(2, typeCol).getDataValidation().getCriteriaValues()[0].includes('居家'), 'dropdown now includes 居家');
console.log('home tests passed');
