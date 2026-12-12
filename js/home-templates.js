// --- 居家設備類別與預設保養項目 ---
// 新增居家設備時依類別帶入；週期為一般說明書與廠商常見建議，帶入後可自行修改或刪除。
// months / weeks 擇一（週數用於每 2～4 週的清潔）
export const HOME_TEMPLATES = [
  { key: 'dehumidifier', name: '除濕機', items: [
    { name: '濾網清潔', weeks: 4, notes: '水洗或吸塵' },
    { name: '濾網換新', months: 12 },
    { name: '水箱清洗', months: 1 }
  ] },
  { key: 'purifier', name: '空氣清淨機', items: [
    { name: '預濾網清潔', weeks: 4, notes: '水洗或吸塵' },
    { name: '活性碳濾網更換', months: 6 },
    { name: 'HEPA 濾網更換', months: 12 },
    { name: '感測器清潔', months: 3 }
  ] },
  { key: 'heater', name: '暖風機', items: [
    { name: '濾網清潔', months: 3 }
  ] },
  { key: 'aircon', name: '冷氣機', items: [
    { name: '濾網清潔', months: 1 },
    { name: '找人清洗', months: 12 }
  ] },
  { key: 'washer', name: '洗衣機', items: [
    { name: '濾網清潔', months: 1 },
    { name: '洗衣槽泡粉清潔', months: 2 },
    { name: '洗衣精盒清洗', months: 3 }
  ] },
  { key: 'dryer', name: '乾衣機', items: [
    { name: '冷凝器保養', months: 1 },
    { name: '桶槽保養', months: 6 },
    { name: '排氣管清潔', months: 12, notes: '排氣式機種' }
  ] },
  { key: 'water', name: '淨水器 / 濾水器', items: [
    { name: '前置 PP 濾心', months: 6 },
    { name: '活性碳濾心', months: 12 },
    { name: 'RO 膜', months: 24 },
    { name: '後置濾心', months: 12 }
  ] },
  { key: 'dispenser', name: '飲水機 / 開飲機', items: [
    { name: '濾心更換', months: 6 },
    { name: '內膽除垢清洗', months: 6 }
  ] },
  { key: 'waterheater', name: '熱水器', items: [
    { name: '安全檢查', months: 12 }
  ] },
  { key: 'hood', name: '抽油煙機', items: [
    { name: '油網、油杯清潔', months: 1 },
    { name: '找人拆洗', months: 12 }
  ] },
  { key: 'fridge', name: '冰箱', items: [
    { name: '濾水濾心更換', months: 6 },
    { name: '背面散熱除塵', months: 12 }
  ] },
  { key: 'erv', name: '全熱交換機 / 新風機', items: [
    { name: '濾網清潔', months: 3 },
    { name: '濾網更換', months: 12 }
  ] },
  { key: 'robot', name: '掃地機器人', items: [
    { name: '濾網更換', months: 3 },
    { name: '邊刷更換', months: 3 },
    { name: '主刷更換', months: 6 }
  ] },
  { key: 'vacuum', name: '吸塵器', items: [
    { name: '濾網清潔', months: 1 },
    { name: 'HEPA 濾網更換', months: 12 }
  ] },
  { key: 'dishwasher', name: '洗碗機', items: [
    { name: '濾網清潔', months: 1 },
    { name: '機體清潔', months: 3 }
  ] },
  { key: 'safety', name: '住警器 / 滅火器', items: [
    { name: '住警器測試', months: 6 },
    { name: '滅火器壓力檢查', months: 12 }
  ] },
  { key: 'tank', name: '水塔', items: [
    { name: '水塔清洗', months: 12 }
  ] },
  { key: 'other', name: '其他（自己新增項目）', items: [] }
];
