// --- 居家家電類別與預設保養項目 ---
// 在「家」新增家電時依類別帶入；週期只是一般建議值，帶入後一律以使用者自己改的週期為準。
// months / weeks 擇一；optional 的項目預設不勾選（不是每台都需要）
export const HOME_TEMPLATES = [
  { key: 'dehumidifier', name: '除濕機', icon: 'fa-droplet', items: [
    { name: '濾網清潔', months: 2, notes: '水洗或吸塵' },
    { name: '濾網換新', months: 12 },
    { name: '水箱清洗', months: 3, optional: true }
  ] },
  { key: 'purifier', name: '空氣清淨機', icon: 'fa-wind', items: [
    { name: '預濾網清潔', months: 2, notes: '水洗或吸塵' },
    { name: '活性碳濾網更換', months: 6 },
    { name: 'HEPA 濾網更換', months: 12 },
    { name: '感測器清潔', months: 6, optional: true }
  ] },
  { key: 'heater', name: '暖風機', icon: 'fa-temperature-arrow-up', items: [
    { name: '濾網清潔', months: 3 }
  ] },
  { key: 'aircon', name: '冷氣機', icon: 'fa-snowflake', items: [
    { name: '濾網清潔', months: 3, notes: '夏天天天開可改 1～2 個月' },
    { name: '找人清洗', months: 24, optional: true }
  ] },
  { key: 'washer', name: '洗衣機', icon: 'fa-shirt', items: [
    { name: '濾網清潔', months: 2 },
    { name: '洗衣槽泡粉清潔', months: 3 },
    { name: '洗衣精盒清洗', months: 6, optional: true }
  ] },
  { key: 'dryer', name: '乾衣機', icon: 'fa-sun', items: [
    { name: '冷凝器保養', months: 3 },
    { name: '桶槽保養', months: 6 },
    { name: '排氣管清潔', months: 12, notes: '排氣式機種', optional: true }
  ] },
  { key: 'water', name: '淨水器 / 濾水器', icon: 'fa-faucet-drip', items: [
    { name: '前置 PP 濾心', months: 6 },
    { name: '活性碳濾心', months: 12 },
    { name: 'RO 膜', months: 24, optional: true },
    { name: '後置濾心', months: 12, optional: true }
  ] },
  { key: 'dispenser', name: '飲水機 / 開飲機', icon: 'fa-glass-water', items: [
    { name: '濾心更換', months: 6 },
    { name: '內膽除垢清洗', months: 6 }
  ] },
  { key: 'waterheater', name: '熱水器', icon: 'fa-fire-flame-simple', items: [
    { name: '安全檢查', months: 12 }
  ] },
  { key: 'hood', name: '抽油煙機', icon: 'fa-fire-burner', items: [
    { name: '油網、油杯清潔', months: 3 },
    { name: '找人拆洗', months: 24, optional: true }
  ] },
  { key: 'fridge', name: '冰箱', icon: 'fa-temperature-low', items: [
    { name: '濾水濾心更換', months: 6, optional: true },
    { name: '背面散熱除塵', months: 12 }
  ] },
  { key: 'erv', name: '全熱交換機 / 新風機', icon: 'fa-fan', items: [
    { name: '濾網清潔', months: 3 },
    { name: '濾網更換', months: 12 }
  ] },
  { key: 'robot', name: '掃地機器人', icon: 'fa-robot', items: [
    { name: '濾網更換', months: 3 },
    { name: '邊刷更換', months: 3 },
    { name: '主刷更換', months: 6 }
  ] },
  { key: 'vacuum', name: '吸塵器', icon: 'fa-broom', items: [
    { name: '濾網清潔', months: 3 },
    { name: 'HEPA 濾網更換', months: 12, optional: true }
  ] },
  { key: 'dishwasher', name: '洗碗機', icon: 'fa-utensils', items: [
    { name: '濾網清潔', months: 2 },
    { name: '機體清潔', months: 3 }
  ] },
  { key: 'safety', name: '住警器 / 滅火器', icon: 'fa-fire-extinguisher', items: [
    { name: '住警器測試', months: 6 },
    { name: '滅火器壓力檢查', months: 12 }
  ] },
  { key: 'tank', name: '水塔', icon: 'fa-water', items: [
    { name: '水塔清洗', months: 12 }
  ] },
  { key: 'other', name: '其他', icon: 'fa-screwdriver-wrench', items: [] }
];

export const homeIcon = category => (HOME_TEMPLATES.find(t => t.key === category) || HOME_TEMPLATES[HOME_TEMPLATES.length - 1]).icon;
