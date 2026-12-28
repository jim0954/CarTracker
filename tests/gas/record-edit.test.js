// 編輯保養紀錄時，項目的上次日期與里程要跟著更新
const assert = require('assert');
const { createContext } = require('./gas-mock');
const ctx = createContext({ dir: process.argv[2] || require('path').join(__dirname, '../../gas'), ownerEmail: 'owner@gmail.com' });
const G = ctx.__get;
G('setup')();
const plain = v => JSON.parse(JSON.stringify(v));
const O = 'owner@gmail.com';
const state = id => { const r = G('readTable_')('items').rows.find(x => x.id === id); return `${r.lastDate}/${Number(r.lastKm) || 0}`; };

const moto = plain(G('svcSaveVehicle_')(O, { name: 'RAY', plate: 'A-1', type: 'moto', year: 2020, currentMileage: 44000 }).vehicle);
const newItem = (name, lastDate, lastKm) => plain(G('svcSaveItem_')(O, { vehicleId: moto.id, name, intervalKm: 5000, intervalMonths: 24, lastKm, lastDate }).item);
const save = (rec, date, mileage, items) => plain(G('svcSaveRecord_')(O, { ...(rec ? { id: rec.id } : {}), vehicleId: moto.id, date, mileage, type: 'maintenance', title: 't', amount: 0, details: { itemIds: items.map(i => i.id), parts: [] } }));

// 1. 先存機油，再編輯補上煞車油：煞車油也要更新（使用者回報的情況）
const oil = newItem('機油', '2026-10-01', 43000);
const brake = newItem('煞車油', '2024-12-14', 41705);
let res = save(null, '2026-12-28', 44400, [oil]);
const rec = res.record;
res = save(rec, '2026-12-28', 44400, [oil, brake]);
assert.strictEqual(state(brake.id), '2026-12-28/44400', 'item added while editing is updated');
assert.strictEqual(res.items.find(i => i.id === brake.id).lastDate, '2026-12-28', 'response carries the new state');
assert.deepStrictEqual(res.record.itemsBefore[brake.id], { lastDate: '2024-12-14', lastKm: 41705 });

// 2. 修正前就存壞的紀錄（有連結項目但沒更新過）：重新儲存一次即可補上
G('svcSaveItem_')(O, { id: brake.id, lastDate: '2024-12-14', lastKm: 41705 });
const table = G('readTable_')('records');
G('updateRow_')(table, table.rows.find(r => r.id === rec.id)._row, { itemsBefore: { [oil.id]: { lastDate: '2026-10-01', lastKm: 43000 } } });
save(rec, '2026-12-28', 44400, [oil, brake]);
assert.strictEqual(state(brake.id), '2026-12-28/44400', 're-saving repairs a broken record');

// 3. 改日期與里程：項目跟著改，車輛里程較高時也更新
res = save(rec, '2026-12-27', 44500, [oil, brake]);
assert.strictEqual(state(oil.id), '2026-12-27/44500');
assert.strictEqual(state(brake.id), '2026-12-27/44500');
assert.strictEqual(res.vehicle.currentMileage, 44500);

// 4. 編輯時移除項目：退回原本的狀態；刪除紀錄也能退回
save(rec, '2026-12-27', 44500, [oil]);
assert.strictEqual(state(brake.id), '2024-12-14/41705', 'removed item reverts');
save(rec, '2026-12-27', 44500, [oil, brake]);
G('svcDeleteRecord_')(O, rec.id);
assert.strictEqual(state(oil.id), '2026-10-01/43000');
assert.strictEqual(state(brake.id), '2024-12-14/41705');

// 5. 只改備註時，不蓋掉使用者之後手動改的日期
const r5 = save(null, '2026-12-20', 44400, [oil]).record;
G('svcSaveItem_')(O, { id: oil.id, lastDate: '2026-12-01', lastKm: 44100 });
save(r5, '2026-12-20', 44400, [oil]);
assert.strictEqual(state(oil.id), '2026-12-01/44100', 'manual edit kept');

// 6. 編輯較舊的紀錄補上項目，不蓋掉較新的狀態
const r6 = save(null, '2023-01-01', 30000, []).record;
save(r6, '2023-01-01', 30000, [brake]);
assert.strictEqual(state(brake.id), '2024-12-14/41705');

// 7. 舊紀錄沒存更新前狀態：改日期仍會跟著改
const r7 = save(null, '2026-12-22', 44400, [brake]).record;
const t7 = G('readTable_')('records');
G('updateRow_')(t7, t7.rows.find(r => r.id === r7.id)._row, { itemsBefore: {} });
save(r7, '2026-12-21', 44400, [brake]);
assert.strictEqual(state(brake.id), '2026-12-21/44400', 'legacy record date change follows');
console.log('record edit tests passed');
