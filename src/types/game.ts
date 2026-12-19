export type Gender = 'male' | 'female';

export type AccessoryCategory =
  | 'hat'
  | 'glasses'
  | 'hair'
  | 'top'
  | 'pants'
  | 'shoes';

export type SkinStyleTag =
  | 'Thể Thao'
  | 'Thời Trang'
  | 'Sang Trọng'
  | 'Anime'
  | 'Đường Phố';

export interface SkinItem {
  id: string;
  category: AccessoryCategory;
  gender: Gender;
  index: number; // 0..199
  name: string;
  price: number;
  styleTag: SkinStyleTag;
  silhouette: number; // 0..19 genuinely distinct silhouettes
  ornament: number; // 0..4 structural accent (wings, bow, badge, spikes, trim)
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  metallic: boolean;
  pattern: 'solid' | 'stripe' | 'trim' | 'gradient' | 'checkered';
}

export type TitleId = 'vip' | 'pro' | 'super';

export interface TitleItem {
  id: TitleId;
  label: string;
  price: number;
  defaultColor: string;
}

export type ShopCategory = AccessoryCategory | 'title';

export type EquippedSkins = Record<AccessoryCategory, string | null>;
export type CustomSkinColors = Partial<Record<AccessoryCategory, string>>;

export interface PlayerProfile {
  name: string;
  nameLocked: boolean;
  gender: Gender;
  genderLocked: boolean;
  gold: number;
  ownedSkinIds: string[];
  equipped: EquippedSkins;
  customColors: CustomSkinColors;
  ownedTitleIds: TitleId[];
  equippedTitleId: TitleId | null;
  titleColor: string | null;
  matchesPlayed: number;
  wins: number;
  soundEnabled: boolean;
}

export type MonsterSpeciesId =
  | 'pig'
  | 'dog'
  | 'cat'
  | 'tiger'
  | 'lion';

export interface MonsterSpeciesConfig {
  id: MonsterSpeciesId;
  name: string;
  skillName: string;
  skillDesc: string;
  cooldownSec: number;
  durationSec: number;
  color: string;
  accentColor: string;
  baseSpeed: number;
}

export type BombThemeId =
  | 'classic_gloss'
  | 'star_candy'
  | 'dragon_orb'
  | 'aqua_bubble'
  | 'magma_core';

export type MapId =
  | 'brick_village'
  | 'coral_harbor'
  | 'frost_valley'
  | 'dino_jungle'
  | 'sunset_fortress'
  | 'bamboo_garden'
  | 'desert_oasis'
  | 'sakura_courtyard'
  | 'sapphire_pier'
  | 'autumn_maple'
  | 'emerald_meadow'
  | 'glacier_citadel'
  | 'canyon_mesa'
  | 'moss_temple'
  | 'golden_wheatfield'
  | 'twilight_plaza'
  | 'lagoon_atoll'
  | 'volcanic_rim'
  | 'alpine_summit'
  | 'starlight_arena';

export interface MapConfig {
  id: MapId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  floorLight: string;
  floorDark: string;
  wallColor: string;
  crateColor: string;
  crateAccent: string;
  ambientTint: string;
  bgmIndex: number;
  monsterPool: MonsterSpeciesId[];
  perimeterTheme: 'village' | 'ocean' | 'snow' | 'jungle' | 'lava';
}

export type PowerUpType =
  | 'extra_bomb'
  | 'flame_up'
  | 'speed_shoe'
  | 'throw_glove'
  | 'armor_shield'
  | 'medkit';

export interface CombatantHudState {
  id: string;
  name: string;
  gender: Gender;
  isPlayer: boolean;
  alive: boolean;
  hp: number;
  hasArmor: boolean;
  hasGlove: boolean;
  bombMax: number;
  bombRange: number;
  speedTier: number;
  kills: number;
  mountId: MonsterSpeciesId | null;
  mountSkillCooldown: number;
  mountSkillActiveTime: number;
  eliminatedOrder: number;
}

export interface MatchSummary {
  mapName: string;
  durationSec: number;
  bombRainTriggered: boolean;
  isDraw?: boolean;
  results: Array<{
    id: string;
    name: string;
    gender: Gender;
    isPlayer: boolean;
    placement: number;
    isTied?: boolean;
    kills: number;
    goldReward: number;
    alive: boolean;
  }>;
  playerGoldBefore: number;
  playerGoldAfter: number;
}
