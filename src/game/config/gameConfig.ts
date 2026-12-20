import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../../utils/constants';
import { BootScene } from '../scenes/BootScene';
import { PreloadScene } from '../scenes/PreloadScene';
import { MainMenuScene } from '../scenes/MainMenuScene';
import { IntroScene } from '../scenes/IntroScene';
import { HubScene } from '../scenes/HubScene';
import { GameplayScene } from '../scenes/GameplayScene';
import { HUDScene } from '../scenes/HUDScene';
import { PauseScene } from '../scenes/PauseScene';
import { ResultsScene } from '../scenes/ResultsScene';
import { LeaderboardScene } from '../scenes/LeaderboardScene';

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#090e1a',
  title: 'WARMTH RUN: THE LAST MILE',
  version: '1.0.0',
  pixelArt: true,
  scale: {
    // CSS sizes the display independently of the fixed 1280 x 720 game grid.
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.NO_CENTER,
    autoRound: true,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  render: {
    pixelArt: true,
    antialias: false,
    antialiasGL: false,
    roundPixels: true,
    maxLights: 32,
    powerPreference: 'default',
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [
    BootScene,
    PreloadScene,
    MainMenuScene,
    IntroScene,
    HubScene,
    GameplayScene,
    HUDScene,
    PauseScene,
    ResultsScene,
    LeaderboardScene,
  ],
};
