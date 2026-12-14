// 刪除保養紀錄時退回項目的上次日期與里程
const assert = require('assert');
const { createContext } = require('./gas-mock');
const ctx = createContext({ dir: process.argv[2] || require('path').join(__dirname, '../../gas'), ownerEmail: 'owner@gmail.com' });
const G = ctx.__get;
G('setup')();
const plain = v => JSON.parse(JSON.stringify(v));
const O = 'owner@gmail.com';
const item = id => G('readTable_')('items').rows.find(r => r.id === id);

const home = plain(G('svcSaveVehicle_')(O, { name: '中和家', plate: '', type: 'home', year: 2024, currentMileage: 0 }).vehicle);
const newItem = (name, lastDate) => plain(G('svcSaveItem_')(O, { vehicleId: home.id, appliance: '日立', category: 'dehumidifier', name, intervalKm: 0, intervalMonths: 3, intervalWeeks: 0, lastKm: 0, lastDate }).item);
const record = (date, items) => plain(G('svcSaveRecord_')(O, { vehicleId: home.id, date, mileage: 0, type: 'maintenance', title: 't', amount: 0, details: { itemIds: items.map(i => i.id), parts: [] } })).record;
const del = rec => G('svcDeleteRecord_')(O, rec.id);

// 1. 換新時一併帶入清潔；刪除後兩項都退回原本的日期（清潔原本是尚未記錄）
const replace = newItem('濾網換新', '2026-06-01');
const clean = newItem('濾網清潔', '');
const r1 = record('2026-12-14', [replace, clean]);
assert.deepStrictEqual(r1.itemsBefore[replace.id], { lastDate: '2026-06-01', lastKm: 0 }, 'snapshot kept on record');
assert.strictEqual(item(clean.id).lastDate, '2026-12-14');
del(r1);
assert.strictEqual(item(replace.id).lastDate, '2026-06-01', 'reverted to the date before the record');
assert.strictEqual(item(clean.id).lastDate, '', 'reverted to 尚未記錄');

// 2. 兩筆紀錄，刪掉較新那筆 → 退回較舊那筆
const a = record('2026-09-01', [clean]);
const b = record('2026-12-01', [clean]);
del(b);
assert.strictEqual(item(clean.id).lastDate, '2026-09-01', 'reverted to the previous record');

// 3. 紀錄之後手動改過日期 → 刪除紀錄不動它
const c = record('2026-12-10', [clean]);
G('svcSaveItem_')(O, { id: clean.id, lastDate: '2026-12-12' });
del(c);
assert.strictEqual(item(clean.id).lastDate, '2026-12-12', 'manual edit kept');

// 4. 補登較舊的紀錄（沒有更新項目）→ 刪除它不動項目
const old = record('2025-01-01', [clean]);
assert.deepStrictEqual(old.itemsBefore, {}, 'backfill did not touch the item');
del(old);
assert.strictEqual(item(clean.id).lastDate, '2026-12-12');
del(a);
assert.strictEqual(item(clean.id).lastDate, '2026-12-12', 'older record deletion leaves newer state');

// 5. 汽機車同樣適用：里程也退回
const moto = plain(G('svcSaveVehicle_')(O, { name: 'RAY', plate: 'A-1', type: 'moto', year: 2024, currentMileage: 1000 }).vehicle);
const oil = plain(G('svcSaveItem_')(O, { vehicleId: moto.id, name: '機油', intervalKm: 1000, intervalMonths: 0, lastKm: 500, lastDate: '2026-10-01' }).item);
const m = plain(G('svcSaveRecord_')(O, { vehicleId: moto.id, date: '2026-12-01', mileage: 1500, type: 'maintenance', title: '機油', amount: 300, details: { itemIds: [oil.id], parts: [] } })).record;
assert.strictEqual(item(oil.id).lastKm, 1500);
del(m);
assert.strictEqual(item(oil.id).lastKm, 500);
assert.strictEqual(item(oil.id).lastDate, '2026-10-01');
console.log('record delete tests passed');
