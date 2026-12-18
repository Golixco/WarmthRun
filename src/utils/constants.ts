export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const WORLD_CAMERA_ZOOM = 3;
export const TILE_SIZE = 16;
export const MAP_WIDTH_TILES = 112;
export const MAP_HEIGHT_TILES = 66;

export const SATCHEL_MAX_WEIGHT = 6;
export const SHIFT_DURATION_SEC = 240;

export const PLAYER_BASE_SPEED = 78;
export const PLAYER_SPRINT_SPEED = 116;
export const CHAI_BOOST_MULTIPLIER = 1.18;
export const INTERACT_RADIUS_PX = 32;
export const WARMTH_RIPPLE_RADIUS_PX = 215;

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MAIN_MENU: 'MainMenuScene',
  INTRO: 'IntroScene',
  HUB: 'HubScene',
  GAMEPLAY: 'GameplayScene',
  HUD: 'HUDScene',
  PAUSE: 'PauseScene',
  RESULTS: 'ResultsScene',
  LEADERBOARD: 'LeaderboardScene',
} as const;

export const REGISTRY_KEYS = {
  SAVE_DATA: 'saveData',
  LAST_LOADOUT: 'lastLoadout',
  LAST_RESULT: 'lastResult',
  AUDIO_SETTINGS: 'audioSettings',
} as const;

export const STORAGE_KEYS = {
  SAVE_V1: 'warmth_run_save_v1',
  LEADERBOARD_V1: 'warmth_run_leaderboard_v1',
} as const;

export const GAME_EVENTS = {
  STATE_SYNC: 'warmth:state-sync',
  WARMTH_RIPPLE: 'warmth:ripple',
  DISTRICT_CHANGED: 'warmth:district-changed',
  WEATHER_CHANGED: 'warmth:weather-changed',
  ACHIEVEMENT_UNLOCKED: 'warmth:achievement-unlocked',
  DIALOGUE_OPEN: 'warmth:dialogue-open',
  DIALOGUE_CLOSE: 'warmth:dialogue-close',
  INVENTORY_TOGGLE: 'warmth:inventory-toggle',
  OBJECTIVES_TOGGLE: 'warmth:objectives-toggle',
  PROMPT_UPDATE: 'warmth:prompt-update',
  TOAST: 'warmth:toast',
  SHIFT_ENDED: 'warmth:shift-ended',
  DEPOT_OPEN: 'warmth:depot-open',
} as const;

export const PALETTE = {
  NIGHT_DEEP: 0x090e1a,
  INDIGO_DARK: 0x131c33,
  INDIGO_MID: 0x1e2c50,
  SLATE_BLUE: 0x374863,
  FROST_BLUE: 0x8ec4db,
  TEAL_DEEP: 0x153445,
  TEAL_MIST: 0x36758f,
  SAFFRON: 0xe68a2e,
  AMBER: 0xffb74d,
  GOLD: 0xffd166,
  CREAM: 0xfff2bd,
  MINT: 0x66d9a3,
  CORAL: 0xff7b6b,
} as const;

export const PALETTE_CSS = {
  NIGHT_DEEP: '#090e1a',
  INDIGO_DARK: '#131c33',
  INDIGO_MID: '#1e2c50',
  FROST_BLUE: '#8ec4db',
  SAFFRON: '#e68a2e',
  AMBER: '#ffb74d',
  GOLD: '#ffd166',
  CREAM: '#fff2bd',
  MINT: '#66d9a3',
  CORAL: '#ff7b6b',
  MUTED: '#9eb3cc',
} as const;
