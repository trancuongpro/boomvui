import { EquippedSkins, PlayerProfile } from '../types/game';

const STORAGE_KEY = 'boom_vui_3d_profile_v1';

export const DEFAULT_EQUIPPED: EquippedSkins = {
  hat: null,
  glasses: null,
  hair: null,
  top: null,
  pants: null,
  shoes: null,
};

export const DEFAULT_PROFILE: PlayerProfile = {
  name: '',
  nameLocked: false,
  gender: 'male',
  genderLocked: false,
  gold: 1000,
  ownedSkinIds: [],
  equipped: { ...DEFAULT_EQUIPPED },
  customColors: {},
  ownedTitleIds: [],
  equippedTitleId: null,
  titleColor: null,
  matchesPlayed: 0,
  wins: 0,
  soundEnabled: true,
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROFILE,
        equipped: { ...DEFAULT_EQUIPPED },
        customColors: {},
        ownedTitleIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      equipped: {
        ...DEFAULT_EQUIPPED,
        ...(parsed.equipped || {}),
      },
      customColors: parsed.customColors || {},
      ownedSkinIds: Array.isArray(parsed.ownedSkinIds) ? parsed.ownedSkinIds : [],
      ownedTitleIds: Array.isArray(parsed.ownedTitleIds) ? parsed.ownedTitleIds : [],
      equippedTitleId: parsed.equippedTitleId ?? null,
      titleColor: parsed.titleColor ?? null,
    };
  } catch {
    return {
      ...DEFAULT_PROFILE,
      equipped: { ...DEFAULT_EQUIPPED },
      customColors: {},
      ownedTitleIds: [],
    };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}
