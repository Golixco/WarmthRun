import type Phaser from 'phaser';
import { PALETTE_CSS, WORLD_CAMERA_ZOOM } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';

export const PIXEL_FONTS = {
  TITLE: `${ASSET_KEYS.FONT_PIXEL}, ${ASSET_KEYS.FONT_MINI}, monospace`,
  MINI: `${ASSET_KEYS.FONT_MINI}, monospace`,
  UI: 'Arial, Helvetica, sans-serif',
} as const;

export const WORLD_UI_INV_SCALE = 1 / WORLD_CAMERA_ZOOM;

export type TextRole = 'title' | 'heading' | 'hudTitle' | 'hudValue' | 'hudBody' | 'button' | 'worldTag';

type Style = Phaser.Types.GameObjects.Text.TextStyle;

// Keep the title pixel-accurate. Body copy uses native glyphs at the final HUD size,
// so small strokes stay open without building oversized text textures.
const styles: Record<TextRole, Style> = {
  title: {
    fontFamily: PIXEL_FONTS.TITLE, fontSize: '48px', color: PALETTE_CSS.GOLD,
    stroke: '#090e1a', strokeThickness: 6,
    shadow: { offsetX: 1, offsetY: 2, color: '#060a14', fill: true },
  },
  heading: { fontSize: '24px', color: PALETTE_CSS.GOLD },
  hudTitle: { fontSize: '18px', color: PALETTE_CSS.GOLD },
  hudValue: { fontSize: '20px', color: PALETTE_CSS.CREAM },
  hudBody: { fontSize: '16px', fontStyle: 'normal', color: '#eef5ff' },
  button: { fontSize: '16px', color: '#fff' },
  worldTag: { fontSize: '16px', color: '#fff' },
};

export function pixelTextStyle(role: TextRole, overrides: Style = {}): Style {
  const style: Style = {
    fontFamily: PIXEL_FONTS.UI,
    fontStyle: role === 'title' || overrides.fontFamily ? 'normal' : 'bold',
    resolution: 1,
    ...styles[role],
    ...overrides,
  };
  const size = Number.parseFloat(String(style.fontSize));
  if (role === 'hudTitle' || role === 'hudValue') {
    style.fontSize = Math.max(14, Math.round(size * 0.88)) + 'px';
  }
  return style;
}

// Resize the font itself. Shrinking a rasterized label loses thin strokes in pixel-art mode.
export function fitLabel(label: Phaser.GameObjects.Text, maxWidth: number): void {
  if (label.width <= maxWidth) return;
  const size = Number.parseFloat(String(label.style.fontSize));
  label.setFontSize(Math.max(1, Math.floor(size * maxWidth / label.width)));
}
