import type Phaser from 'phaser';
import { PALETTE_CSS, WORLD_CAMERA_ZOOM } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';

export const PIXEL_FONTS = {
  TITLE: `${ASSET_KEYS.FONT_PIXEL}, ${ASSET_KEYS.FONT_MINI}, monospace`,
  MINI: `${ASSET_KEYS.FONT_MINI}, ${ASSET_KEYS.FONT_UI}, monospace`,
  DISPLAY: `${ASSET_KEYS.FONT_DISPLAY}, ${ASSET_KEYS.FONT_MINI}, monospace`,
  UI: `${ASSET_KEYS.FONT_UI}, ${ASSET_KEYS.FONT_MINI}, monospace`,
} as const;

export const WORLD_UI_INV_SCALE = 1 / WORLD_CAMERA_ZOOM;

export type TextRole = 'title' | 'heading' | 'hudTitle' | 'hudValue' | 'hudBody' | 'button' | 'worldTag';

export function pixelTextStyle(
  role: TextRole,
  overrides: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle {
  const baseShadow: Phaser.Types.GameObjects.Text.TextShadow = {
    offsetX: 1,
    offsetY: 1,
    color: '#060a14',
    blur: 0,
    fill: true,
    stroke: false,
  };

  let base: Phaser.Types.GameObjects.Text.TextStyle;
  switch (role) {
    case 'title':
      base = {
        fontFamily: PIXEL_FONTS.TITLE,
        fontSize: '48px',
        color: PALETTE_CSS.GOLD,
        stroke: '#090e1a',
        strokeThickness: 6,
        shadow: baseShadow,
        resolution: 1,
      };
      break;
    case 'heading':
      base = {
        fontFamily: PIXEL_FONTS.MINI,
        fontSize: '24px',
        color: PALETTE_CSS.GOLD,
        stroke: '#090e1a',
        strokeThickness: 3,
        shadow: baseShadow,
        resolution: 1,
      };
      break;
    case 'hudTitle':
      base = {
        fontFamily: PIXEL_FONTS.DISPLAY,
        fontSize: '18px',
        color: PALETTE_CSS.GOLD,
        shadow: baseShadow,
        resolution: 1,
      };
      break;
    case 'hudValue':
      base = {
        fontFamily: PIXEL_FONTS.DISPLAY,
        fontSize: '20px',
        color: PALETTE_CSS.CREAM,
        shadow: baseShadow,
        resolution: 1,
      };
      break;
    case 'button':
      base = {
        fontFamily: PIXEL_FONTS.UI,
        fontSize: '16px',
        color: '#f4efe6',
        shadow: baseShadow,
        resolution: 1,
      };
      break;
    case 'worldTag':
      base = {
        fontFamily: PIXEL_FONTS.UI,
        fontSize: '16px',
        color: '#f4efe6',
        shadow: baseShadow,
        resolution: 1,
      };
      break;
    case 'hudBody':
    default:
      base = {
        fontFamily: PIXEL_FONTS.UI,
        fontSize: '15px',
        color: '#e8effa',
        shadow: baseShadow,
        resolution: 1,
      };
      break;
  }

  return { ...base, ...overrides };
}

