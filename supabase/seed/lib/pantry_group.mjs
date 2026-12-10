// Canonical Vietnamese ingredient -> pantry_group classifier used for
// initial seeding (seed_sql.mjs) and one-time backfill (backfill_pantry_group.mjs).
// Runtime apps read ingredients.pantry_group directly from the database.

export const PANTRY_GROUPS = [
  'meat_seafood',
  'vegetables',
  'spices',
  'dry_other',
  'self_prepared',
];

export const GROUP_PREFIXES = {
  meat_seafood: [
    'thịt', 'bò', 'lợn', 'heo', 'gà', 'vịt', 'ngan', 'ngỗng', 'dê', 'cừu', 'thỏ',
    'chim', 'ếch', 'đùi', 'ức', 'cổ cánh', 'sườn', 'ba chỉ', 'chân giò', 'giò',
    'chả', 'lạp xưởng', 'xúc xích', 'pate', 'dăm bông', 'giăm bông', 'nạc',
    'mỡ', 'bì', 'bóng bì', 'lòng', 'gan', 'tim', 'cật', 'bầu dục', 'mề',
    'lưỡi', 'phổi', 'ruột non', 'tiết', 'xương', 'bao tử', 'phi lê', 'cá',
    'tôm', 'tép', 'cua', 'ghẹ', 'mực', 'bạch tuộc', 'ngao', 'sò', 'ốc', 'hến',
    'trai', 'lươn', 'rươi', 'trứng', 'bắp bò', 'bóng cá', 'đầu cá',
  ],
  vegetables: [
    'rau', 'cải', 'bắp cải', 'cà chua', 'cà rốt', 'cà tím', 'cà pháo', 'hành',
    'tỏi', 'ớt', 'gừng', 'riềng', 'nghệ', 'sả', 'chanh', 'nước cốt chanh',
    'quất', 'tắc', 'khoai', 'bí', 'bông bí', 'bầu', 'mướp', 'dưa', 'dứa',
    'dừa', 'su hào', 'su su', 'măng', 'nấm', 'mộc nhĩ', 'giá', 'đậu bắp',
    'đậu cô ve', 'đậu hà lan', 'hạt đậu hà lan', 'quả đậu hà lan', 'đậu que',
    'ngô', 'xà lách', 'húng', 'mùi', 'ngò', 'tía tô', 'kinh giới', 'lá',
    'thì là', 'thìa là', 'cần', 'hẹ', 'hoa', 'súp lơ', 'củ', 'chuối', 'xoài',
    'đu đủ', 'khế', 'me', 'quả', 'gấc', 'sấu', 'táo', 'cam', 'bưởi', 'ổi',
    'nhãn', 'mía', 'ngó sen', 'hạt sen', 'nhị sen', 'đinh lăng', 'dọc mùng',
    'kiệu',
  ],
  spices: [
    'muối', 'đường', 'nước mắm', 'mắm', 'hạt nêm', 'bột ngọt', 'mì chính',
    'mỳ chính', 'hạt tiêu', 'tiêu', 'xì dầu', 'nước tương', 'tương', 'dầu ăn',
    'dầu hào', 'dầu mè', 'dầu vừng', 'dầu thực vật', 'dầu chiên', 'dầu rán',
    'dầu gà', 'dầu điều', 'hạt điều màu', 'giấm', 'sa tế', 'ngũ vị hương',
    'bột cà ri', 'bột nghệ', 'ớt bột', 'bột canh', 'bột gà', 'hoa hồi',
    'thảo quả', 'quế', 'rau quế', 'húng quế', 'đinh hương', 'nguyệt quế',
    'hạt mùi', 'mật ong', 'mật mía', 'mạch nha', 'nước hàng', 'nước màu',
    'chao', 'mẻ', 'gia vị', 'vani', 'mù tạt', 'diêm tiêu', 'tinh dầu',
    'sốt', 'xốt', 'nước sốt', 'nước xốt',
  ],
  dry_other: [],
  self_prepared: [],
};

const PREFIX_INDEX = Object.entries(GROUP_PREFIXES)
  .flatMap(([group, prefixes]) => prefixes.map((p) => [p, group]))
  .sort((a, b) => b[0].length - a[0].length);

export function classifyIngredientGroup(name) {
  const n = String(name ?? '').trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
  for (const [prefix, group] of PREFIX_INDEX) {
    if (n === prefix || n.startsWith(`${prefix} `)) return group;
  }
  return 'dry_other';
}
