import Phaser from 'phaser';
import { NPCS } from '../data/npcs';

export const ASSET_KEYS = {
  TILESET_IMAGE: 'suryanagar-tileset-img',
  TILEMAP_SURYANAGAR: 'suryanagar-map',
  WINTER_STREETS: 'winter-streets',
  WINTER_SCENERY: 'winter-scenery',
  WINTER_FX: 'winter-fx',
  CANAL: 'canal',
  PLAYER_SHEET: 'player-aarav',
  NPCS_SHEET: 'npcs-sheet',
  WORLD_PROPS: 'world-props',
  EMOTES: 'emotes-sheet',
  UI_ICONS: 'ui-icons',
  UI_BORDER_ORNATE: 'ui-border-ornate',
  UI_BORDER_SLIM: 'ui-border-slim',
  UI_DIVIDER: 'ui-divider',
  LIGHT_MASK: 'light-mask',
  VIGNETTE: 'vignette-mask',
  PARTICLES: 'particles',
  FOG_PUFF: 'fog-puff',

  FONT_MINI: 'KenneyMini',
  FONT_PIXEL: 'KenneyPixel',
  FONT_SQUARE: 'KenneySquare',
  FONT_UI: 'Jersey15',
  FONT_DISPLAY: 'Jersey20',

  MUSIC_WIND_AMBIENT: 'oga_wind_ambient',
  MUSIC_TOWN_THEME: 'oga_town_theme',
  MUSIC_WIND: 'music_layer0_wind',
  MUSIC_PULSE: 'music_layer1_pulse',
  MUSIC_STRINGS: 'music_layer2_strings',
  MUSIC_MELODY: 'music_layer3_melody',

  SFX_STEP_0: 'sfx_step_0',
  SFX_STEP_1: 'sfx_step_1',
  SFX_STEP_2: 'sfx_step_2',
  SFX_STEP_3: 'sfx_step_3',
  SFX_UI_CLICK: 'sfx_ui_click',
  SFX_UI_HOVER: 'sfx_ui_hover',
  SFX_UI_SWITCH: 'sfx_ui_switch',
  SFX_PACK: 'sfx_pack',
  SFX_CLOTH: 'sfx_cloth',
  SFX_DIALOGUE: 'sfx_dialogue',
  SFX_RIPPLE: 'sfx_ripple',
  SFX_JINGLE_DELIVER: 'sfx_jingle_deliver',
  SFX_JINGLE_COMPLETE: 'sfx_jingle_complete',
  SFX_CHAI: 'sfx_chai',
  SFX_SHORTCUT: 'sfx_shortcut',
} as const;

export const ANIM_KEYS = {
  PLAYER_WALK_DOWN: 'aarav-walk-down',
  PLAYER_WALK_LEFT: 'aarav-walk-left',
  PLAYER_WALK_RIGHT: 'aarav-walk-right',
  PLAYER_WALK_UP: 'aarav-walk-up',
  PLAYER_IDLE_DOWN: 'aarav-idle-down',
  PLAYER_IDLE_LEFT: 'aarav-idle-left',
  PLAYER_IDLE_RIGHT: 'aarav-idle-right',
  PLAYER_IDLE_UP: 'aarav-idle-up',
  LANTERN_WARM: 'prop-lantern-warm',
  WINDOW_LIT: 'prop-window-lit',
  BONFIRE_BURN: 'prop-bonfire-burn',
  CHAI_STEAM: 'prop-chai-steam',
  BEACON_LIT: 'prop-beacon-lit',
} as const;

export function queueGameAssets(load: Phaser.Loader.LoaderPlugin): void {
  // CC0 Kenney Pixel Fonts & SIL OFL Pixel UI Fonts
  load.font(ASSET_KEYS.FONT_MINI, 'assets/fonts/kenpixel_mini.ttf', 'truetype');
  load.font(ASSET_KEYS.FONT_PIXEL, 'assets/fonts/kenpixel.ttf', 'truetype');
  load.font(ASSET_KEYS.FONT_SQUARE, 'assets/fonts/kenpixel_square.ttf', 'truetype');
  load.font(ASSET_KEYS.FONT_UI, 'assets/fonts/Jersey15-Regular.ttf', 'truetype');
  load.font(ASSET_KEYS.FONT_DISPLAY, 'assets/fonts/Jersey20-Regular.ttf', 'truetype');

  // Tileset & 9-Layer Tiled Map
  load.image(ASSET_KEYS.TILESET_IMAGE, 'assets/tilesets/suryanagar-tileset.png');
  load.tilemapTiledJSON(ASSET_KEYS.TILEMAP_SURYANAGAR, 'assets/maps/suryanagar.json');
  load.image(ASSET_KEYS.WINTER_STREETS, 'assets/tilesets/winter-streets.png');
  load.spritesheet(ASSET_KEYS.WINTER_SCENERY, 'assets/tilesets/winter-scenery.png', {
    frameWidth: 64, frameHeight: 64,
  });
  load.spritesheet(ASSET_KEYS.WINTER_FX, 'assets/tilesets/winter-fx.png', {
    frameWidth: 16, frameHeight: 16,
  });
  load.spritesheet(ASSET_KEYS.CANAL, 'assets/tilesets/canal.png', {
    frameWidth: 96, frameHeight: 64,
  });

  // Cohesive 16x20 Characters, 16x24 World Props & 16x16 Kenney Emotes
  load.spritesheet(ASSET_KEYS.PLAYER_SHEET, 'assets/sprites/player-aarav.png', {
    frameWidth: 16,
    frameHeight: 20,
  });
  load.spritesheet(ASSET_KEYS.NPCS_SHEET, 'assets/sprites/npcs-sheet.png', {
    frameWidth: 16,
    frameHeight: 20,
  });
  load.spritesheet(ASSET_KEYS.WORLD_PROPS, 'assets/sprites/world-props.png', {
    frameWidth: 16,
    frameHeight: 24,
  });
  load.spritesheet(ASSET_KEYS.EMOTES, 'assets/sprites/emotes.png', {
    frameWidth: 16,
    frameHeight: 16,
  });
  load.spritesheet(ASSET_KEYS.UI_ICONS, 'assets/sprites/ui-icons.png', {
    frameWidth: 32,
    frameHeight: 32,
  });

  // Kenney CC0 Fantasy UI Borders & Light/Fog Textures
  load.image(ASSET_KEYS.UI_BORDER_ORNATE, 'assets/ui/panel-border-025.png');
  load.image(ASSET_KEYS.UI_BORDER_SLIM, 'assets/ui/panel-border-015.png');
  load.image(ASSET_KEYS.UI_DIVIDER, 'assets/ui/divider-fade-000.png');
  load.image(ASSET_KEYS.LIGHT_MASK, 'assets/ui/light-mask.png');
  load.image(ASSET_KEYS.VIGNETTE, 'assets/ui/vignette.png');
  load.spritesheet(ASSET_KEYS.PARTICLES, 'assets/sprites/particles.png', {
    frameWidth: 16,
    frameHeight: 16,
  });
  load.image(ASSET_KEYS.FOG_PUFF, 'assets/sprites/fog-puff.png');

  // OpenGameArt CC0 Music & Winter Wind + Adaptive Harmonic Stems
  load.audio(ASSET_KEYS.MUSIC_WIND_AMBIENT, 'assets/audio/oga/wind1.wav');
  load.audio(ASSET_KEYS.MUSIC_TOWN_THEME, 'assets/audio/oga/TownTheme.mp3');
  load.audio(ASSET_KEYS.MUSIC_WIND, 'assets/audio/music_layer0_wind.wav');
  load.audio(ASSET_KEYS.MUSIC_PULSE, 'assets/audio/music_layer1_pulse.wav');
  load.audio(ASSET_KEYS.MUSIC_STRINGS, 'assets/audio/music_layer2_strings.wav');
  load.audio(ASSET_KEYS.MUSIC_MELODY, 'assets/audio/music_layer3_melody.wav');

  // Kenney CC0 Foley, UI & Jingle SFX + Ripple Chime
  load.audio(ASSET_KEYS.SFX_STEP_0, 'assets/audio/kenney/footstep00.ogg');
  load.audio(ASSET_KEYS.SFX_STEP_1, 'assets/audio/kenney/footstep01.ogg');
  load.audio(ASSET_KEYS.SFX_STEP_2, 'assets/audio/kenney/footstep02.ogg');
  load.audio(ASSET_KEYS.SFX_STEP_3, 'assets/audio/kenney/footstep03.ogg');
  load.audio(ASSET_KEYS.SFX_UI_CLICK, 'assets/audio/kenney/click1.ogg');
  load.audio(ASSET_KEYS.SFX_UI_HOVER, 'assets/audio/kenney/rollover2.ogg');
  load.audio(ASSET_KEYS.SFX_UI_SWITCH, 'assets/audio/kenney/switch10.ogg');
  load.audio(ASSET_KEYS.SFX_PACK, 'assets/audio/kenney/handleSmallLeather.ogg');
  load.audio(ASSET_KEYS.SFX_CLOTH, 'assets/audio/kenney/cloth1.ogg');
  load.audio(ASSET_KEYS.SFX_DIALOGUE, 'assets/audio/kenney/bookFlip1.ogg');
  load.audio(ASSET_KEYS.SFX_CHAI, 'assets/audio/kenney/metalPot1.ogg');
  load.audio(ASSET_KEYS.SFX_SHORTCUT, 'assets/audio/kenney/doorOpen_1.ogg');
  load.audio(ASSET_KEYS.SFX_JINGLE_DELIVER, 'assets/audio/kenney/jingles_STEEL02.ogg');
  load.audio(ASSET_KEYS.SFX_JINGLE_COMPLETE, 'assets/audio/kenney/jingles_PIZZA10.ogg');
  load.audio(ASSET_KEYS.SFX_RIPPLE, 'assets/audio/sfx_ripple.wav');
}

export function registerGlobalAnimations(anims: Phaser.Animations.AnimationManager): void {
  const ensureAnim = (config: Phaser.Types.Animations.Animation): void => {
    if (config.key && !anims.exists(config.key)) {
      anims.create(config);
    }
  };

  // Player 8-column spritesheet: 0-3 walk, 4-5 idle, 6 interact, 7 deliver
  const dirRows: Array<{ dir: 'down' | 'left' | 'right' | 'up'; row: number }> = [
    { dir: 'down', row: 0 },
    { dir: 'left', row: 1 },
    { dir: 'right', row: 2 },
    { dir: 'up', row: 3 },
  ];

  for (const { dir, row } of dirRows) {
    const start = row * 8;
    ensureAnim({
      key: `aarav-walk-${dir}`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.PLAYER_SHEET, { start, end: start + 3 }),
      frameRate: 8,
      repeat: -1,
    });
    ensureAnim({
      key: `aarav-idle-${dir}`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.PLAYER_SHEET, { start: start + 4, end: start + 5 }),
      frameRate: 2.2,
      repeat: -1,
    });
    ensureAnim({
      key: `aarav-interact-${dir}`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.PLAYER_SHEET, { frames: [start + 6, start + 4] }),
      frameRate: 4,
      repeat: 0,
    });
    ensureAnim({
      key: `aarav-deliver-${dir}`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.PLAYER_SHEET, { frames: [start + 7, start + 7, start + 4] }),
      frameRate: 4,
      repeat: 0,
    });
  }

  // NPCs 8-column spritesheet: 0-1 cold shiver, 2-3 idle shift, 4-5 interact talk, 6-7 warmed smiling
  for (const npc of Object.values(NPCS)) {
    const rowStart = npc.spriteRow * 8;
    ensureAnim({
      key: `npc-${npc.id}-cold`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.NPCS_SHEET, { start: rowStart, end: rowStart + 1 }),
      frameRate: 3,
      repeat: -1,
    });
    ensureAnim({
      key: `npc-${npc.id}-idle`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.NPCS_SHEET, { start: rowStart + 2, end: rowStart + 3 }),
      frameRate: 1.8,
      repeat: -1,
    });
    ensureAnim({
      key: `npc-${npc.id}-talk`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.NPCS_SHEET, { start: rowStart + 4, end: rowStart + 5 }),
      frameRate: 4,
      repeat: -1,
    });
    ensureAnim({
      key: `npc-${npc.id}-warm`,
      frames: anims.generateFrameNumbers(ASSET_KEYS.NPCS_SHEET, { start: rowStart + 6, end: rowStart + 7 }),
      frameRate: 2.5,
      repeat: -1,
    });
  }

  // World prop animations
  ensureAnim({
    key: ANIM_KEYS.LANTERN_WARM,
    frames: anims.generateFrameNumbers(ASSET_KEYS.WORLD_PROPS, { frames: [1, 2] }),
    frameRate: 4,
    repeat: -1,
  });
  ensureAnim({
    key: ANIM_KEYS.WINDOW_LIT,
    frames: anims.generateFrameNumbers(ASSET_KEYS.WORLD_PROPS, { frames: [4, 5] }),
    frameRate: 2.5,
    repeat: -1,
  });
  ensureAnim({
    key: ANIM_KEYS.BONFIRE_BURN,
    frames: anims.generateFrameNumbers(ASSET_KEYS.WORLD_PROPS, { frames: [9, 10, 11] }),
    frameRate: 7,
    repeat: -1,
  });
  ensureAnim({
    key: ANIM_KEYS.CHAI_STEAM,
    frames: anims.generateFrameNumbers(ASSET_KEYS.WORLD_PROPS, { frames: [14, 15] }),
    frameRate: 3,
    repeat: -1,
  });
  ensureAnim({
    key: ANIM_KEYS.BEACON_LIT,
    frames: anims.generateFrameNumbers(ASSET_KEYS.WORLD_PROPS, { frames: [19, 20] }),
    frameRate: 5,
    repeat: -1,
  });
}
