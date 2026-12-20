import Phaser from 'phaser';
import { DISTRICTS, getDistrictAtWorldX } from '../data/districts';
import { getCampaignMissionById } from '../data/missions';
import { NPCS } from '../data/npcs';
import { createDefaultStarterLoadout, SUPPLIES } from '../data/supplies';
import { ACHIEVEMENTS } from '../data/achievements';
import type {
  AchievementId,
  CampaignMissionDefinition,
  DistrictId,
  Direction,
  GameplayInitData,
  MissionObjectiveDefinition,
  SatchelLoadout,
  ShiftOutcome,
  SupplyType,
  WeatherCondition,
} from '../types';
import {
  GAME_EVENTS,
  REGISTRY_KEYS,
  SCENE_KEYS,
  TILE_SIZE,
  WORLD_CAMERA_ZOOM,
} from '../../utils/constants';
import { distanceBetween } from '../../utils/math';
import { publishTelemetry } from '../../utils/telemetry';
import { AchievementManager } from '../managers/AchievementManager';
import { ASSET_KEYS } from '../managers/AssetManifest';
import { InventoryManager } from '../managers/InventoryManager';
import { MissionManager } from '../managers/MissionManager';
import { SceneTransitionManager } from '../managers/SceneTransitionManager';
import { ScoreManager } from '../managers/ScoreManager';
import { getAppServices } from '../managers/ServiceLocator';
import { Player } from '../entities/Player';
import type { NpcEntity } from '../entities/NpcEntity';
import type { BeaconProp, PickupProp } from '../entities/WorldProp';
import { RippleEffects } from '../effects/RippleEffects';
import { setupWorldCollisions } from '../physics/CollisionSetup';
import { InteractionSystem } from '../systems/InteractionSystem';
import { RouteGuide } from '../systems/RouteGuide';
import { WarmthRippleSystem } from '../systems/WarmthRippleSystem';
import { WeatherLightingSystem } from '../systems/WeatherLightingSystem';
import { WorldMapBuilder, type BuiltWorld } from '../systems/WorldMapBuilder';
import type { DialoguePayload } from '../ui/DialogueBox';

export interface HudSnapshot {
  relay: ReturnType<MissionManager['getRelay']>;
  missionId: string;
  missionNumber: number;
  missionTitle: string;
  warmthPercent: number;
  districtWarmth: Record<DistrictId, number>;
  currentDistrict: DistrictId;
  weather: WeatherCondition;
  weatherLabel: string;
  score: number;
  streak: number;
  deliveriesCompleted: number;
  totalDeliveries: number;
  requiredCompleted: number;
  totalRequired: number;
  optionalCompleted: number;
  totalOptional: number;
  remainingSec: number;
  stamina: number;
  chaiBoostSec: number;
  satchel: SatchelLoadout;
  satchelWeight: number;
  satchelMaxWeight: number;
  objectives: Array<{
    def: MissionObjectiveDefinition;
    completed: boolean;
  }>;
  trackedObjective: MissionObjectiveDefinition | null;
  facing: Direction;
  routeTiles: readonly number[];
  playerX: number;
  playerY: number;
  targetX: number | null;
  targetY: number | null;
  targetName: string;
  routeDistance?: number;
  promptLabel: string;
}

export class GameplayScene extends Phaser.Scene {
  private mission!: CampaignMissionDefinition;
  private world!: BuiltWorld;
  private player!: Player;
  private inventory!: InventoryManager;
  private missionManager!: MissionManager;
  private scoreManager!: ScoreManager;
  private lightingSystem!: WeatherLightingSystem;
  private rippleSystem!: WarmthRippleSystem;
  private interactionSystem!: InteractionSystem;
  private routeGuide!: RouteGuide;
  private rippleEffects!: RippleEffects;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };
  private virtualInput = { moveX: 0, moveY: 0, sprint: false };

  private remainingSec = 180;
  private elapsedSec = 0;
  private currentDistrictId: DistrictId = 'old_bazaar';
  private uiModalOpen = false;
  private shiftEnded = false;
  private lastPromptLabel = '';
  private chaiCooldownMs = 0;
  private hudSyncAccumulatorMs = 0;
  private fullSatchelHintCooldownMs = 0;

  private collectedPickupIds: string[] = [];
  private litBeaconIds: string[] = [];
  private runUnlockedAchievements: AchievementId[] = [];
  private preCompletedObjectiveIds: string[] = [];
  private initialDistancePx = 0;
  private resumePosition: { x: number; y: number } | null = null;
  private activeRunId: string | null = null;
  private sessionRequest: Promise<string | null> | null = null;
  private runSubmitted = false;

  constructor() {
    super(SCENE_KEYS.GAMEPLAY);
  }

  public init(data?: GameplayInitData): void {
    const { saveManager } = getAppServices();
    const save = saveManager.getData();
    const checkpoint = data?.resumeCampaign ? save.activeCampaign : null;
    this.resumePosition = checkpoint?.playerX !== undefined && checkpoint.playerY !== undefined
      ? { x: checkpoint.playerX, y: checkpoint.playerY } : null;

    if (checkpoint) {
      this.mission = getCampaignMissionById(checkpoint.missionId);
      this.inventory = new InventoryManager(checkpoint.loadout);
      this.preCompletedObjectiveIds = [...checkpoint.completedObjectiveIds];
      this.collectedPickupIds = [...checkpoint.collectedPickupIds];
      this.litBeaconIds = [...checkpoint.litBeaconIds];
      this.missionManager = new MissionManager(this.mission, this.preCompletedObjectiveIds, checkpoint);
      this.scoreManager = new ScoreManager({
        score: checkpoint.score,
        optionalBonusScore: checkpoint.optionalBonusScore,
        streak: checkpoint.streak,
        bestStreak: checkpoint.bestStreak,
      });
      this.remainingSec = checkpoint.remainingSec;
      this.elapsedSec = checkpoint.elapsedSec;
      this.initialDistancePx = checkpoint.distanceWalkedPx;
      this.activeRunId = checkpoint.activeRunId ?? null;
    } else {
      this.mission = getCampaignMissionById(
        data?.missionId ?? save.unlockedMissionIds[save.unlockedMissionIds.length - 1] ?? 'mission_1_first_light',
      );
      const fallback =
        data?.loadout ??
        (this.registry.get(REGISTRY_KEYS.LAST_LOADOUT) as SatchelLoadout | undefined) ??
        this.mission.recommendedLoadout ??
        createDefaultStarterLoadout();
      this.inventory = new InventoryManager(fallback);
      this.preCompletedObjectiveIds = [];
      this.collectedPickupIds = [];
      this.litBeaconIds = [];
      this.missionManager = new MissionManager(this.mission);
      this.scoreManager = new ScoreManager();
      this.remainingSec = this.mission.timeLimitSec;
      this.elapsedSec = 0;
      this.initialDistancePx = 0;
      this.activeRunId = null;
    }
    this.runSubmitted = false;

    this.currentDistrictId = 'old_bazaar';
    const relay = this.missionManager.getRelay(this.elapsedSec);
    if (relay.target === this.mission.relay.finish) this.missionManager.trackObjective(relay.target);
    this.uiModalOpen = false;
    this.shiftEnded = false;
    this.lastPromptLabel = '';
    this.chaiCooldownMs = 0;
    this.hudSyncAccumulatorMs = 0;
    this.fullSatchelHintCooldownMs = 0;
    this.virtualInput = { moveX: 0, moveY: 0, sprint: false };
    this.runUnlockedAchievements = [];
  }

  public create(): void {
    SceneTransitionManager.fadeIn(this, 420);
    const { audioManager, saveManager } = getAppServices();
    audioManager.startAdaptiveMusic();
    audioManager.setWarmthMix(0);

    // 1. Build 9-Layer Suryanagar Tiled Map
    this.world = WorldMapBuilder.build(this);

    // Activate only barriers belonging to this mission
    for (const obs of this.world.obstacles) {
      obs.setMissionActive(this.mission.blockedObstacleIds.includes(obs.obstacleId));
    }
    for (const p of this.world.pickups) {
      if (this.collectedPickupIds.includes(p.pickupId)) {
        p.setCollectedState();
      }
    }

    // 2. Weather & Lighting Atmosphere
    this.lightingSystem = new WeatherLightingSystem(
      this,
      this.world.fogBanks,
      this.mission.weather,
    );

    // 3. Player Volunteer Aarav
    const spawnX = this.mission.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    const spawnY = this.mission.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
    const resume = this.resumePosition;
    const valid = resume && this.world.collisionLayer.getTileAtWorldXY(resume.x, resume.y + 5, true)?.index === -1;
    this.player = new Player(this, valid ? resume.x : spawnX, valid ? resume.y : spawnY, audioManager);
    this.player.setDistanceWalkedPx(this.initialDistancePx);
    const { relayDeadline } = this.missionManager.relayCheckpoint();
    if (relayDeadline !== undefined) {
      const boostLeft = relayDeadline - this.mission.relay.seconds + 6 - this.elapsedSec;
      if (boostLeft > 0) this.player.applyChaiBoost(Math.min(6, boostLeft) * 1000);
    }
    this.lightingSystem.attachPlayerLantern(this.player);

    // 4. Dedicated Collision Layer + NPCs + Mission Obstacles
    setupWorldCollisions(
      this,
      this.player,
      this.world.collisionLayer,
      this.world.npcs,
      this.world.obstacles,
      this.world.map.widthInPixels,
      this.world.map.heightInPixels,
    );

    // 5. Warmth Ripple & Interaction Systems
    this.rippleEffects = new RippleEffects(this);
    this.rippleSystem = new WarmthRippleSystem({
      scene: this,
      world: this.world,
      lighting: this.lightingSystem,
      effects: this.rippleEffects,
      missionManager: this.missionManager,
      audioManager,
    });
    this.rippleSystem.hydrateCampaignWorldState(
      this.mission.carryoverWarmedDistricts,
      this.preCompletedObjectiveIds,
      this.litBeaconIds,
    );
    this.interactionSystem = new InteractionSystem(this.world);
    this.routeGuide = new RouteGuide(this, this.world);

    // 6. Camera Setup (Integer 3x zoom + pixel rounding for crisp 16x16 pixel art!)
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.world.map.widthInPixels, this.world.map.heightInPixels);
    cam.setZoom(WORLD_CAMERA_ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.14, 0.14);

    // 7. Input Bindings
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D,SHIFT') as {
      W: Phaser.Input.Keyboard.Key;
      A: Phaser.Input.Keyboard.Key;
      S: Phaser.Input.Keyboard.Key;
      D: Phaser.Input.Keyboard.Key;
      SHIFT: Phaser.Input.Keyboard.Key;
    };

    const onInteract = (event: KeyboardEvent) => {
      if (event.repeat || this.shiftEnded) return;
      this.triggerInteract();
    };
    const onCycleTrack = (event: KeyboardEvent) => {
      if (event.repeat || this.uiModalOpen || this.shiftEnded) return;
      event.preventDefault();
      this.cycleTrackedMission();
    };
    const onToggleInventory = (event: KeyboardEvent) => {
      if (event.repeat || this.shiftEnded) return;
      this.toggleInventoryDrawer();
    };
    const onToggleObjectives = (event: KeyboardEvent) => {
      if (event.repeat || this.shiftEnded) return;
      this.toggleObjectivesDrawer();
    };
    const onPause = (event: KeyboardEvent) => {
      if (event.repeat || this.shiftEnded) return;
      if (this.uiModalOpen) {
        this.events.emit(GAME_EVENTS.DIALOGUE_CLOSE);
        return;
      }
      this.openPauseMenu();
    };

    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', onInteract);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', onInteract);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'Q', onCycleTrack);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'TAB', onCycleTrack);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'I', onToggleInventory);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'O', onToggleObjectives);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', onPause);
    kb.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'P', onPause);

    // 8. Launch Parallel HUD Scene
    if (!this.scene.isActive(SCENE_KEYS.HUD)) {
      this.scene.launch(SCENE_KEYS.HUD);
    }

    // Save initial checkpoint on entry & asynchronously register AWS run session if configured
    saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    if (!this.activeRunId) {
      const request = getAppServices().leaderboardService
        .startRunSession(this.mission.id, saveManager.getData().volunteerName)
        .catch(() => null); // A network outage never blocks local play.
      this.sessionRequest = request;
      void request.then((runId) => {
        // A paused run can receive its ID, but an earlier run cannot overwrite a restart.
        if (runId && this.sessionRequest === request && !this.shiftEnded) {
          this.activeRunId = runId;
          saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
        }
      });
    }

    const checkpointOnExit = () => {
      if (!this.shiftEnded) saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    };
    window.addEventListener('pagehide', checkpointOnExit);

    // 9. Clean up on Shutdown
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('pagehide', checkpointOnExit);
      this.sessionRequest = null;
      this.world.waterAnimTimer?.remove(false);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', onInteract);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', onInteract);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'Q', onCycleTrack);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'TAB', onCycleTrack);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'I', onToggleInventory);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'O', onToggleObjectives);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', onPause);
      kb.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'P', onPause);
      if (this.scene.isActive(SCENE_KEYS.HUD) || this.scene.isPaused(SCENE_KEYS.HUD)) {
        this.scene.stop(SCENE_KEYS.HUD);
      }
    });

    this.currentDistrictId = getDistrictAtWorldX(this.player.x).id;
    this.lightingSystem.setDistrictCondition(this.currentDistrictId);
    this.events.emit(GAME_EVENTS.DISTRICT_CHANGED, DISTRICTS[this.currentDistrictId]);
    this.events.emit(
      GAME_EVENTS.TOAST,
      `Mission ${this.mission.number}: ${this.mission.title} — ${this.mission.weatherAdvisory}`,
    );
    this.emitHudState();
    // A reload during the end-of-mission celebration must still finish the run.
    if (this.missionManager.isRequiredComplete()) this.checkMissionCompletion();
  }

  public update(_time: number, delta: number): void {
    if (this.shiftEnded) {
      this.player.updateMovement(delta, 0, 0, false, true);
      return;
    }

    if (this.chaiCooldownMs > 0) {
      this.chaiCooldownMs = Math.max(0, this.chaiCooldownMs - delta);
    }
    if (this.fullSatchelHintCooldownMs > 0) {
      this.fullSatchelHintCooldownMs = Math.max(0, this.fullSatchelHintCooldownMs - delta);
    }

    if (!this.uiModalOpen) {
      const dtSec = delta / 1000;
      this.elapsedSec += dtSec;
      this.remainingSec = Math.max(0, this.remainingSec - dtSec);
      if (this.remainingSec <= 0) {
        this.endShift('dawn_reached');
        return;
      }
    }

    const cursors = this.cursors as Phaser.Types.Input.Keyboard.CursorKeys;
    const keyX = (cursors.right.isDown || this.wasd.D.isDown ? 1 : 0) -
      (cursors.left.isDown || this.wasd.A.isDown ? 1 : 0);
    const keyY = (cursors.down.isDown || this.wasd.S.isDown ? 1 : 0) -
      (cursors.up.isDown || this.wasd.W.isDown ? 1 : 0);

    const moveX = keyX !== 0 ? keyX : this.virtualInput.moveX;
    const moveY = keyY !== 0 ? keyY : this.virtualInput.moveY;
    const sprint =
      cursors.shift.isDown || this.wasd.SHIFT.isDown || this.virtualInput.sprint;

    const envMod = this.lightingSystem.getEnvironmentPaceModifier(this.player, moveX);
    this.player.updateMovement(
      delta,
      moveX,
      moveY,
      sprint,
      this.uiModalOpen,
      envMod.speedMultiplier,
      envMod.staminaDrainMultiplier,
    );
    this.lightingSystem.update(this.player, delta);
    this.world.canopies.update(this.player.x, this.player.y);

    // Responsive proximity pickup (walk right up to a supply crate to scoop automatically!)
    if (!this.uiModalOpen) {
      for (const pickup of this.world.pickups) {
        if (pickup.isCollected()) continue;
        if (distanceBetween(this.player.x, this.player.y, pickup.x, pickup.y) <= 18) {
          this.collectPickup(pickup);
        }
      }
    }

    const dist = getDistrictAtWorldX(this.player.x);
    if (dist.id !== this.currentDistrictId) {
      this.currentDistrictId = dist.id;
      this.lightingSystem.setDistrictCondition(dist.id);
      this.events.emit(GAME_EVENTS.DISTRICT_CHANGED, dist);
      this.events.emit(GAME_EVENTS.WEATHER_CHANGED, this.lightingSystem.getCondition());
    }

    const target = this.interactionSystem.evaluateNearest(this.player);
    const nextPrompt = !this.uiModalOpen && target ? target.label : '';
    if (nextPrompt !== this.lastPromptLabel) {
      this.lastPromptLabel = nextPrompt;
      this.events.emit(GAME_EVENTS.PROMPT_UPDATE, nextPrompt);
    }

    this.hudSyncAccumulatorMs += delta;
    if (this.hudSyncAccumulatorMs >= 100) {
      this.hudSyncAccumulatorMs = 0;
      this.emitHudState();
    }
  }

  public setVirtualInput(moveX: number, moveY: number, sprint: boolean): void {
    this.virtualInput.moveX = moveX;
    this.virtualInput.moveY = moveY;
    this.virtualInput.sprint = sprint;
  }

  public setModalOpen(isOpen: boolean): void {
    this.uiModalOpen = isOpen;
  }

  public getInventoryManager(): InventoryManager {
    return this.inventory;
  }

  public toggleInventoryDrawer(): void {
    this.events.emit(GAME_EVENTS.INVENTORY_TOGGLE);
  }

  public toggleObjectivesDrawer(): void {
    this.events.emit(GAME_EVENTS.OBJECTIVES_TOGGLE);
  }

  public setTrackedObjectiveId(objectiveId: string): void {
    if (!this.shiftEnded && this.missionManager.trackObjective(objectiveId)) {
      getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_UI_SWITCH, 0.55);
      this.emitHudState();
    }
  }

  public drinkChaiFromSatchel(): boolean {
    if (!this.inventory.removeItem('chai', 1)) return false;
    this.player.applyChaiBoost(22000);
    getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_CHAI, 0.85);
    this.rippleEffects.playCollectBurst(this.player.x, this.player.y, 'CHAI BOOST +22s');
    this.events.emit(GAME_EVENTS.TOAST, 'Sipped hot Ginger Chai! Wind & cold sprint pace boosted.');
    getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    this.emitHudState();
    return true;
  }

  public dropSupplyFromSatchel(type: SupplyType): boolean {
    if (!this.inventory.removeItem(type, 1)) return false;
    getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_PACK, 0.65);
    this.events.emit(
      GAME_EVENTS.TOAST,
      `Dropped 1x ${SUPPLIES[type].shortName} to free satchel space.`,
    );
    getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    this.emitHudState();
    return true;
  }

  public getMinimapLayers() {
    const { map, groundLayer, roadsLayer, buildingBaseLayer, decorationsLayer, foregroundLayer, obstacles } = this.world;
    const scenery = this.children.getChildren().filter((child): child is Phaser.GameObjects.Image =>
      child instanceof Phaser.GameObjects.Image && child.texture.key === ASSET_KEYS.WINTER_SCENERY);
    return { map, groundLayer, roadsLayer, buildingBaseLayer, decorationsLayer, foregroundLayer, obstacles, scenery };
  }

  public getHudSnapshot(): HudSnapshot {
    const tracked = this.shiftEnded ? null : this.missionManager.getTrackedObjective();
    const route = this.routeGuide.update(this.player.x, this.player.y, tracked);

    return {
      relay: this.missionManager.getRelay(this.elapsedSec),
      missionId: this.mission.id,
      missionNumber: this.mission.number,
      missionTitle: this.mission.title,
      warmthPercent: this.missionManager.getWarmthPercent(),
      districtWarmth: this.missionManager.getAllDistrictWarmth(),
      currentDistrict: this.currentDistrictId,
      weather: this.lightingSystem.getCondition(),
      weatherLabel: this.lightingSystem.getWeatherLabel(),
      score: this.scoreManager.getScore(),
      streak: this.scoreManager.getStreak(),
      deliveriesCompleted: this.missionManager.getDeliveriesCompletedCount(),
      totalDeliveries: this.missionManager.getTotalDeliveriesCount(),
      requiredCompleted: this.missionManager.getRequiredCompletedCount(),
      totalRequired: this.missionManager.getTotalRequiredCount(),
      optionalCompleted: this.missionManager.getOptionalCompletedCount(),
      totalOptional: this.missionManager.getTotalOptionalCount(),
      remainingSec: this.remainingSec,
      stamina: this.player.getStamina(),
      chaiBoostSec: this.player.getChaiBoostSeconds(),
      satchel: this.inventory.getSnapshot(),
      satchelWeight: this.inventory.getUsedWeight(),
      satchelMaxWeight: this.inventory.getMaxWeight(),
      objectives: this.missionManager.getAllObjectives().map((def) => ({
        def,
        completed: this.missionManager.isCompleted(def.id),
      })),
      trackedObjective: tracked,
      facing: this.player.getFacing(),
      routeTiles: this.routeGuide.routeTiles,
      playerX: this.player.x,
      playerY: this.player.y,
      targetX: route?.x ?? tracked?.markerX ?? null,
      targetY: route?.y ?? tracked?.markerY ?? null,
      routeDistance: route?.distance,
      targetName: tracked ? tracked.markerLabel : '',
      promptLabel: this.lastPromptLabel,
    };
  }

  public openPauseMenu(): void {
    if (this.shiftEnded) return;
    getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_UI_CLICK, 0.7);
    this.scene.pause(SCENE_KEYS.GAMEPLAY);
    this.scene.pause(SCENE_KEYS.HUD);
    this.scene.launch(SCENE_KEYS.PAUSE, {
      missionId: this.mission.id,
      missionTitle: `Mission ${this.mission.number}: ${this.mission.title}`,
      weatherLabel: this.lightingSystem.getWeatherLabel(),
      districtWarmth: this.missionManager.getAllDistrictWarmth(),
      deliveriesCompleted: this.missionManager.getRequiredCompletedCount(),
      totalDeliveries: this.missionManager.getTotalRequiredCount(),
      warmthPercent: this.missionManager.getWarmthPercent(),
    });
  }

  public restartCurrentMission(): void {
    getAppServices().saveManager.saveCampaignCheckpoint(null);
    this.scene.stop(SCENE_KEYS.HUD);
    SceneTransitionManager.transitionTo(
      this,
      SCENE_KEYS.GAMEPLAY,
      { missionId: this.mission.id, loadout: this.mission.recommendedLoadout },
      360,
    );
  }

  public cycleTrackedMission(): void {
    const active = this.missionManager.getActiveObjectives();
    if (active.length === 0) return;
    const tracked = this.missionManager.getTrackedObjective();
    const index = active.findIndex(o => o.id === tracked?.id);
    this.setTrackedObjectiveId(active[(index + 1) % active.length].id);
  }

  public triggerInteract(): void {
    if (this.shiftEnded) return;
    if (this.uiModalOpen) {
      this.events.emit(GAME_EVENTS.DIALOGUE_CLOSE, 'advance');
      return;
    }

    const target = this.interactionSystem.getCurrentTarget();
    if (!target) return;

    const { audioManager } = getAppServices();
    this.player.playInteractAnimation();

    if (target.kind === 'pickup' && target.pickup) {
      this.collectPickup(target.pickup);
      return;
    }

    if (target.kind === 'beacon' && target.beacon) {
      this.igniteBeacon(target.beacon);
      return;
    }

    if (target.kind === 'depot') {
      audioManager.playSfx(ASSET_KEYS.SFX_DIALOGUE, 0.8);
      this.uiModalOpen = true;
      this.events.emit(GAME_EVENTS.DEPOT_OPEN, {
        inventory: this.inventory,
        onChanged: () => this.emitHudState(),
        onClose: () => {
          this.uiModalOpen = false;
          getAppServices().saveManager.update({ lastLoadout: this.inventory.getSnapshot() });
          getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
          this.emitHudState();
        },
      });
      return;
    }

    if (target.kind === 'chai') {
      audioManager.playSfx(ASSET_KEYS.SFX_CHAI, 0.85);
      this.player.applyChaiBoost(22000);
      this.rippleEffects.playCollectBurst(this.player.x, this.player.y, 'CHAI BOOST!');
      if (this.chaiCooldownMs <= 0 && this.inventory.addItem('chai', 1)) {
        this.chaiCooldownMs = 15000;
        this.events.emit(
          GAME_EVENTS.TOAST,
          'Raju poured hot Ginger Chai into your satchel + boosted speed!',
        );
      } else {
        this.events.emit(GAME_EVENTS.TOAST, 'Sipped hot Ginger Chai! Wind & cold sprint boosted.');
      }
      this.emitHudState();
      return;
    }

    if (target.kind === 'npc' && target.npc) {
      this.openNpcDialogue(target.npc);
    }
  }

  private collectPickup(pickup: PickupProp): void {
    if (pickup.isCollected()) return;
    if (!this.inventory.addItem(pickup.supplyType, pickup.quantity)) {
      if (this.fullSatchelHintCooldownMs <= 0) {
        this.fullSatchelHintCooldownMs = 2600;
        this.events.emit(
          GAME_EVENTS.TOAST,
          `Satchel full (${this.inventory.getUsedWeight()}/${this.inventory.getMaxWeight()})! Open Bag to drink chai or drop an item.`,
        );
      }
      return;
    }

    pickup.collectWithAnimation(this.player.x, this.player.y);
    this.collectedPickupIds.push(pickup.pickupId);
    getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_PACK, 0.85);

    const supply = SUPPLIES[pickup.supplyType];
    this.rippleEffects.playCollectBurst(
      pickup.x,
      pickup.y,
      `+${pickup.quantity} ${supply.shortName}`,
    );

    const obj = this.missionManager.getObjectiveForPickup(pickup.pickupId);
    if (obj && !this.missionManager.isCompleted(obj.id)) {
      const done = this.missionManager.completeObjective(obj.id, this.elapsedSec);
      if (done) {
        const pts = this.scoreManager.awardObjective(done);
        this.remainingSec = Math.min(this.mission.timeLimitSec + 90, this.remainingSec + done.timeBonusSec);
        this.lightingSystem.setCityWarmth(this.missionManager.getWarmthPercent() / 100);
        this.audioManagerWarmthSync();
        this.evaluateLiveAchievements();
        this.events.emit(
          GAME_EVENTS.TOAST,
          `Collected ${supply.shortName}! (+${pts} pts)`,
        );
        this.checkMissionCompletion();
      }
    } else {
      this.events.emit(GAME_EVENTS.TOAST, `Collected ${pickup.quantity}x ${supply.name}!`);
    }

    getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    this.emitHudState();
  }

  private igniteBeacon(beacon: BeaconProp): void {
    if (beacon.isLit()) return;
    this.litBeaconIds.push(beacon.beaconId);
    const obj = this.missionManager.getObjectiveForBeacon(beacon.beaconId);

    if (obj && !this.missionManager.isCompleted(obj.id)) {
      const done = this.missionManager.completeObjective(obj.id, this.elapsedSec);
      if (done) {
        const pts = this.scoreManager.awardObjective(done);
        this.remainingSec = Math.min(this.mission.timeLimitSec + 90, this.remainingSec + done.timeBonusSec);
        this.rippleSystem.triggerBeaconRipple(beacon, done, pts);
        const relay = this.missionManager.getRelay(this.elapsedSec);
        if (relay.target === this.mission.relay.finish) {
          this.setTrackedObjectiveId(relay.target);
          this.player.applyChaiBoost(6000);
        }
        this.evaluateLiveAchievements();
        this.events.emit(GAME_EVENTS.TOAST, `${beacon.label} lit! (+${pts} pts)`);
        this.checkMissionCompletion();
      }
    } else {
      beacon.ignite();
      getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_RIPPLE, 0.65);
      this.rippleEffects.playCollectBurst(beacon.x, beacon.y, `${beacon.label} Lit`);
    }

    getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    this.emitHudState();
  }

  private openNpcDialogue(npc: NpcEntity): void {
    const { audioManager } = getAppServices();
    audioManager.playSfx(ASSET_KEYS.SFX_DIALOGUE, 0.75);
    npc.setTalking(true);

    const obj = this.missionManager.getObjectiveForNpc(npc.def.id);
    const objectiveCompleted = obj ? this.missionManager.isCompleted(obj.id) : false;
    const isWarmFromEarlierMission = !obj && npc.isWarmed();
    const displayCompleted = objectiveCompleted || isWarmFromEarlierMission;

    const reqs = obj?.requirements ?? [];
    const canDeliver = Boolean(
      obj && !objectiveCompleted && this.inventory.hasRequirements(reqs),
    );

    const missing = obj ? this.inventory.getMissingRequirements(reqs) : [];
    const missingSummary =
      missing.length > 0
        ? `Need ${missing.map((m) => `${m.quantity}x ${SUPPLIES[m.type].shortName}`).join(', ')}`
        : obj === undefined
          ? 'No active delivery needed right now.'
          : '';

    this.uiModalOpen = true;
    const payload: DialoguePayload = {
      npc: npc.def,
      objective: obj,
      missionCompleted: displayCompleted,
      canDeliver,
      missingSummary,
      onDeliver: obj && canDeliver ? () => this.completeDelivery(npc, obj) : undefined,
      onClose: () => {
        npc.setTalking(false);
        this.uiModalOpen = false;
        this.emitHudState();
      },
    };

    this.events.emit(GAME_EVENTS.DIALOGUE_OPEN, payload);
  }

  private completeDelivery(npc: NpcEntity, objective: MissionObjectiveDefinition): void {
    const reqs = objective.requirements ?? [];
    if (!this.inventory.consumeRequirements(reqs)) return;
    const done = this.missionManager.completeObjective(objective.id, this.elapsedSec);
    if (!done) return;

    this.player.playDeliverAnimation();
    getAppServices().audioManager.playSfx(ASSET_KEYS.SFX_CLOTH, 0.7);

    const bonus = done.id === this.mission.relay.finish && this.missionManager.getRelay(this.elapsedSec).won
      ? this.mission.relay.points : 0;
    const pointsEarned = this.scoreManager.awardObjective(done, bonus);
    this.remainingSec = Math.min(this.mission.timeLimitSec + 90, this.remainingSec + done.timeBonusSec);

    const ripple = this.rippleSystem.triggerDeliveryRipple(npc, done, pointsEarned);
    const toastParts = [NPCS[npc.def.id]?.reactionToast ?? `${npc.def.name} warmed!`];
    if (ripple.districtComplete) {
      toastParts.push(`${DISTRICTS[done.districtId].name} illuminated 100%!`);
    }
    this.events.emit(GAME_EVENTS.TOAST, toastParts.join('  ·  '));

    this.evaluateLiveAchievements();
    getAppServices().saveManager.saveCampaignCheckpoint(this.buildCheckpointState());
    this.emitHudState();
    this.checkMissionCompletion();
  }

  private checkMissionCompletion(): void {
    if (!this.missionManager.isRequiredComplete()) return;
    this.shiftEnded = true;
    const isFinal = this.mission.nextMissionId === null;
    this.emitHudState();
    this.events.emit(
      GAME_EVENTS.TOAST,
      isFinal
        ? 'SURYANAGAR BREATHES WARMTH! Campaign Complete!'
        : `Mission ${this.mission.number} Complete! Preparing summary...`,
    );
    this.time.delayedCall(2200, () => {
      this.endShift(isFinal ? 'campaign_complete' : 'mission_complete');
    });
  }

  private evaluateLiveAchievements(missionSucceeded = false): void {
    const { saveManager } = getAppServices();
    const save = saveManager.getData();
    const unlocked = AchievementManager.evaluateNewUnlocks({
      deliveriesCompleted:
        save.totalDeliveriesLifetime + this.missionManager.getDeliveriesCompletedCount(),
      optionalCompleted: this.missionManager.getOptionalCompletedCount(),
      missionId: this.mission.id,
      missionSucceeded,
      warmthPercent: this.missionManager.getWarmthPercent(),
      alreadyUnlocked: save.unlockedAchievements,
    });

    for (const id of unlocked) {
      if (saveManager.unlockAchievement(id)) {
        this.runUnlockedAchievements.push(id);
        this.events.emit(GAME_EVENTS.ACHIEVEMENT_UNLOCKED, ACHIEVEMENTS[id]);
      }
    }
  }

  private audioManagerWarmthSync(): void {
    getAppServices().audioManager.setWarmthMix(this.missionManager.getWarmthPercent() / 100);
  }

  private buildCheckpointState() {
    return {
      ...this.missionManager.relayCheckpoint(),
      missionId: this.mission.id,
      activeRunId: this.activeRunId,
      playerX: this.player.x,
      playerY: this.player.y,
      optionalBonusScore: this.scoreManager.getOptionalBonusScore(),
      elapsedSec: this.elapsedSec,
      remainingSec: this.remainingSec,
      score: this.scoreManager.getScore(),
      streak: this.scoreManager.getStreak(),
      bestStreak: this.scoreManager.getBestStreak(),
      distanceWalkedPx: this.player.getDistanceWalkedPx(),
      loadout: this.inventory.getSnapshot(),
      completedObjectiveIds: this.missionManager.getCompletedObjectiveIds(),
      collectedPickupIds: [...this.collectedPickupIds],
      litBeaconIds: [...this.litBeaconIds],
    };
  }

  private emitHudState(): void {
    const snap = this.getHudSnapshot();
    publishTelemetry({
      scene: SCENE_KEYS.GAMEPLAY,
      missionId: snap.missionId,
      warmthPercent: snap.warmthPercent,
      score: snap.score,
      requiredCompleted: snap.requiredCompleted,
      totalRequired: snap.totalRequired,
      optionalCompleted: snap.optionalCompleted,
      deliveriesCompleted: snap.deliveriesCompleted,
      satchelWeight: snap.satchelWeight,
      playerX: Math.round(snap.playerX),
      playerY: Math.round(snap.playerY),
      promptLabel: snap.promptLabel,
      weather: snap.weather,
      uiModalOpen: this.uiModalOpen,
    });
    this.events.emit(GAME_EVENTS.STATE_SYNC, snap);
  }

  private async endShift(outcome: ShiftOutcome): Promise<void> {
    const isWin = outcome === 'mission_complete' || outcome === 'campaign_complete';
    if ((this.shiftEnded && !isWin) || this.runSubmitted) return;
    this.shiftEnded = true;
    this.runSubmitted = true;

    this.evaluateLiveAchievements(isWin);

    const { saveManager, leaderboardService } = getAppServices();
    const result = this.scoreManager.finalizeShift({
      mission: this.mission,
      outcome,
      deliveriesCompleted: this.missionManager.getDeliveriesCompletedCount(),
      totalDeliveries: this.missionManager.getTotalDeliveriesCount(),
      optionalCompleted: this.missionManager.getOptionalCompletedCount(),
      totalOptional: this.missionManager.getTotalOptionalCount(),
      warmthPercent: this.missionManager.getWarmthPercent(),
      elapsedSec: this.elapsedSec,
      remainingSec: this.remainingSec,
      distanceWalkedPx: this.player.getDistanceWalkedPx(),
      districtWarmth: this.missionManager.getAllDistrictWarmth(),
      newlyUnlockedAchievements: [...this.runUnlockedAchievements],
    });

    const save = saveManager.recordShiftResult(
      result,
      this.missionManager.getCompletedObjectiveIds(),
      isWin ? this.mission.nextMissionId : null,
    );

    const lbOut = await leaderboardService.recordShift(
      result,
      save.volunteerName,
      save.unlockedAchievements.length,
      this.activeRunId ?? await this.sessionRequest,
    );
    result.cloudStatusMessage = lbOut.cloudStatusMessage;
    saveManager.update({ lastShiftResult: result });
    this.registry.set(REGISTRY_KEYS.LAST_RESULT, result);

    if (this.scene.isActive(SCENE_KEYS.HUD) || this.scene.isPaused(SCENE_KEYS.HUD)) {
      this.scene.stop(SCENE_KEYS.HUD);
    }
    SceneTransitionManager.transitionTo(this, SCENE_KEYS.RESULTS, result, 480);
  }
}
