import {
  AccessoryCategory,
  Gender,
  SkinItem,
  SkinStyleTag,
  TitleId,
  TitleItem,
} from '../types/game';

export const CATEGORY_INFO: Record<
  AccessoryCategory,
  { label: string; price: number; count: number }
> = {
  hat: { label: 'Nón', price: 500, count: 200 },
  glasses: { label: 'Mắt Kiếng', price: 500, count: 200 },
  hair: { label: 'Tóc', price: 300, count: 200 },
  top: { label: 'Áo', price: 700, count: 200 },
  pants: { label: 'Quần', price: 700, count: 200 },
  shoes: { label: 'Giày', price: 900, count: 200 },
};

export const RENAME_CARD_PRICE = 1000;

export const TITLE_ITEMS: TitleItem[] = [
  { id: 'vip', label: 'VIP', price: 5000, defaultColor: '#facc15' },
  { id: 'pro', label: 'PRO', price: 7000, defaultColor: '#38bdf8' },
  { id: 'super', label: 'SUPER', price: 10000, defaultColor: '#f43f5e' },
];

export function getTitleById(id: TitleId | string | null | undefined): TitleItem | null {
  if (!id) return null;
  return TITLE_ITEMS.find((t) => t.id === id) ?? null;
}

export const CUSTOM_COLOR_SWATCHES: string[] = [
  '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981',
  '#06b6d4', '#3b82f6', '#6366f1', '#a855f7', '#ec4899',
  '#f43f5e', '#f8fafc', '#475569', '#0f172a',
];

const STYLE_TAGS: SkinStyleTag[] = [
  'Thể Thao',
  'Thời Trang',
  'Sang Trọng',
  'Anime',
  'Đường Phố',
];

// 20 genuinely distinct style names per category & gender
const HAT_BASES_M = [
  'Mũ Lưỡi Trai', 'Vương Miện Đế Vương', 'Mũ Tai Mèo', 'Mũ Hải Tặc', 'Mũ Phù Thủy',
  'Tai Thỏ Năng Động', 'Mũ Bảo Hiểm Đua Xe', 'Mũ Beret Nghệ Sĩ', 'Mũ Cao Bồi', 'Băng Đô Ninja',
  'Mũ Phi Công Retro', 'Mũ Snapback Lật Ngược', 'Mũ Chiến Binh Sừng', 'Nón Lá Cách Tân', 'Mũ Thủy Thủ',
  'Vòng Nguyệt Quế', 'Mũ Chuông Hề', 'Mũ Áo Choàng Trùm', 'Tai Nghe Gaming', 'Mũ Đô Đốc',
];

const HAT_BASES_F = [
  'Nón Lưỡi Trai Nữ', 'Vương Miện Công Chúa', 'Mũ Tai Mèo Dễ Thương', 'Mũ Hải Tặc Nữ', 'Mũ Phù Thủy Sao',
  'Tai Thỏ Đáng Yêu', 'Mũ Bảo Hiểm Pastel', 'Nón Beret Paris', 'Nón Cói Rộng Vành', 'Vòng Thiên Thần',
  'Nơ Bướm Khổng Lồ', 'Mũ Len Quả Bông', 'Mũ Búp Bê Lolita', 'Mũ Thủy Thủ Anime', 'Mũ Phi Hành Gia',
  'Vòng Hoa Anh Đào', 'Mũ Tai Cáo Hồ Ly', 'Mũ Tai Gấu Bông', 'Tai Nghe Mèo Phát Sáng', 'Mũ Tiểu Thư Quý Tộc',
];

const GLASSES_BASES_M = [
  'Kính Tròn Trí Thức', 'Kính Phi Công Aviator', 'Kính Trái Tim Ngầu', 'Kính Cyber Tương Lai', 'Kính Ngôi Sao',
  'Kính Gọng Vuông Doanh Nhân', 'Kính Đơn Quý Ông', 'Kính Bảo Hộ Tốc Độ', 'Kính Râm Dày Retro', 'Kính Nửa Gọng Titan',
  'Kính Ma Trận Sắc Sảo', 'Kính Chiến Binh 1 Mắt', 'Kính Bơi Thể Thao', 'Kính Đèn Neon', 'Kính Mặt Nạ Ninja',
  'Kính Khung Bát Giác', 'Kính Thợ Máy Steampunk', 'Kính Phản Quang Lửa', 'Kính Gọng Gỗ Cổ Điển', 'Kính Siêu Anh Hùng',
];

const GLASSES_BASES_F = [
  'Kính Tròn Thanh Tú', 'Kính Mắt Mèo Sang Chảnh', 'Kính Trái Tim Ngọt Ngào', 'Kính Cyber Ánh Sao', 'Kính Ngôi Sao Lấp Lánh',
  'Kính Gọng Ngọc Trai', 'Kính Đơn Tiểu Thư', 'Kính Trượt Tuyết Pastel', 'Kính Oversize Thời Thượng', 'Kính Nửa Gọng Mỏng',
  'Kính Cánh Bướm', 'Kính Hoa Anh Đào', 'Kính Râm Kỳ Lân', 'Kính Pha Lê Hồng', 'Kính Mặt Nạ Dạ Hội',
  'Kính Lục Giác Thời Trang', 'Kính Steampunk Đồng', 'Kính Phản Quang Cầu Vồng', 'Kính Mảnh Dáng Dài', 'Kính Idol Sân Khấu',
];

const HAIR_BASES_M = [
  'Tóc Nhọn Siêu Cấp', 'Tóc Hai Chỏm Ngầu', 'Tóc Dài Lãng Tử', 'Tóc Buộc Sau Samurai', 'Tóc Nấm Chibi',
  'Tóc Mái Xéo Hàn Quốc', 'Tóc Xoăn Bồng Bềnh', 'Tóc Búi Đôi Võ Sĩ', 'Tóc Vuốt Ngược Pompadour', 'Tóc Tết Chiến Binh',
  'Tóc Undercut Lịch Lãm', 'Tóc Mohawk Nổi Loạn', 'Tóc Rẽ Ngôi Hoàng Tử', 'Tóc Lượn Sóng Thư Sinh', 'Tóc Đinh Thể Thao',
  'Tóc Che Một Mắt Bí Ẩn', 'Tóc Bờm Sư Tử', 'Tóc Mái Ngố Dễ Thương', 'Tóc Vuốt Sáp Đứng', 'Tóc Bạch Công Tử',
];

const HAIR_BASES_F = [
  'Tóc Nhọn Cá Tính', 'Tóc Hai Chùm Anime', 'Tóc Dài Công Chúa', 'Tóc Đuôi Ngựa Cao', 'Tóc Bob Ngắn Cúp',
  'Tóc Mái Thưa Dịu Dàng', 'Tóc Xoăn Mây Bồng', 'Tóc Búi Na Tra', 'Tóc Phồng Cổ Điển', 'Tóc Tết Đôi Dễ Thương',
  'Tóc Xoăn Lọn Lớn', 'Tóc Ngắn Tomboy', 'Tóc Hime Nhật Bản', 'Tóc Uốn Sóng Nước', 'Tóc Búi Cao Thanh Lịch',
  'Tóc Mái Xéo Quyến Rũ', 'Tóc Xù Tai Cừu', 'Tóc Bím Thác Nước', 'Tóc Chỏm Lệch Đáng Yêu', 'Tóc Thẳng Óng Ả',
];

const TOP_BASES_M = [
  'Áo Hoodie Đường Phố', 'Áo Vest Lịch Lãm', 'Áo Đấu Thể Thao', 'Áo Thủy Thủ Nam', 'Áo Choàng Hoàng Gia',
  'Áo Khoác Bomber Phồng', 'Áo Len Quàng Khăn', 'Áo Sơ Mi Nơ Cổ', 'Áo Võ Phục Đai Lưng', 'Áo Gile Công Sở',
  'Áo Giáp Chiến Binh', 'Áo Da Biker', 'Áo Khoác Măng Tô', 'Áo Kimono Cách Tân', 'Áo Phi Hành Gia',
  'Áo Thun Oversize', 'Áo Polo Thể Thao', 'Áo Phao Mùa Đông', 'Áo Đô Đốc Hải Quân', 'Áo Ninja Bóng Đêm',
];

const TOP_BASES_F = [
  'Áo Hoodie Tai Mèo', 'Áo Blazer Thanh Lịch', 'Áo Thể Thao Croptop', 'Áo Thủy Thủ Nữ Sinh', 'Áo Choàng Công Chúa',
  'Áo Khoác Phao Ngắn', 'Áo Len Khăn Choàng', 'Áo Sơ Mi Thắt Nơ', 'Áo Võ Sĩ Cách Điệu', 'Áo Gile Dạ Hội',
  'Áo Giáp Nữ Chiến Binh', 'Áo Khoác Da Cá Tính', 'Áo Măng Tô Tiểu Thư', 'Áo Kimono Hoa Đào', 'Áo Phi Hành Gia Hồng',
  'Áo Thun Năng Động', 'Áo Dạ Hội Lấp Lánh', 'Áo Len Cổ Lọ Ấm', 'Áo Idol Sân Khấu', 'Áo Phù Thủy Nhỏ',
];

const PANTS_BASES_M = [
  'Quần Kilt Chiến Binh', 'Quần Đùi Thể Thao', 'Quần Túi Hộp Cargo', 'Quần Jeans Bụi Bặm', 'Quần Váy Võ Sĩ',
  'Quần Yếm Năng Động', 'Quần Giáp Bảo Hộ', 'Quần Jogger Ôm', 'Quần Ống Rộng Hakama', 'Quần Tây Lịch Lãm',
  'Quần Bơi Đi Biển', 'Quần Da Đua Xe', 'Quần Kaki Túi Chéo', 'Quần Short Đường Phố', 'Quần Giữ Nhiệt Mùa Đông',
  'Quần Rằn Ri Đặc Nhiệm', 'Quần Bóng Rổ', 'Quần Lửng Hip-Hop', 'Quần Công Tử Hoàng Gia', 'Quần Ninja Gọn Gàng',
];

const PANTS_BASES_F = [
  'Chân Váy Xếp Ly', 'Quần Short Thể Thao', 'Quần Cargo Cá Tính', 'Quần Jeans Ôm', 'Váy Xòe Công Chúa',
  'Váy Yếm Dễ Thương', 'Váy Giáp Nữ Chiến Binh', 'Quần Jogger Pastel', 'Váy Dài Dạ Hội', 'Quần Tây Ống Suông',
  'Váy Tennis Năng Động', 'Quần Da Biker Nữ', 'Chân Váy Chữ A', 'Quần Short Ren', 'Váy Len Mùa Đông',
  'Váy Thủy Thủ Xếp Ly', 'Váy Xòe Bồng Lolita', 'Quần Culottes Thanh Lịch', 'Váy Kimono Ngắn', 'Quần Legging Siêu Tốc',
];

const SHOES_BASES_M = [
  'Giày Cổ Cao Sneaker', 'Giày Có Cánh Hermes', 'Giày Bốt Hiệp Sĩ', 'Giày Trượt Patin Phản Lực', 'Giày Lười Quý Ông',
  'Giày Bốt Chiến Binh', 'Giày Chạy Bộ Đinh', 'Giày Bốt Lông Ấm', 'Giày Da Ý Sang Trọng', 'Guốc Gỗ Ninja',
  'Giày Bóng Rổ Đế Dày', 'Giày Leo Núi Địa Hình', 'Giày Tên Lửa Không Gian', 'Giày Vải Đường Phố', 'Giày Đấu Sĩ Giáp Thép',
  'Giày Mọi Thời Trang', 'Giày Đá Bóng Sân Cỏ', 'Giày Bốt Cao Bồi', 'Giày Trượt Ván', 'Giày Hoàng Gia Đính Đá',
];

const SHOES_BASES_F = [
  'Sneaker Đế Độn Nữ', 'Giày Có Cánh Thiên Thần', 'Bốt Cổ Cao Thời Trang', 'Giày Patin Phát Sáng', 'Giày Búp Bê Thắt Nơ',
  'Bốt Cá Tính Khóa Đồng', 'Giày Chạy Bộ Nhẹ', 'Bốt Lông Thỏ Mùa Đông', 'Giày Cao Gót Pha Lê', 'Guốc Nhật Bản Dễ Thương',
  'Sneaker Pastel Năng Động', 'Giày Mary Jane Anime', 'Giày Phản Lực Hồng', 'Giày Vải Hoa Văn', 'Bốt Nữ Chiến Binh',
  'Giày Lười Ngọc Trai', 'Giày Thể Thao Tennis', 'Bốt Cao Cổ Da Lộn', 'Giày Múa Ba Lê', 'Giày Công Chúa Đính Nơ',
];

const ADJECTIVES = [
  'Hoàng Kim', 'Thiên Thanh', 'Hồng Ngọc', 'Lục Bảo', 'Hổ Phách',
  'Rực Lửa', 'Băng Giá', 'Bóng Đêm', 'Ánh Sao', 'Cầu Vồng',
];

const PALETTES: Array<[string, string, string]> = [
  ['#ef4444', '#991b1b', '#fbbf24'],
  ['#3b82f6', '#1e3a8a', '#38bdf8'],
  ['#f59e0b', '#78350f', '#fef08a'],
  ['#10b981', '#064e3b', '#a7f3d0'],
  ['#ec4899', '#831843', '#fbcfe8'],
  ['#8b5cf6', '#4c1d95', '#ddd6fe'],
  ['#1e293b', '#0f172a', '#fbbf24'],
  ['#f8fafc', '#cbd5e1', '#f43f5e'],
  ['#06b6d4', '#164e63', '#fde047'],
  ['#ea580c', '#7c2d12', '#fed7aa'],
  ['#14b8a6', '#134e4a', '#ffffff'],
  ['#6366f1', '#312e81', '#f472b6'],
  ['#84cc16', '#365314', '#fef9c3'],
  ['#d946ef', '#701a75', '#67e8f9'],
  ['#b91c1c', '#450a0a', '#e2e8f0'],
  ['#0ea5e9', '#0c4a6e', '#fb923c'],
  ['#ca8a04', '#422006', '#fef3c7'],
  ['#334155', '#0f172a', '#22d3ee'],
  ['#e11d48', '#881337', '#fde047'],
  ['#4f46e5', '#1e1b4b', '#34d399'],
];

const PATTERNS: SkinItem['pattern'][] = [
  'solid', 'stripe', 'trim', 'gradient', 'checkered',
];

function getBaseNames(cat: AccessoryCategory, gender: Gender): string[] {
  if (cat === 'hat') return gender === 'male' ? HAT_BASES_M : HAT_BASES_F;
  if (cat === 'glasses') return gender === 'male' ? GLASSES_BASES_M : GLASSES_BASES_F;
  if (cat === 'hair') return gender === 'male' ? HAIR_BASES_M : HAIR_BASES_F;
  if (cat === 'top') return gender === 'male' ? TOP_BASES_M : TOP_BASES_F;
  if (cat === 'pants') return gender === 'male' ? PANTS_BASES_M : PANTS_BASES_F;
  return gender === 'male' ? SHOES_BASES_M : SHOES_BASES_F;
}

function buildCatalog(): SkinItem[] {
  const items: SkinItem[] = [];
  const categories: AccessoryCategory[] = [
    'hat', 'glasses', 'hair', 'top', 'pants', 'shoes',
  ];
  const genders: Gender[] = ['male', 'female'];

  for (const gender of genders) {
    for (const category of categories) {
      const bases = getBaseNames(category, gender);
      const { price, count } = CATEGORY_INFO[category];

      for (let i = 0; i < count; i++) {
        // Interleave silhouettes + ornaments + styles so EVERY page of 20 has 20 distinct styles!
        const pageIndex = Math.floor(i / 20); // 0..9
        const posInPage = i % 20; // 0..19
        const silhouette = (posInPage + pageIndex * 3) % 20; // 20 distinct silhouettes per page!
        const ornament = (pageIndex + posInPage) % 5; // 5 structural ornament variants
        const adjIndex = (pageIndex * 2 + Math.floor(posInPage / 5)) % ADJECTIVES.length;
        const paletteIdx = (i * 11 + pageIndex * 3 + (gender === 'female' ? 4 : 0)) % PALETTES.length;
        const [primaryColor, secondaryColor, accentColor] = PALETTES[paletteIdx];
        const styleTag = STYLE_TAGS[(pageIndex + posInPage) % STYLE_TAGS.length];
        const pattern = PATTERNS[(pageIndex + ornament) % PATTERNS.length];
        const metallic = styleTag === 'Sang Trọng' || ornament === 4;

        const baseName = bases[silhouette];
        const adj = ADJECTIVES[adjIndex];

        items.push({
          id: `${gender}_${category}_${i}`,
          category,
          gender,
          index: i,
          name: `${baseName} ${adj} #${i + 1}`,
          price,
          styleTag,
          silhouette,
          ornament,
          primaryColor,
          secondaryColor,
          accentColor,
          metallic,
          pattern,
        });
      }
    }
  }
  return items;
}

export const ALL_SKINS: SkinItem[] = buildCatalog();

const SKIN_MAP = new Map<string, SkinItem>(ALL_SKINS.map((s) => [s.id, s]));

export function getSkinById(id: string | null | undefined): SkinItem | null {
  if (!id) return null;
  return SKIN_MAP.get(id) ?? null;
}

export function getSkinsFor(
  gender: Gender,
  category: AccessoryCategory
): SkinItem[] {
  return ALL_SKINS.filter((s) => s.gender === gender && s.category === category);
}
