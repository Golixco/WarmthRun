import Phaser from 'phaser';
import { drawWinterSky } from '../effects/WinterSky';
import { dressMarketStreet } from '../effects/WinterCity';
import { PALETTE_CSS, SCENE_KEYS } from '../../utils/constants';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { getAppServices } from '../managers/ServiceLocator';
import { publishTelemetry } from '../../utils/telemetry';
import { createPixelPanel, PixelButton } from '../ui/PixelPanel';
import { pixelTextStyle } from '../ui/TextStyles';

interface IntroSlide {
  heading: string;
  districtTag: string;
  body: string;
  iconFrame: number;
}

const INTRO_SLIDES: IntroSlide[] = [
  {
    heading: 'THE COLDEST NIGHT IN SURYANAGAR',
    districtTag: 'ACT I · OLD BAZAAR',
    body: 'A fierce north-river cold snap swept over Suryanagar at dusk. Shop shutters rattled closed, canal mist rose waist-high, and the streetlamps dimmed to pale winter frost.',
    iconFrame: 6,
  },
  {
    heading: 'THREE NEIGHBOURHOODS WAITING',
    districtTag: 'ACT II · FOGLINE & LAST SHELTER',
    body: 'From elderly flower sellers in Old Bazaar to families stranded beside Fogline’s ghats and residents huddled at the Nayi Roshni Shelter—every mile matters before midnight.',
    iconFrame: 2,
  },
  {
    heading: 'THE WARMTH RIPPLE',
    districtTag: 'ACT III · YOUR LANTERN',
    body: 'With a hand lantern and a 6-unit supply satchel from Seva Kendra, each delivery rekindles dark windows, warms streetlamps, clears the mist, and brings Suryanagar back to life.',
    iconFrame: 8,
  },
];

export class IntroScene extends Phaser.Scene {
  private slideIndex = 0;
  private headingText!: Phaser.GameObjects.Text;
  private tagText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
  private iconSprite!: Phaser.GameObjects.Sprite;
  private nextBtn!: PixelButton;

  constructor() {
    super(SCENE_KEYS.INTRO);
  }

  public init(): void {
    this.slideIndex = 0;
  }

  public create(): void {
    SceneTransitionManager.fadeIn(this, 400);
    const { width, height } = this.scale;
    const { saveManager, audioManager } = getAppServices();
    saveManager.update({ introSeen: true });
    publishTelemetry({ scene: SCENE_KEYS.INTRO });

    drawWinterSky(this);
    dressMarketStreet(this, width, height);
    this.add.rectangle(width / 2, height / 2, width, height, 0x090e1a, 0.42);
    if (!saveManager.isReducedMotion()) {
      this.add.particles(0, -10, ASSET_KEYS.PARTICLES, {
        frame: 0,
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, width, 10) },
        speedX: { min: -25, max: -8 },
        speedY: { min: 20, max: 45 },
        lifespan: 13000,
        frequency: 140,
        alpha: { start: 0.45, end: 0 },
      });
    }

    createPixelPanel(this, width / 2, height / 2 - 12, 780, 390);

    this.iconSprite = this.add.sprite(width / 2, height / 2 - 90, ASSET_KEYS.WINTER_SCENERY, 6)
      .setOrigin(0.5, 1).setScale(2);

    this.tagText = this.add
      .text(
        width / 2,
        height / 2 - 80,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          letterSpacing: 3,
          color: PALETTE_CSS.FROST_BLUE,
        }),
      )
      .setOrigin(0.5);

    this.headingText = this.add
      .text(
        width / 2,
        height / 2 - 44,
        '',
        pixelTextStyle('heading', {
          fontSize: '26px',
          color: PALETTE_CSS.GOLD,
        }),
      )
      .setOrigin(0.5);

    this.bodyText = this.add
      .text(
        width / 2,
        height / 2 + 28,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '20px',
          color: '#f4efe6',
          align: 'center',
          wordWrap: { width: 650 },
          lineSpacing: 7,
        }),
      )
      .setOrigin(0.5);

    this.progressText = this.add
      .text(
        width / 2,
        height / 2 + 128,
        '',
        pixelTextStyle('hudBody', {
          fontSize: '15px',
          color: PALETTE_CSS.MUTED,
        }),
      )
      .setOrigin(0.5);

    this.nextBtn = new PixelButton({
      scene: this,
      x: width / 2 + 95,
      y: height / 2 + 225,
      width: 210,
      height: 44,
      label: 'Continue →',
      primary: true,
      audioManager,
      onClick: () => this.advanceSlide(),
    });

    new PixelButton({
      scene: this,
      x: width / 2 - 135,
      y: height / 2 + 225,
      width: 170,
      height: 44,
      label: 'Skip to Depot',
      audioManager,
      onClick: () => SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB),
    });

    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', () => this.advanceSlide());
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ENTER', () => this.advanceSlide());
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', () =>
      SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB),
    );

    this.renderSlide();
  }

  private advanceSlide(): void {
    if (this.slideIndex < INTRO_SLIDES.length - 1) {
      this.slideIndex += 1;
      this.renderSlide();
      return;
    }
    SceneTransitionManager.transitionTo(this, SCENE_KEYS.HUB);
  }

  private renderSlide(): void {
    const slide = INTRO_SLIDES[this.slideIndex];
    this.iconSprite.setFrame(slide.iconFrame);
    this.tagText.setText(slide.districtTag);
    this.headingText.setText(slide.heading);
    this.bodyText.setText(slide.body);
    this.progressText.setText(`Chapter ${this.slideIndex + 1} of ${INTRO_SLIDES.length}`);
    this.nextBtn.setLabel(
      this.slideIndex === INTRO_SLIDES.length - 1 ? 'Enter Seva Kendra →' : 'Continue →',
    );
  }
}
