import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Bomb,
  Check,
  Crown,
  Edit3,
  Flame,
  Footprints,
  Hand,
  Heart,
  Info,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Repeat,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { MAPS } from '../data/botsAndMaps';
import { DEFAULT_EQUIPPED, DEFAULT_PROFILE } from '../utils/storage';
import {
  CATEGORY_INFO,
  CUSTOM_COLOR_SWATCHES,
  getSkinsFor,
  getTitleById,
  RENAME_CARD_PRICE,
  TITLE_ITEMS,
} from '../data/skins';
import {
  AccessoryCategory,
  Gender,
  MapConfig,
  PlayerProfile,
  ShopCategory,
  SkinItem,
  SkinStyleTag,
  TitleItem,
} from '../types/game';
import { GoldCoinIcon } from './GoldCoinIcon';
import { LockerPreview3D } from './LockerPreview3D';
import { SkinItemGraphic } from './SkinItemGraphic';

interface LobbyLockerProps {
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onStartMatch: (map: MapConfig) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleSound: () => void;
}

const CATEGORIES: AccessoryCategory[] = [
  'hat',
  'glasses',
  'hair',
  'top',
  'pants',
  'shoes',
];

const STYLE_FILTERS: Array<'Tất cả' | SkinStyleTag> = [
  'Tất cả',
  'Thời Trang',
  'Sang Trọng',
  'Thể Thao',
  'Anime',
  'Đường Phố',
];

const PAGE_SIZE = 20;
const GENDER_CARD_PRICE = 1000;

export const LobbyLocker: React.FC<LobbyLockerProps> = ({
  profile,
  onUpdateProfile,
  onStartMatch,
  isFullscreen,
  onToggleFullscreen,
  onToggleSound,
}) => {
  const [activeTab, setActiveTab] = useState<ShopCategory>('hat');
  const [styleFilter, setStyleFilter] = useState<'Tất cả' | SkinStyleTag>('Tất cả');
  const [page, setPage] = useState(0);
  const [previewWalk, setPreviewWalk] = useState(false);
  const [tryOnItem, setTryOnItem] = useState<SkinItem | null>(null);
  const [tryOnTitle, setTryOnTitle] = useState<TitleItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const gridScrollRef = useRef<HTMLDivElement | null>(null);

  // Onboarding & confirmation dialogs
  const [nameInput, setNameInput] = useState(profile.name || '');
  const [confirmNameModal, setConfirmNameModal] = useState<string | null>(null);
  const [confirmGenderModal, setConfirmGenderModal] = useState<Gender | null>(null);
  const [confirmBuyModal, setConfirmBuyModal] = useState<SkinItem | null>(null);
  const [confirmBuyTitleModal, setConfirmBuyTitleModal] = useState<TitleItem | null>(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryTab, setInventoryTab] = useState<ShopCategory>('hat');
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [confirmRenameModal, setConfirmRenameModal] = useState<string | null>(null);
  const [confirmSwitchGenderModal, setConfirmSwitchGenderModal] = useState(false);
  const [confirmDeleteCharModal, setConfirmDeleteCharModal] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);

  // Active gender displayed in both 3D preview & wardrobe
  const activeGender: Gender = profile.gender;
  const isTitleTab = activeTab === 'title';
  const activeSkinCategory: AccessoryCategory = isTitleTab ? 'hat' : activeTab;
  const ownedTitleIds = profile.ownedTitleIds || [];
  const totalOwnedCount = profile.ownedSkinIds.length + ownedTitleIds.length;

  useEffect(() => {
    soundEngine.startLobbyMusic();
    const unlockMusic = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlockMusic, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockMusic);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  // Strictly show Male fashion for Male character, Female fashion for Female character
  const filteredSkins = useMemo(() => {
    const base = getSkinsFor(activeGender, activeSkinCategory);
    return base.filter((item) => {
      if (styleFilter !== 'Tất cả' && item.styleTag !== styleFilter) return false;
      return true;
    });
  }, [activeGender, activeSkinCategory, styleFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredSkins.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedSkins = useMemo(
    () =>
      filteredSkins.slice(
        safePage * PAGE_SIZE,
        (safePage + 1) * PAGE_SIZE
      ),
    [filteredSkins, safePage]
  );

  // Live 3D equipped + currently tried-on item
  const previewEquipped = useMemo(() => {
    if (!tryOnItem || tryOnItem.gender !== activeGender) {
      return profile.equipped;
    }
    return {
      ...profile.equipped,
      [tryOnItem.category]: tryOnItem.id,
    };
  }, [profile.equipped, activeGender, tryOnItem]);

  const previewEquippedTitle = useMemo(() => {
    const active = tryOnTitle || getTitleById(profile.equippedTitleId);
    if (!active) return null;
    return {
      label: active.label,
      color: profile.titleColor || active.defaultColor,
    };
  }, [tryOnTitle, profile.equippedTitleId, profile.titleColor]);

  const inventorySkins = useMemo(() => {
    if (inventoryTab === 'title') return [];
    return getSkinsFor(activeGender, inventoryTab).filter((item) =>
      profile.ownedSkinIds.includes(item.id)
    );
  }, [activeGender, inventoryTab, profile.ownedSkinIds]);

  const inventoryTitles = useMemo(
    () => TITLE_ITEMS.filter((t) => ownedTitleIds.includes(t.id)),
    [ownedTitleIds]
  );

  const handleSelectTab = (cat: ShopCategory) => {
    soundEngine.playUiClick();
    setActiveTab(cat);
    setPage(0);
    setTryOnItem(null);
    setTryOnTitle(null);
    gridScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangePage = (nextPage: number) => {
    soundEngine.playUiClick();
    setPage(nextPage);
    setTryOnItem(null);
    gridScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSetCustomColor = (hex: string | null) => {
    soundEngine.playUiClick();
    if (isTitleTab) {
      onUpdateProfile({
        ...profile,
        titleColor: hex,
      });
      return;
    }
    const nextCustom = { ...(profile.customColors || {}) };
    if (hex === null) {
      delete nextCustom[activeSkinCategory];
    } else {
      nextCustom[activeSkinCategory] = hex;
    }
    onUpdateProfile({
      ...profile,
      customColors: nextCustom,
    });
  };

  const handleSetTitleColor = (hex: string | null) => {
    soundEngine.playUiClick();
    onUpdateProfile({
      ...profile,
      titleColor: hex,
    });
  };

  const handleTryOrToggleTitle = (item: TitleItem) => {
    const owned = ownedTitleIds.includes(item.id);
    soundEngine.playUiClick();
    if (owned) {
      const currentlyEquipped = profile.equippedTitleId === item.id;
      onUpdateProfile({
        ...profile,
        equippedTitleId: currentlyEquipped ? null : item.id,
      });
      setTryOnTitle(null);
    } else {
      setTryOnTitle((prev) => (prev?.id === item.id ? null : item));
    }
  };

  const handleRequestBuyTitle = (item: TitleItem) => {
    if (profile.gold < item.price) {
      soundEngine.playError();
      showToast(`Không đủ vàng! Cần ${item.price.toLocaleString('vi-VN')} vàng để mua Danh Hiệu ${item.label}.`);
      return;
    }
    soundEngine.playUiClick();
    setConfirmBuyTitleModal(item);
  };

  const handleConfirmPurchaseTitle = (item: TitleItem) => {
    if (profile.gold < item.price) {
      soundEngine.playError();
      setConfirmBuyTitleModal(null);
      return;
    }
    soundEngine.playBuySuccess();
    onUpdateProfile({
      ...profile,
      gold: profile.gold - item.price,
      ownedTitleIds: ownedTitleIds.includes(item.id)
        ? ownedTitleIds
        : [...ownedTitleIds, item.id],
      equippedTitleId: item.id,
    });
    setTryOnTitle(null);
    setConfirmBuyTitleModal(null);
    showToast(`Đã mua vĩnh viễn và đeo Danh Hiệu ${item.label}!`);
  };

  const handleTryOrToggleOwned = (item: SkinItem) => {
    const owned = profile.ownedSkinIds.includes(item.id);
    soundEngine.playUiClick();
    if (owned) {
      const currentlyEquipped = profile.equipped[item.category] === item.id;
      onUpdateProfile({
        ...profile,
        equipped: {
          ...profile.equipped,
          [item.category]: currentlyEquipped ? null : item.id,
        },
      });
      setTryOnItem(null);
    } else {
      setTryOnItem((prev) => (prev?.id === item.id ? null : item));
    }
  };

  const handleRequestBuy = (item: SkinItem) => {
    if (profile.gold < item.price) {
      soundEngine.playError();
      showToast(`Không đủ vàng! Cần ${item.price} vàng để mua món này.`);
      return;
    }
    soundEngine.playUiClick();
    setConfirmBuyModal(item);
  };

  const handleConfirmPurchase = (item: SkinItem) => {
    if (profile.gold < item.price) {
      soundEngine.playError();
      setConfirmBuyModal(null);
      return;
    }
    soundEngine.playBuySuccess();
    onUpdateProfile({
      ...profile,
      gold: profile.gold - item.price,
      ownedSkinIds: [...profile.ownedSkinIds, item.id],
      equipped: {
        ...profile.equipped,
        [item.category]: item.id,
      },
    });
    setTryOnItem(null);
    setConfirmBuyModal(null);
    showToast(`Đã mua và trang bị: ${item.name}!`);
  };

  const handleStart = () => {
    if (!profile.nameLocked) {
      soundEngine.playError();
      showToast('Vui lòng đặt tên nhân vật trước khi vào trận!');
      return;
    }
    if (!profile.genderLocked) {
      soundEngine.playError();
      showToast('Vui lòng chọn nhân vật Nam hoặc Nữ trước khi vào trận!');
      return;
    }
    soundEngine.playUiClick();
    soundEngine.stopMusic();

    // Force Fullscreen & Landscape orientation when entering battle on PC, Android, iOS
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    orient?.lock?.('landscape').catch(() => {});

    const randomMap = MAPS[Math.floor(Math.random() * MAPS.length)];
    onStartMatch(randomMap);
  };

  const targetNextGender: Gender = activeGender === 'male' ? 'female' : 'male';
  const activeCustomColor = isTitleTab
    ? profile.titleColor
    : profile.customColors?.[activeSkinCategory];

  return (
    <div
      className="fixed inset-0 flex flex-col overflow-hidden animate-screen-in"
      style={{
        background:
          'radial-gradient(circle at 20% 20%, #0369a1 0%, #1e3a8a 45%, #1e1b4b 100%)',
      }}
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-5 py-2.5 bg-slate-950/45 border-b border-white/15 shrink-0">
        <div className="flex items-center gap-2.5">
          <GoldCoinIcon size={28} />
          <span className="lobby-neon-boom text-xl sm:text-2xl font-extrabold tracking-tight leading-none select-none">
            Boom Vui
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-sm">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setInventoryOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-100 border border-emerald-400/50 transition-colors cursor-pointer whitespace-nowrap shadow-md"
          >
            <Backpack className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Kho Đồ Tôi</span>
            {totalOwnedCount > 0 && (
              <span className="font-mono-num rounded-md bg-emerald-400 text-slate-950 px-1.5 py-0.5 text-[11px] font-extrabold leading-none">
                {totalOwnedCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2 bg-slate-900/75 border border-amber-400/40 rounded-xl px-3.5 py-1.5 shadow-md">
            <GoldCoinIcon size={24} />
            <span className="font-mono-num font-bold text-amber-300 text-base">
              {profile.gold.toLocaleString('vi-VN')}
            </span>
            <span className="text-xs text-amber-100/80 hidden sm:inline">Vàng</span>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900/70 px-3 py-2 text-xs font-semibold text-white border border-white/15 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {profile.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-amber-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-400" />
            )}
            <span className="hidden sm:inline">
              {profile.soundEnabled ? 'Âm thanh' : 'Đã tắt'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900/70 px-3 py-2 text-xs font-semibold text-white border border-white/15 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-sky-300" />
            ) : (
              <Maximize2 className="w-4 h-4 text-sky-300" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? 'Cửa sổ' : 'Toàn màn hình'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setIntroOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 border border-sky-400/40 hover:bg-sky-500/35 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Info className="w-4 h-4 text-amber-300" />
            <span>Giới Thiệu</span>
          </button>
        </div>
      </header>

      {/* Main Content Split */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3.5 p-3.5 overflow-y-auto lg:overflow-hidden">
        {/* LEFT COLUMN: Identity + Pure 3D Chibi Showcase + Map & Play */}
        <section className="lg:col-span-5 xl:col-span-4 flex flex-col gap-3 min-h-0">
          {/* Player Identity Card */}
          <div className="rounded-2xl bg-slate-900/65 border border-white/15 p-3 flex flex-col gap-2 shrink-0">
            {!profile.nameLocked ? (
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-amber-300">
                  Bước 1 · Đặt tên nhân vật (Cố định sau khi xác nhận)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={16}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Nhập tên chiến binh..."
                    className="flex-1 rounded-xl bg-slate-950/70 border border-white/20 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = nameInput.trim();
                      if (trimmed.length < 2) {
                        soundEngine.playError();
                        showToast('Tên phải có ít nhất 2 ký tự!');
                        return;
                      }
                      soundEngine.playUiClick();
                      setConfirmNameModal(trimmed);
                    }}
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Xác Nhận
                  </button>
                </div>
              </div>
            ) : !profile.genderLocked ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">
                    Tên: <span className="text-amber-300">{profile.name}</span>
                  </span>
                  <span className="text-xs text-sky-200">Bước 2 · Chọn giới tính</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onMouseEnter={() =>
                      onUpdateProfile({ ...profile, gender: 'male' })
                    }
                    onClick={() => {
                      soundEngine.playUiClick();
                      onUpdateProfile({ ...profile, gender: 'male' });
                      setConfirmGenderModal('male');
                    }}
                    className="rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold py-2.5 text-sm border border-sky-300/40 transition-colors cursor-pointer"
                  >
                    Nhân Vật Nam
                  </button>
                  <button
                    type="button"
                    onMouseEnter={() =>
                      onUpdateProfile({ ...profile, gender: 'female' })
                    }
                    onClick={() => {
                      soundEngine.playUiClick();
                      onUpdateProfile({ ...profile, gender: 'female' });
                      setConfirmGenderModal('female');
                    }}
                    className="rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold py-2.5 text-sm border border-pink-300/40 transition-colors cursor-pointer"
                  >
                    Nhân Vật Nữ
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-base font-bold text-white leading-tight">
                    {profile.name}
                  </div>
                  <div className="text-xs text-sky-200/80 mt-0.5">
                    Thời trang {activeGender === 'male' ? 'Nam' : 'Nữ'} · Sở hữu{' '}
                    {totalOwnedCount} món
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setPreviewWalk((w) => !w);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    previewWalk
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-800 text-slate-200 border-white/15 hover:bg-slate-700'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span>{previewWalk ? 'Đang chạy' : 'Thử dáng đi'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Pure 3D Chibi Character Showcase (zero overlay captions) */}
          <div className="relative flex-1 min-h-[240px] rounded-2xl bg-gradient-to-b from-sky-500/20 via-indigo-950/50 to-slate-950/80 border border-white/15 overflow-hidden shadow-xl">
            <LockerPreview3D
              gender={activeGender}
              equipped={previewEquipped}
              customColors={profile.customColors}
              equippedTitle={previewEquippedTitle}
              isWalkingPreview={previewWalk}
            />
          </div>

          {/* Try-On Action Bar when trying an unowned item or title */}
          {tryOnItem && !profile.ownedSkinIds.includes(tryOnItem.id) && (
            <div className="rounded-xl bg-slate-900/90 border border-amber-400/50 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-amber-200 truncate">
                {tryOnItem.name}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTryOnItem(null)}
                  className="rounded-lg bg-slate-700 hover:bg-slate-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Bỏ thử
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestBuy(tryOnItem)}
                  className="flex items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <span>Mua {tryOnItem.price}</span>
                  <GoldCoinIcon size={14} />
                </button>
              </div>
            </div>
          )}

          {tryOnTitle && !ownedTitleIds.includes(tryOnTitle.id) && (
            <div className="rounded-xl bg-slate-900/90 border border-fuchsia-400/60 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-amber-200 truncate">
                Danh Hiệu {tryOnTitle.label}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTryOnTitle(null)}
                  className="rounded-lg bg-slate-700 hover:bg-slate-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Bỏ thử
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestBuyTitle(tryOnTitle)}
                  className="flex items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <span>Mua {tryOnTitle.price.toLocaleString('vi-VN')}</span>
                  <GoldCoinIcon size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Random 20-Map Match Start */}
          <div className="rounded-2xl bg-slate-900/70 border border-white/15 p-3 flex flex-col gap-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Shuffle className="w-4 h-4" />
                <span>20 Bản Đồ Ngẫu Nhiên</span>
              </div>
              <span className="text-slate-300 font-medium">5 phút · 1 vs 3 Bot</span>
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 text-slate-950 font-extrabold text-lg sm:text-xl py-2.5 shadow-lg shadow-orange-500/25 transition-all cursor-pointer active:scale-[0.99]"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>VÀO TRẬN ĐẤU</span>
            </button>
          </div>
        </section>

        {/* RIGHT COLUMN: Gender-Exclusive Visual Catalog + Custom Color Picker + Cards */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col rounded-2xl bg-slate-900/65 border border-white/15 p-3.5 min-h-0">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10 shrink-0">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const info = CATEGORY_INFO[cat];
                const active = activeTab === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectTab(cat)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700/80'
                    }`}
                  >
                    <span>{info.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono-num text-xs ${
                        active ? 'text-slate-800' : 'text-amber-300'
                      }`}
                    >
                      <span>{info.price}</span>
                      <GoldCoinIcon size={13} />
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectTab('title')}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  isTitleTab
                    ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 shadow-md shadow-amber-400/30'
                    : 'bg-slate-800/80 text-amber-200 border border-amber-400/40 hover:bg-slate-700/80'
                }`}
              >
                <Crown className={`w-3.5 h-3.5 ${isTitleTab ? 'text-slate-950' : 'text-amber-300'}`} />
                <span>Danh Hiệu</span>
                <span
                  className={`inline-flex items-center gap-1 font-mono-num text-xs ${
                    isTitleTab ? 'text-slate-800' : 'text-amber-300'
                  }`}
                >
                  <span>5.000+</span>
                  <GoldCoinIcon size={13} />
                </span>
              </button>
            </div>
            <div className="text-xs font-semibold text-sky-200">
              {isTitleTab
                ? 'Vòng sáng Neon (Nam & Nữ)'
                : `Bộ sưu tập ${activeGender === 'male' ? 'Nam' : 'Nữ'} (200 kiểu)`}
            </div>
          </div>

          {/* Style Filter + Custom Color Picker */}
          <div className="flex flex-col gap-2 py-2.5 shrink-0">
            {!isTitleTab && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {STYLE_FILTERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setStyleFilter(st);
                      setPage(0);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      styleFilter === st
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}

            {/* Free Custom Color Bar for the active category or Title Halo */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <div className="flex items-center gap-1 text-xs text-sky-200 shrink-0">
                <Palette className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {isTitleTab
                    ? 'Chọn màu Danh Hiệu:'
                    : `Chọn màu ${CATEGORY_INFO[activeSkinCategory].label}:`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSetCustomColor(null)}
                title="Màu mặc định của mẫu"
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer shrink-0 ${
                  !activeCustomColor
                    ? 'bg-white text-slate-950 border-white'
                    : 'bg-slate-800 text-slate-300 border-white/15'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Màu gốc</span>
              </button>
              {CUSTOM_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => handleSetCustomColor(hex)}
                  aria-label={`Chọn màu ${hex}`}
                  className={`w-6 h-6 rounded-full border-2 shrink-0 cursor-pointer transition-transform ${
                    activeCustomColor === hex
                      ? 'border-white scale-115 shadow-[0_0_8px_rgba(255,255,255,0.85)]'
                      : 'border-slate-950/80 hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={activeCustomColor || '#fbbf24'}
                onChange={(e) => handleSetCustomColor(e.target.value)}
                title="Tự pha màu tùy thích"
                className="w-7 h-6 rounded border border-white/25 bg-transparent cursor-pointer shrink-0"
              />
            </div>
          </div>

          {/* Grid Area: Either 3 Neon Title Cards or 200-Item Visual Apparel Grid */}
          <div
            ref={gridScrollRef}
            className="flex-1 min-h-[220px] overflow-y-auto custom-scroll pr-1"
          >
            {isTitleTab ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {TITLE_ITEMS.map((item) => {
                    const owned = ownedTitleIds.includes(item.id);
                    const equipped = profile.equippedTitleId === item.id;
                    const trying = tryOnTitle?.id === item.id;
                    const displayColor = profile.titleColor || item.defaultColor;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-3 transition-all ${
                          equipped
                            ? 'bg-emerald-950/50 border-emerald-400/80 shadow-lg'
                            : trying
                              ? 'bg-indigo-950/70 border-amber-400 shadow-lg'
                              : 'bg-slate-800/70 border-white/15 hover:border-amber-300/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleTryOrToggleTitle(item)}
                          className="h-32 w-full rounded-xl bg-slate-950/85 border border-white/10 relative flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-950 transition-colors overflow-hidden"
                        >
                          {/* Glowing Angel Halo SVG + Neon Title Text */}
                          <div
                            className="title-halo-blink flex flex-col items-center justify-center"
                            style={{ color: displayColor }}
                          >
                            <span
                              className="text-3xl font-black tracking-[0.22em] select-none leading-none"
                              style={{
                                color: '#ffffff',
                                textShadow: `0 0 8px ${displayColor}, 0 0 18px ${displayColor}, 0 0 32px ${displayColor}`,
                              }}
                            >
                              {item.label}
                            </span>
                            <div
                              className="w-28 h-4 rounded-full border-2 mt-1.5"
                              style={{
                                borderColor: displayColor,
                                boxShadow: `0 0 10px ${displayColor}, inset 0 0 8px ${displayColor}`,
                              }}
                            />
                          </div>

                          {equipped && (
                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow">
                              <Check className="w-4 h-4 stroke-[3]" />
                            </div>
                          )}
                          {trying && !owned && (
                            <span className="absolute bottom-2 right-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                              Đang thử
                            </span>
                          )}
                        </button>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-white">
                            Danh Hiệu {item.label}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-num text-sm font-bold text-amber-300">
                            <span>{item.price.toLocaleString('vi-VN')}</span>
                            <GoldCoinIcon size={15} />
                          </span>
                        </div>

                        {owned ? (
                          <button
                            type="button"
                            onClick={() => handleTryOrToggleTitle(item)}
                            className={`w-full rounded-xl py-2 px-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              equipped
                                ? 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Tháo ra' : 'Đeo Danh Hiệu'}
                          </button>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleTryOrToggleTitle(item)}
                              className={`rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
                                trying
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-slate-700 hover:bg-slate-600 text-white'
                              }`}
                            >
                              {trying ? 'Đang thử' : 'Mặc thử'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestBuyTitle(item)}
                              className="rounded-xl py-2 px-2 text-xs font-bold flex items-center justify-center gap-1 bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <span>Mua</span>
                              <span className="font-mono-num">
                                {item.price.toLocaleString('vi-VN')}
                              </span>
                              <GoldCoinIcon size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-slate-950/60 border border-amber-400/25 p-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Danh hiệu phát sáng kiểu <strong className="text-amber-300">vòng sáng thiên thần neon</strong> chớp sáng ngay trên đầu cả nhân vật <strong className="text-sky-300">Nam</strong> và <strong className="text-pink-300">Nữ</strong> khi vào trận. Mua 1 lần sở hữu <strong className="text-emerald-300">vĩnh viễn</strong> và có thể đổi màu tự do bất cứ lúc nào.
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                {pagedSkins.map((item) => {
                  const owned = profile.ownedSkinIds.includes(item.id);
                  const equipped = profile.equipped[item.category] === item.id;
                  const trying = tryOnItem?.id === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl p-2 border flex flex-col justify-between gap-2 transition-all ${
                        equipped
                          ? 'bg-emerald-950/55 border-emerald-400/75'
                          : trying
                            ? 'bg-sky-950/65 border-amber-400'
                            : 'bg-slate-800/65 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleTryOrToggleOwned(item)}
                        className="h-20 w-full rounded-lg bg-slate-900/70 border border-white/10 p-1.5 relative flex items-center justify-center cursor-pointer hover:bg-slate-900 transition-colors"
                      >
                        <SkinItemGraphic
                          item={item}
                          overrideColor={activeCustomColor ?? undefined}
                        />
                        {equipped && (
                          <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        )}
                        {trying && !owned && (
                          <span className="absolute bottom-1 right-1 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                            Đang thử
                          </span>
                        )}
                      </button>

                      {owned ? (
                        <button
                          type="button"
                          onClick={() => handleTryOrToggleOwned(item)}
                          className={`w-full rounded-lg py-1.5 px-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            equipped
                              ? 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {equipped ? 'Tháo ra' : 'Mặc'}
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleTryOrToggleOwned(item)}
                            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              trying
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-slate-700 hover:bg-slate-600 text-white'
                            }`}
                          >
                            {trying ? 'Đang thử' : 'Mặc thử'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestBuy(item)}
                            className="rounded-lg py-1.5 px-1 text-xs font-bold flex items-center justify-center gap-1 bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span className="font-mono-num">{item.price}</span>
                            <GoldCoinIcon size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pagination + Rename Card + Gender Switch Card */}
          <div className="pt-2.5 mt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5">
              {!isTitleTab ? (
                <>
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => handleChangePage(Math.max(0, safePage - 1))}
                    className="rounded-lg bg-slate-800 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    Trước
                  </button>
                  <span className="font-mono-num text-xs text-slate-200 px-1.5">
                    Trang {safePage + 1}/{totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() =>
                      handleChangePage(Math.min(totalPages - 1, safePage + 1))
                    }
                    className="rounded-lg bg-slate-800 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    Sau
                  </button>
                </>
              ) : (
                <span className="text-xs font-semibold text-amber-300/90">
                  3 Danh Hiệu VIP · PRO · SUPER
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2.5 bg-slate-950/60 border border-amber-400/30 rounded-xl px-3 py-1.5">
                <Edit3 className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-xs font-bold text-white whitespace-nowrap">
                  Thẻ Đổi Tên
                </span>
                <button
                  type="button"
                  disabled={!profile.nameLocked}
                  onClick={() => {
                    if (profile.gold < RENAME_CARD_PRICE) {
                      soundEngine.playError();
                      showToast('Cần 1.000 vàng để mua Thẻ Đổi Tên!');
                      return;
                    }
                    soundEngine.playUiClick();
                    setRenameInput('');
                    setRenameModalOpen(true);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs px-2.5 py-1 cursor-pointer whitespace-nowrap"
                >
                  <span className="font-mono-num">{RENAME_CARD_PRICE}</span>
                  <GoldCoinIcon size={14} />
                </button>
              </div>

              <div className="flex items-center gap-2.5 bg-slate-950/60 border border-sky-400/30 rounded-xl px-3 py-1.5">
                <Repeat className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="text-xs font-bold text-white whitespace-nowrap">
                  Thẻ Đổi Nam/Nữ
                </span>
                <button
                  type="button"
                  disabled={!profile.genderLocked}
                  onClick={() => {
                    if (profile.gold < GENDER_CARD_PRICE) {
                      soundEngine.playError();
                      showToast('Cần 1.000 vàng để mua Thẻ Đổi Nam/Nữ!');
                      return;
                    }
                    soundEngine.playUiClick();
                    setConfirmSwitchGenderModal(true);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 font-bold text-xs px-2.5 py-1 cursor-pointer whitespace-nowrap"
                >
                  <span className="font-mono-num">{GENDER_CARD_PRICE}</span>
                  <GoldCoinIcon size={14} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setConfirmDeleteCharModal(true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-rose-950/75 hover:bg-rose-900/90 border border-rose-400/45 px-3 py-2 text-xs font-bold text-rose-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Xóa Nhân Vật</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-950/95 border border-amber-400/60 px-5 py-2.5 text-sm font-semibold text-amber-200 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Confirm Buy Skin Modal (Yes / No) */}
      {confirmBuyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-amber-400/50 p-6 shadow-2xl">
            <div className="w-24 h-20 mx-auto mb-3 rounded-xl bg-slate-800 border border-white/15 p-2 flex items-center justify-center">
              <SkinItemGraphic
                item={confirmBuyModal}
                overrideColor={profile.customColors?.[confirmBuyModal.category]}
              />
            </div>
            <h3 className="text-lg font-bold text-white text-center mb-1">
              Xác nhận mua trang phục
            </h3>
            <p className="text-sm text-slate-300 text-center mb-5">
              Bạn có đồng ý mua{' '}
              <span className="font-bold text-amber-300">{confirmBuyModal.name}</span>{' '}
              với giá{' '}
              <span className="font-bold text-amber-300">{confirmBuyModal.price} vàng</span> không?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setConfirmBuyModal(null);
                }}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPurchase(confirmBuyModal)}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm py-2.5 cursor-pointer"
              >
                Đồng Ý Mua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Buy Title Modal (Yes / No) */}
      {confirmBuyTitleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-amber-400/60 p-6 shadow-2xl">
            <div className="w-full h-24 mx-auto mb-3 rounded-xl bg-slate-950 border border-white/15 p-2 flex flex-col items-center justify-center">
              <div
                className="title-halo-blink flex flex-col items-center"
                style={{ color: profile.titleColor || confirmBuyTitleModal.defaultColor }}
              >
                <span
                  className="text-3xl font-black tracking-[0.22em] leading-none"
                  style={{
                    color: '#ffffff',
                    textShadow: `0 0 8px ${profile.titleColor || confirmBuyTitleModal.defaultColor}, 0 0 20px ${profile.titleColor || confirmBuyTitleModal.defaultColor}`,
                  }}
                >
                  {confirmBuyTitleModal.label}
                </span>
                <div
                  className="w-28 h-3.5 rounded-full border-2 mt-1.5"
                  style={{
                    borderColor: profile.titleColor || confirmBuyTitleModal.defaultColor,
                    boxShadow: `0 0 10px ${profile.titleColor || confirmBuyTitleModal.defaultColor}`,
                  }}
                />
              </div>
            </div>
            <h3 className="text-lg font-bold text-white text-center mb-1">
              Xác nhận mua Danh Hiệu
            </h3>
            <p className="text-sm text-slate-300 text-center mb-5">
              Bạn có đồng ý mua vĩnh viễn Danh Hiệu{' '}
              <span className="font-bold text-amber-300">{confirmBuyTitleModal.label}</span>{' '}
              với giá{' '}
              <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                <span>{confirmBuyTitleModal.price.toLocaleString('vi-VN')}</span>
                <GoldCoinIcon size={14} />
              </span>{' '}
              không?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setConfirmBuyTitleModal(null);
                }}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPurchaseTitle(confirmBuyTitleModal)}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm py-2.5 cursor-pointer"
              >
                Đồng Ý Mua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kho Đồ Tôi Modal (My Owned Inventory) */}
      {inventoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setInventoryOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88dvh] flex flex-col rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-emerald-400/50 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-950/75 shrink-0">
              <div className="flex items-center gap-2.5">
                <Backpack className="w-5 h-5 text-emerald-300" />
                <div>
                  <h3 className="text-lg font-extrabold text-white leading-tight">
                    Kho Đồ Tôi
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Tổng sở hữu: <strong className="text-emerald-300">{totalOwnedCount}</strong> vật phẩm vĩnh viễn
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setInventoryOpen(false);
                }}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Đóng Kho Đồ Tôi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category tabs matching the shop */}
            <div className="flex flex-wrap gap-1.5 px-5 py-3 border-b border-white/10 bg-slate-900/60 shrink-0">
              {CATEGORIES.map((cat) => {
                const count = getSkinsFor(activeGender, cat).filter((item) =>
                  profile.ownedSkinIds.includes(item.id)
                ).length;
                const active = inventoryTab === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setInventoryTab(cat);
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-400 text-slate-950 shadow'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <span>{CATEGORY_INFO[cat].label}</span>
                    <span
                      className={`font-mono-num text-[11px] rounded px-1.5 py-0.5 leading-none ${
                        active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-950/60 text-emerald-300'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setInventoryTab('title');
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  inventoryTab === 'title'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-amber-200 border border-amber-400/35 hover:bg-slate-700'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Danh Hiệu</span>
                <span
                  className={`font-mono-num text-[11px] rounded px-1.5 py-0.5 leading-none ${
                    inventoryTab === 'title' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-950/60 text-amber-300'
                  }`}
                >
                  {inventoryTitles.length}
                </span>
              </button>
            </div>

            {/* Inventory Content */}
            <div className="flex-1 min-h-[220px] p-5 overflow-y-auto custom-scroll">
              {inventoryTab === 'title' ? (
                inventoryTitles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                    <Crown className="w-10 h-10 text-amber-400/50" />
                    <p className="text-sm text-slate-300">
                      Bạn chưa sở hữu Danh Hiệu nào.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setInventoryOpen(false);
                        handleSelectTab('title');
                      }}
                      className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2 cursor-pointer"
                    >
                      Xem Cửa Hàng Danh Hiệu
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      <div className="flex items-center gap-1 text-xs text-sky-200 shrink-0">
                        <Palette className="w-3.5 h-3.5 text-amber-300" />
                        <span>Đổi màu Danh Hiệu:</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSetTitleColor(null)}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer shrink-0 ${
                          !profile.titleColor
                            ? 'bg-white text-slate-950 border-white'
                            : 'bg-slate-800 text-slate-300 border-white/15'
                        }`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Màu gốc</span>
                      </button>
                      {CUSTOM_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => handleSetTitleColor(hex)}
                          className={`w-6 h-6 rounded-full border-2 shrink-0 cursor-pointer transition-transform ${
                            profile.titleColor === hex
                              ? 'border-white scale-115 shadow-[0_0_8px_rgba(255,255,255,0.85)]'
                              : 'border-slate-950/80 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={profile.titleColor || '#fbbf24'}
                        onChange={(e) => handleSetTitleColor(e.target.value)}
                        title="Tự pha màu Danh Hiệu"
                        className="w-7 h-6 rounded border border-white/25 bg-transparent cursor-pointer shrink-0"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {inventoryTitles.map((item) => {
                        const equipped = profile.equippedTitleId === item.id;
                        const displayColor = profile.titleColor || item.defaultColor;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl p-3 border flex flex-col gap-2.5 ${
                              equipped
                                ? 'bg-emerald-950/55 border-emerald-400/80'
                                : 'bg-slate-800/70 border-white/15'
                            }`}
                          >
                            <div className="h-24 rounded-lg bg-slate-950 border border-white/10 flex flex-col items-center justify-center relative">
                              <div
                                className="title-halo-blink flex flex-col items-center"
                                style={{ color: displayColor }}
                              >
                                <span
                                  className="text-2xl font-black tracking-[0.2em] leading-none"
                                  style={{
                                    color: '#ffffff',
                                    textShadow: `0 0 8px ${displayColor}, 0 0 18px ${displayColor}`,
                                  }}
                                >
                                  {item.label}
                                </span>
                                <div
                                  className="w-24 h-3 rounded-full border-2 mt-1"
                                  style={{
                                    borderColor: displayColor,
                                    boxShadow: `0 0 8px ${displayColor}`,
                                  }}
                                />
                              </div>
                              {equipped && (
                                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleTryOrToggleTitle(item)}
                              className={`w-full rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-slate-700 hover:bg-slate-600 text-white'
                                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              }`}
                            >
                              {equipped ? 'Tháo ra' : 'Đeo Danh Hiệu'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )
              ) : inventorySkins.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                  <Backpack className="w-10 h-10 text-emerald-400/45" />
                  <p className="text-sm text-slate-300">
                    Bạn chưa mua món <strong>{CATEGORY_INFO[inventoryTab].label}</strong> nào cho nhân vật {activeGender === 'male' ? 'Nam' : 'Nữ'}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setInventoryOpen(false);
                      handleSelectTab(inventoryTab);
                    }}
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2 cursor-pointer"
                  >
                    Mua {CATEGORY_INFO[inventoryTab].label} Tại Cửa Hàng
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {inventorySkins.map((item) => {
                    const equipped = profile.equipped[item.category] === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl p-2 border flex flex-col justify-between gap-2 ${
                          equipped
                            ? 'bg-emerald-950/55 border-emerald-400/80'
                            : 'bg-slate-800/65 border-white/10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleTryOrToggleOwned(item)}
                          className="h-20 w-full rounded-lg bg-slate-900/75 border border-white/10 p-1.5 relative flex items-center justify-center cursor-pointer"
                        >
                          <SkinItemGraphic
                            item={item}
                            overrideColor={profile.customColors?.[item.category]}
                          />
                          {equipped && (
                            <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          )}
                        </button>
                        <span className="text-[11px] font-semibold text-slate-200 truncate text-center">
                          {item.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleTryOrToggleOwned(item)}
                          className={`w-full rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                            equipped
                              ? 'bg-slate-700 hover:bg-slate-600 text-white'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {equipped ? 'Tháo ra' : 'Mặc'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-slate-950/85 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-300 shrink-0">
              <span>
                Trang phục &amp; Danh Hiệu mua 1 lần dùng <strong className="text-emerald-300">vĩnh viễn</strong> khi thi đấu. Thẻ Đổi Tên và Thẻ Đổi Nam/Nữ dùng <strong className="text-amber-300">1 lần là mất</strong>.
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setInventoryOpen(false);
                }}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-1.5 cursor-pointer shrink-0"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Name Modal (Yes / No) */}
      {confirmNameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-white/20 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">
              Xác nhận đặt tên nhân vật
            </h3>
            <p className="text-sm text-slate-300 mb-5 leading-relaxed">
              Bạn có đồng ý đặt tên{' '}
              <span className="font-bold text-amber-300">“{confirmNameModal}”</span>?
              Sau khi xác nhận tên sẽ cố định (đổi lại tốn 1.000 vàng).
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmNameModal(null)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm px-5 py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playBuySuccess();
                  onUpdateProfile({
                    ...profile,
                    name: confirmNameModal,
                    nameLocked: true,
                  });
                  setConfirmNameModal(null);
                }}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-5 py-2.5 cursor-pointer"
              >
                Đồng Ý
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Gender Modal (Yes / No) */}
      {confirmGenderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-white/20 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">
              Xác nhận chọn giới tính
            </h3>
            <p className="text-sm text-slate-300 mb-5 leading-relaxed">
              Bạn có đồng ý chọn nhân vật{' '}
              <span className="font-bold text-sky-300">
                {confirmGenderModal === 'male' ? 'Nam' : 'Nữ'}
              </span>
              ? (Đổi lại sau này cần Thẻ Đổi Nam/Nữ giá 1.000 vàng).
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmGenderModal(null)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm px-5 py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playBuySuccess();
                  onUpdateProfile({
                    ...profile,
                    gender: confirmGenderModal,
                    genderLocked: true,
                  });
                  setConfirmGenderModal(null);
                }}
                className="rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm px-5 py-2.5 cursor-pointer"
              >
                Đồng Ý
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Gender Switch Card (1000 Gold) */}
      {confirmSwitchGenderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-sky-400/50 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">
              Sử dụng Thẻ Đổi Nam / Nữ (1.000 vàng)
            </h3>
            <p className="text-sm text-slate-300 mb-5 leading-relaxed">
              Bạn có đồng ý dùng <span className="font-bold text-amber-300">1.000 vàng</span> để chuyển nhân vật sang{' '}
              <span className="font-bold text-sky-300">
                {targetNextGender === 'male' ? 'Nam' : 'Nữ'}
              </span>
              ?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmSwitchGenderModal(false)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm px-5 py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => {
                  if (profile.gold < GENDER_CARD_PRICE) return;
                  soundEngine.playBuySuccess();
                  onUpdateProfile({
                    ...profile,
                    gender: targetNextGender,
                    gold: profile.gold - GENDER_CARD_PRICE,
                    equipped: {
                      hat: null,
                      glasses: null,
                      hair: null,
                      top: null,
                      pants: null,
                      shoes: null,
                    },
                  });
                  setTryOnItem(null);
                  setPage(0);
                  setConfirmSwitchGenderModal(false);
                  showToast(
                    `Đã chuyển sang nhân vật ${targetNextGender === 'male' ? 'Nam' : 'Nữ'}!`
                  );
                }}
                className="rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm px-5 py-2.5 cursor-pointer"
              >
                Đồng Ý Đổi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Card Modals */}
      {renameModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/40 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">
              Thẻ Đổi Tên (1.000 vàng)
            </h3>
            <input
              type="text"
              maxLength={16}
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              placeholder="Nhập tên mới..."
              className="w-full rounded-xl bg-slate-950 border border-white/20 px-3.5 py-2.5 text-sm text-white mb-4 focus:outline-none focus:border-amber-400"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRenameModalOpen(false)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = renameInput.trim();
                  if (t.length < 2) {
                    soundEngine.playError();
                    showToast('Tên mới phải có ít nhất 2 ký tự!');
                    return;
                  }
                  setRenameModalOpen(false);
                  setConfirmRenameModal(t);
                }}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-4 py-2 cursor-pointer"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmRenameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/50 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">
              Xác nhận đổi tên
            </h3>
            <p className="text-sm text-slate-300 mb-5">
              Bạn có đồng ý tiêu <span className="font-bold text-amber-300">1.000 vàng</span> để đổi tên thành{' '}
              <span className="font-bold text-amber-300">“{confirmRenameModal}”</span>?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmRenameModal(null)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm px-5 py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => {
                  if (profile.gold < RENAME_CARD_PRICE) return;
                  soundEngine.playBuySuccess();
                  onUpdateProfile({
                    ...profile,
                    name: confirmRenameModal,
                    gold: profile.gold - RENAME_CARD_PRICE,
                  });
                  setConfirmRenameModal(null);
                  showToast(`Đã đổi tên thành ${confirmRenameModal}!`);
                }}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-5 py-2.5 cursor-pointer"
              >
                Đồng Ý
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Character Modal (Yes / No) */}
      {confirmDeleteCharModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-rose-500/50 p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 mb-2">
              <Trash2 className="w-5 h-5 text-rose-400 shrink-0" />
              <h3 className="text-lg font-bold text-white">
                Xác nhận xóa nhân vật
              </h3>
            </div>
            <p className="text-sm text-slate-300 mb-5 leading-relaxed">
              Bạn có chắc chắn muốn xóa nhân vật hiện tại để tạo lại nhân vật mới không? Toàn bộ tên, giới tính, trang phục đã mua và số vàng hiện có sẽ được đặt lại về mặc định (1.000 vàng).
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setConfirmDeleteCharModal(false);
                }}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm px-5 py-2.5 cursor-pointer"
              >
                Không
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playBuySuccess();
                  onUpdateProfile({
                    ...DEFAULT_PROFILE,
                    equipped: { ...DEFAULT_EQUIPPED },
                    customColors: {},
                    ownedSkinIds: [],
                    ownedTitleIds: [],
                    equippedTitleId: null,
                    titleColor: null,
                    soundEnabled: profile.soundEnabled,
                  });
                  setNameInput('');
                  setTryOnItem(null);
                  setTryOnTitle(null);
                  setPage(0);
                  setConfirmDeleteCharModal(false);
                  showToast('Đã xóa nhân vật! Hãy đặt tên & chọn nhân vật mới.');
                }}
                className="rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm px-5 py-2.5 cursor-pointer"
              >
                Đồng Ý Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Giới Thiệu & Hướng Dẫn Chơi Modal */}
      {introOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setIntroOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-sky-400/45 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-950/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <Info className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-extrabold text-white">
                  Giới Thiệu &amp; Hướng Dẫn Chơi Boom Vui 3D
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setIntroOpen(false);
                }}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Đóng giới thiệu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto custom-scroll space-y-4 text-sm text-slate-200 leading-relaxed">
              <div className="rounded-xl bg-slate-800/60 border border-white/10 p-3.5">
                <h4 className="font-bold text-amber-300 mb-1.5">
                  1. Thể lệ Đấu Boom Sinh Tử (1 vs 3 Bot)
                </h4>
                <ul className="space-y-1 text-xs sm:text-sm text-slate-200 list-disc pl-5">
                  <li>
                    Mỗi trận có <strong>4 chiến binh</strong> (bạn và 3 Bot thông minh) thi đấu sinh tồn trong <strong>5 phút</strong> trên 1 trong 20 bản đồ ngẫu nhiên. Thưởng vàng theo thứ hạng: <strong>Hạng 1 +50 vàng</strong>, <strong>Hạng 2 +20 vàng</strong>, <strong>Hạng 3 +5 vàng</strong> (cả 4 bị loại cùng lượt sẽ chơi lại hòa).
                  </li>
                  <li>
                    Bom nổ sau <strong>2 giây</strong>, tia lửa kéo dài 0.3s, bị chặn bởi trụ đá cố định và phá hủy 1 viên gạch nổ để mở đường hoặc rơi vật phẩm.
                  </li>
                  <li>
                    Phút <strong>1, 3, 5</strong> trực thăng bay ngang thả 4 vật phẩm ngẫu nhiên. Sau phút thứ 5 sẽ kích hoạt <strong>Mưa Bom 8 vị trí</strong> (tia lửa dài 8 ô, mỗi 5 giây).
                  </li>
                  <li>
                    Cứ mỗi <strong>1 phút</strong> xuất hiện 1 loài thú khác nhau (Heo, Chó, Mèo, Hổ, Sư Tử) không trùng loài đang sống trên bản đồ, mang viền <strong>Neon ngẫu nhiên</strong> (vàng, trắng, xanh dương, xanh lá) và chỉ rượt đuổi canh đụng người (không đặt bom). Khi thú <strong>đụng vào bom</strong> sẽ dịch chuyển quả bom đó <strong>1–8 ô</strong> theo 4 hướng (hồi chiêu 15 giây/con). Bị thú đụng trúng sẽ mất 50% máu và <strong>chớp nháy miễn chạm thú trong 10 giây</strong>. Hạ gục thú sẽ ngẫu nhiên rơi <strong>Trứng Thú Cưỡi</strong> hoặc <strong>4 vật phẩm</strong> trên bản đồ (mỗi người tối đa giữ 1 Giáp hoặc 1 Thú Cưỡi; vật phẩm dư có thể nhặt bỏ).
                  </li>
                  <li>
                    <strong>Danh Hiệu &amp; Kho Đồ Tôi:</strong> Mua vĩnh viễn Danh Hiệu <strong>VIP (5.000)</strong>, <strong>PRO (7.000)</strong>, <strong>SUPER (10.000)</strong> hiển thị vòng sáng thiên thần neon trên đầu (tự chọn màu) cho cả Nam &amp; Nữ. Toàn bộ trang phục và danh hiệu đã mua nằm trong <strong>Kho Đồ Tôi</strong> ngay trước số vàng (riêng thẻ đổi tên/đổi giới tính dùng 1 lần là mất).
                  </li>
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-800/60 border border-white/10 p-3.5">
                  <h4 className="font-bold text-sky-300 mb-2">
                    2. Nút điều khiển trên PC
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm">
                    <li className="flex items-center justify-between gap-2">
                      <span>Di chuyển 4 hướng</span>
                      <kbd className="rounded bg-slate-950 border border-white/20 px-2 py-0.5 font-mono-num text-amber-300 text-xs">
                        W A S D / Mũi tên
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Đặt bom</span>
                      <kbd className="rounded bg-slate-950 border border-white/20 px-2 py-0.5 font-mono-num text-amber-300 text-xs">
                        Space (Phím cách)
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Dùng kỹ năng thú cưỡi</span>
                      <kbd className="rounded bg-slate-950 border border-white/20 px-2 py-0.5 font-mono-num text-amber-300 text-xs">
                        E hoặc Shift
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Ném bom (khi có Bao Tay)</span>
                      <kbd className="rounded bg-slate-950 border border-white/20 px-2 py-0.5 font-mono-num text-amber-300 text-xs">
                        F
                      </kbd>
                    </li>
                    <li className="flex items-center justify-between gap-2">
                      <span>Thoát trận giữa chừng</span>
                      <kbd className="rounded bg-slate-950 border border-white/20 px-2 py-0.5 font-mono-num text-amber-300 text-xs">
                        Alt + X
                      </kbd>
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl bg-slate-800/60 border border-white/10 p-3.5">
                  <h4 className="font-bold text-emerald-300 mb-2">
                    3. Điều khiển trên Android / iOS
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200 list-disc pl-4">
                    <li>
                      <strong>Góc trái dưới:</strong> Kéo vòng xoay điều khiển để di chuyển linh hoạt 4 hướng.
                    </li>
                    <li>
                      <strong>Góc phải dưới:</strong> Hiển thị đầy đủ bộ nút <strong>ĐẶT BOM</strong>, <strong>Ném</strong> (dùng Bao Tay) và <strong>Kỹ năng</strong> (dùng Thú Cưỡi).
                    </li>
                    <li>
                      <strong>Thoát trận (Android):</strong> Vuốt Back từ mép màn hình để thoát trận giữa chừng về Kho Đồ.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="rounded-xl bg-slate-800/60 border border-white/10 p-3.5">
                <h4 className="font-bold text-amber-300 mb-2">
                  4. Vật phẩm tăng sức mạnh
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg p-2 border border-white/5">
                    <Bomb className="w-4 h-4 text-sky-400 shrink-0" />
                    <span><strong>Bom:</strong> +1 bom đặt cùng lúc</span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg p-2 border border-white/5">
                    <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                    <span><strong>Tia Sét:</strong> +1 ô độ dài tia lửa</span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg p-2 border border-white/5">
                    <Footprints className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Giày:</strong> Tăng tốc độ chạy</span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg p-2 border border-white/5">
                    <Hand className="w-4 h-4 text-amber-400 shrink-0" />
                    <span><strong>Bao Tay:</strong> Ném bom qua gạch</span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg p-2 border border-white/5">
                    <Heart className="w-4 h-4 text-rose-400 shrink-0" />
                    <span><strong>Trái Tim:</strong> Hồi 50% máu</span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-950/50 rounded-lg p-2 border border-white/5">
                    <Shield className="w-4 h-4 text-sky-300 shrink-0" />
                    <span><strong>Áo Giáp / Trứng:</strong> Chắn 1 lần nổ</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 bg-slate-950/85 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
              <p className="designer-neon-credit text-sm sm:text-base font-extrabold tracking-wide text-center sm:text-left">
                Thiết Kế Trần Cường - Zalo 0907860662
              </p>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setIntroOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Đã Hiểu</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
