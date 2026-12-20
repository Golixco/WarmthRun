import Phaser from 'phaser';
import { ASSET_KEYS } from '../managers/AssetManifest';
import type { AudioManager } from '../managers/AudioManager';
import { fitLabel, pixelTextStyle } from './TextStyles';

function drawNineSliceToCtx(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource,
  sw: number,
  sh: number,
  cut: number,
  dw: number,
  dh: number,
): void {
  const c = Math.min(cut, Math.floor(sw / 2), Math.floor(sh / 2), Math.floor(dw / 2), Math.floor(dh / 2));
  const scw = Math.max(1, sw - c * 2);
  const sch = Math.max(1, sh - c * 2);
  const dcw = Math.max(1, dw - c * 2);
  const dch = Math.max(1, dh - c * 2);

  ctx.drawImage(src, 0, 0, c, c, 0, 0, c, c);
  ctx.drawImage(src, sw - c, 0, c, c, dw - c, 0, c, c);
  ctx.drawImage(src, 0, sh - c, c, c, 0, dh - c, c, c);
  ctx.drawImage(src, sw - c, sh - c, c, c, dw - c, dh - c, c, c);

  ctx.drawImage(src, c, 0, scw, c, c, 0, dcw, c);
  ctx.drawImage(src, c, sh - c, scw, c, c, dh - c, dcw, c);
  ctx.drawImage(src, 0, c, c, sch, 0, c, c, dch);
  ctx.drawImage(src, sw - c, c, c, sch, dw - c, c, c, dch);
  if (dcw > 0 && dch > 0) {
    ctx.drawImage(src, c, c, scw, sch, c, c, dcw, dch);
  }
}

function getTintedBorderCanvas(
  scene: Phaser.Scene,
  borderKey: string,
  width: number,
  height: number,
  cut: number,
  tintHex: number,
  drawFillAndShadow: boolean,
): string {
  const texKey = `__panel_${borderKey}_${width}x${height}_${tintHex.toString(16)}_${drawFillAndShadow ? 'p' : 'b'}`;
  if (scene.textures.exists(texKey)) {
    return texKey;
  }

  const padW = width + 4;
  const padH = height + 4;
  const canvasTex = scene.textures.createCanvas(texKey, padW, padH);
  if (!canvasTex) return borderKey;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;

  if (drawFillAndShadow) {
    ctx.fillStyle = 'rgba(3, 6, 15, 0.56)';
    ctx.fillRect(2, 3, width, height);
    const wash = ctx.createLinearGradient(0, 0, 0, height);
    wash.addColorStop(0, 'rgba(27, 39, 69, 0.97)');
    wash.addColorStop(0.6, 'rgba(13, 22, 44, 0.96)');
    wash.addColorStop(1, 'rgba(9, 16, 34, 0.96)');
    ctx.fillStyle = wash;
    ctx.fillRect(3, 3, width - 6, height - 6);
    ctx.strokeStyle = 'rgba(38, 58, 102, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(3.5, 3.5, width - 7, height - 7);
  }

  if (scene.textures.exists(borderKey)) {
    const srcImg = scene.textures.get(borderKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const sw = (srcImg as HTMLImageElement).naturalWidth || srcImg.width;
    const sh = (srcImg as HTMLImageElement).naturalHeight || srcImg.height;
    if (sw > 0 && sh > 0) {
      const tmp = document.createElement('canvas');
      tmp.width = width;
      tmp.height = height;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = false;
        drawNineSliceToCtx(tctx, srcImg, sw, sh, cut, width, height);
        tctx.globalCompositeOperation = 'source-in';
        tctx.fillStyle = `#${tintHex.toString(16).padStart(6, '0')}`;
        tctx.fillRect(0, 0, width, height);
        ctx.drawImage(tmp, 0, 0);
      }
    }
  }

  canvasTex.refresh();
  return texKey;
}

export function createPixelPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  ornate = true,
  tintHex = 0xe6b45c,
): Phaser.GameObjects.Image {
  const borderKey = ornate ? ASSET_KEYS.UI_BORDER_ORNATE : ASSET_KEYS.UI_BORDER_SLIM;
  // Keep the ornamental stepped corners intact. Stretch only the plain centre strip.
  const cachedKey = getTintedBorderCanvas(scene, borderKey, width, height, ornate ? 21 : 16, tintHex, true);
  const img = scene.add
    .image(Math.round(x), Math.round(y), cachedKey)
    .setDisplayOrigin(Math.round(width / 2), Math.round(height / 2));
  return img;
}

export interface PixelButtonOptions {
  scene: Phaser.Scene;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  onClick: () => void;
  audioManager?: AudioManager;
  primary?: boolean;
  fontSize?: string;
}

export class PixelButton extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly labelSize: number;
  private readonly textObj: Phaser.GameObjects.Text;
  private enabled = true;

  constructor(opts: PixelButtonOptions) {
    super(opts.scene, Math.round(opts.x), Math.round(opts.y));
    const fillBase = opts.primary ? 0xa85012 : 0x13203d;
    const fillHover = opts.primary ? 0xd97822 : 0x1e3361;
    const lipColor = opts.primary ? 0xffb74d : 0x3b5c96;
    const strokeTint = opts.primary ? 0xffd166 : 0x8ec4db;

    const shadow = opts.scene.add.rectangle(1, 2, opts.width, opts.height, 0x03060f, 0.55);
    this.bg = opts.scene.add.rectangle(0, 0, opts.width - 4, opts.height - 4, fillBase, 0.97);
    const highlightLip = opts.scene.add.rectangle(
      0,
      -Math.floor(opts.height / 2) + 3,
      opts.width - 8,
      2,
      lipColor,
      0.5,
    );
    const cachedBorder = getTintedBorderCanvas(
      opts.scene,
      ASSET_KEYS.UI_BORDER_SLIM,
      opts.width,
      opts.height,
      14,
      strokeTint,
      false,
    );
    const borderImg = opts.scene.add
      .image(0, 0, cachedBorder)
      .setDisplayOrigin(Math.round(opts.width / 2), Math.round(opts.height / 2));

    const parsedSize = opts.fontSize ? Number.parseFloat(opts.fontSize) : 16;
    const minSize = matchMedia('(pointer: coarse)').matches ? 21 : 14;
    this.labelSize = Math.max(minSize, Math.round(parsedSize));

    this.textObj = opts.scene.add
      .text(
        0,
        0,
        opts.label,
        pixelTextStyle('button', {
          fontSize: this.labelSize + 'px',
          color: opts.primary ? '#fff7e0' : '#eef4ff',
        }),
      )
      .setOrigin(0.5);

    this.add([shadow, this.bg, highlightLip, borderImg, this.textObj]);
    this.setSize(opts.width, opts.height);
    fitLabel(this.textObj, opts.width - 10);
    this.setInteractive({ useHandCursor: true });

    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
      if (!this.enabled) return;
      this.bg.setFillStyle(fillHover, 1);
      opts.audioManager?.playSfx(ASSET_KEYS.SFX_UI_HOVER, 0.35);
    });

    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      this.bg.setFillStyle(fillBase, 0.97);
    });

    this.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (!this.enabled) return;
      opts.audioManager?.playSfx(ASSET_KEYS.SFX_UI_CLICK, 0.75);
      opts.onClick();
    });

    opts.scene.add.existing(this);
  }

  public setButtonEnabled(value: boolean): void {
    this.enabled = value;
    this.setAlpha(value ? 1 : 0.45);
    if (value) {
      this.setInteractive({ useHandCursor: true });
    } else {
      this.disableInteractive();
    }
  }

  public setLabel(text: string): void {
    if (text === this.textObj.text) return;
    if (this.textObj.style.fontSize !== this.labelSize + 'px') this.textObj.setFontSize(this.labelSize);
    this.textObj.setText(text);
    fitLabel(this.textObj, this.width - 10);
  }
}
