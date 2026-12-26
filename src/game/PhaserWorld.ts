import Phaser from 'phaser';
import regionsJson from '../data/regions.json';
import threadsJson from '../data/threads.json';
import type { ActiveInterior, GameState, NPCData, RegionData } from '../types/game';
import { soundEngine } from './audio';
import { generateInteriorMap, type InteriorMapData, type InteriorStation } from './interiorGen';
import {
  getNpcSpriteKey,
  getPlayerLpcKey,
  getRaceBodyScale,
  isStoopedStage,
  NPC_LPC_KEYS,
  PLAYER_LPC_KEYS,
  selectVillageSquareResidents,
} from './lpcSprites';
import { drawCharacterSprite, drawInteriorTileCanvas, drawTileCanvas } from './pixelArt';
import { getLifeStage } from './rules';
import {
  bakeVillageGroundCanvas,
  buildVillageSquareLayout,
  getBiomeStyle,
  type VillageBuildingDef,
  type VillageSchedule,
  type VillageSquareLayout,
} from './villageSquare';
import { generateRegionMap, TILE_SIZE, type WorldMapData } from './worldGen';

export interface WorldCallbacks {
  onInteractNpc: (npc: NPCData) => void;
  onInteractBuilding: (building: { id: string; name: string; kind: string; tx: number; ty: number }) => void;
  onInteractStation: (station: InteriorStation) => void;
  onMovePlayerTile: (tx: number, ty: number) => void;
  onHintChange: (hint: string | null) => void;
}

type FacingDir = 'up' | 'left' | 'down' | 'right';

const DIR_ROW: Record<FacingDir, number> = {
  up: 0,
  left: 1,
  down: 2,
  right: 3,
};

const VILLAGE_IMAGE_KEYS = [
  'grass_0',
  'grass_1',
  'grass_2',
  'grass_3',
  'dirt_0',
  'dirt_1',
  'auto_water',
  'bldg_clinic',
  'bldg_market',
  'bldg_smithy',
  'bldg_inn',
  'bldg_hall',
  'bldg_granary',
  'fountain',
  'lamp_lit',
  'lamp_off',
  'planter_fern',
  'planter_tree',
  'urn_tree',
  'barrel',
  'barrel_water',
  'barrel_cluster',
  'basket_tall',
  'crate_light',
  'crate_wood',
  'box_open',
  'anvil',
  'cauldron_fire',
  'tool_rack',
  'sign_sword',
  'sign_inn',
  'hay_pile',
  'bridge_wood',
  'fence_h',
  'tree_oak',
  'tree_oak_wide',
  'tree_oak_tall',
  'tree_blossom',
  'tree_blossom_short',
  'tree_dark',
  'tree_pine',
  'tree_pine_tall',
  'tree_shadow',
  'bush_green',
  'bush_round',
  'bush_pink',
  'cypress',
  'grass_tuft',
  'flower_red',
  'flower_gold',
  'flower_blue',
  'flower_pink',
  'flower_white',
] as const;

interface VillageNpcRuntime {
  npc: NPCData;
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  lpcKey: string;
  schedule: VillageSchedule;
  wpIndex: number;
  pauseTimer: number;
  facing: FacingDir;
  walking: boolean;
}

interface LegacyNpcRuntime {
  npc: NPCData;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  baseTx: number;
  baseTy: number;
  phase: number;
}

class AevumScene extends Phaser.Scene {
  private mapData!: WorldMapData;
  private villageLayout: VillageSquareLayout | null = null;
  private interiorData: InteriorMapData | null = null;
  private region!: RegionData;

  private playerLpcSprite: Phaser.GameObjects.Sprite | null = null;
  private playerSprite: Phaser.GameObjects.Image | null = null;
  private playerFacing: FacingDir = 'down';
  private activePlayerLpcKey = 'player_adult';

  private villageNpcs: VillageNpcRuntime[] = [];
  private villageBuildingLabels: Array<{ b: VillageBuildingDef; label: Phaser.GameObjects.Text }> = [];
  private lampSprites: Phaser.GameObjects.Image[] = [];
  private lampGlows: Array<{ sprite: Phaser.GameObjects.Image; isFire: boolean; baseScale: number }> = [];
  private legacyNpcs: LegacyNpcRuntime[] = [];

  private lightingOverlay!: Phaser.GameObjects.Rectangle;
  private particles: Array<{ rect: Phaser.GameObjects.Rectangle; vx: number; vy: number; alpha: number }> = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
  };
  private stateRef: () => GameState | null;
  private callbacks: WorldCallbacks;
  private lastHint: string | null = null;
  private lastSceneKey = '';
  private lastPlayerStage = '';
  private stepTimer = 0;
  private walkDist = 0;
  private blockedInput = false;
  private interactQueued = false;
  private lpcReady = false;
  private virtualDx = 0;
  private virtualDy = 0;

  constructor(getState: () => GameState | null, callbacks: WorldCallbacks) {
    super('AevumScene');
    this.stateRef = getState;
    this.callbacks = callbacks;
  }

  public setInputBlocked(blocked: boolean) {
    this.blockedInput = blocked;
  }

  public setVirtualMove(dx: number, dy: number) {
    this.virtualDx = dx;
    this.virtualDy = dy;
  }

  public triggerInteract() {
    if (!this.blockedInput) {
      this.interactQueued = true;
    }
  }

  private responsiveZoom(isInterior: boolean): number {
    const w = this.scale.width || window.innerWidth;
    if (isInterior) {
      return w < 520 ? 1.0 : w < 900 ? 1.35 : 1.65;
    }
    return w < 520 ? 0.85 : w < 900 ? 1.02 : 1.125;
  }

  public preload() {
    for (const key of VILLAGE_IMAGE_KEYS) {
      this.load.image(key, `/src/assets/lpc/village/${key}.png`);
    }
    for (const key of PLAYER_LPC_KEYS) {
      this.load.spritesheet(key, `/src/assets/lpc/chars/${key}.png`, {
        frameWidth: 64,
        frameHeight: 64,
      });
    }
    for (const key of NPC_LPC_KEYS) {
      this.load.spritesheet(key, `/src/assets/lpc/chars/${key}.png`, {
        frameWidth: 64,
        frameHeight: 64,
      });
    }
  }

  private registerLpcAnimations() {
    if (this.lpcReady) return;
    this.lpcReady = true;

    const allKeys = [...PLAYER_LPC_KEYS, ...NPC_LPC_KEYS];
    const dirs: FacingDir[] = ['up', 'left', 'down', 'right'];

    for (const key of allKeys) {
      if (!this.textures.exists(key)) continue;
      for (const dir of dirs) {
        const row = DIR_ROW[dir];
        const idleKey = `${key}_idle_${dir}`;
        if (!this.anims.exists(idleKey)) {
          this.anims.create({
            key: idleKey,
            frames: [{ key, frame: row * 9 }],
            frameRate: 1,
            repeat: -1,
          });
        }
        const walkKey = `${key}_walk_${dir}`;
        if (!this.anims.exists(walkKey)) {
          this.anims.create({
            key: walkKey,
            frames: this.anims.generateFrameNumbers(key, {
              start: row * 9 + 1,
              end: row * 9 + 8,
            }),
            frameRate: 10,
            repeat: -1,
          });
        }
      }
    }
  }

  private ensureGlowTexture() {
    if (this.textures.exists('soft_glow')) return;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.35, 'rgba(255,232,184,0.48)');
    g.addColorStop(0.7, 'rgba(255,196,110,0.14)');
    g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    this.textures.addCanvas('soft_glow', c);
  }

  public create() {
    this.registerLpcAnimations();
    this.ensureGlowTexture();

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      W: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      E: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E),
    };
    this.input.keyboard!.on('keydown-E', () => {
      if (!this.blockedInput) this.interactQueued = true;
    });

    for (let i = 0; i < 42; i++) {
      const r = this.add.rectangle(Math.random() * 1400, Math.random() * 1000, 3, 6, 0xf2d179, 0.45);
      r.setDepth(1020);
      this.particles.push({
        rect: r,
        vx: -8 + Math.random() * 16,
        vy: 14 + Math.random() * 22,
        alpha: 0.25 + Math.random() * 0.45,
      });
    }

    this.lightingOverlay = this.add.rectangle(0, 0, 2200, 2200, 0x0b1024, 0);
    this.lightingOverlay.setOrigin(0, 0);
    this.lightingOverlay.setScrollFactor(0);
    this.lightingOverlay.setDepth(1000);

    window.addEventListener('blur', () => {
      this.input.keyboard?.resetKeys();
      this.virtualDx = 0;
      this.virtualDy = 0;
    });

    this.scale.on('resize', () => {
      this.cameras.main.setZoom(this.responsiveZoom(Boolean(this.interiorData)));
    });

    this.rebuildIfNeeded(true);
  }

  private sceneKeyFor(state: GameState): string {
    if (state.interior) {
      return `in:${state.interior.buildingId}:${state.interior.floor}:${state.player.region}`;
    }
    return `out:${state.player.region}`;
  }

  public rebuildIfNeeded(force = false) {
    const state = this.stateRef();
    if (!state) return;
    const key = this.sceneKeyFor(state);
    if (!force && this.lastSceneKey === key) return;
    this.lastSceneKey = key;

    const region =
      (regionsJson as RegionData[]).find((r) => r.id === state.player.region) ??
      (regionsJson as RegionData[])[0];
    this.region = region;
    soundEngine.startMusic(state.interior?.kind === 'ruin' ? 'ruins' : region.musicMood);

    // Clear previous scene objects except overlay & pooled particles
    this.children.list
      .filter((obj) => obj !== this.lightingOverlay && !this.particles.some((p) => p.rect === obj))
      .forEach((obj) => obj.destroy());

    this.legacyNpcs = [];
    this.villageNpcs = [];
    this.villageBuildingLabels = [];
    this.lampSprites = [];
    this.lampGlows = [];
    this.villageLayout = null;
    this.playerLpcSprite = null;
    this.playerSprite = null;

    if (state.interior) {
      this.buildInteriorScene(state, region, state.interior);
    } else {
      this.interiorData = null;
      this.buildHeartlandVillageScene(state, region);
    }
  }

  private buildHeartlandVillageScene(state: GameState, region: RegionData) {
    const layout = buildVillageSquareLayout(region, state.seed);
    const biome = getBiomeStyle(region.id);
    this.villageLayout = layout;

    // 1. Baked natural non-checkerboard biome-tinted LPC ground canvas
    const groundTexKey = `village_ground_baked_${region.id}`;
    if (this.textures.exists(groundTexKey)) this.textures.remove(groundTexKey);
    const groundCanvas = bakeVillageGroundCanvas(
      {
        grass0: this.textures.get('grass_0').getSourceImage() as HTMLImageElement,
        grass1: this.textures.get('grass_1').getSourceImage() as HTMLImageElement,
        grass2: this.textures.get('grass_2').getSourceImage() as HTMLImageElement,
        grass3: this.textures.get('grass_3').getSourceImage() as HTMLImageElement,
        dirt0: this.textures.get('dirt_0').getSourceImage() as HTMLImageElement,
        dirt1: this.textures.get('dirt_1').getSourceImage() as HTMLImageElement,
        water: this.textures.get('auto_water').getSourceImage() as HTMLImageElement,
      },
      state.seed,
      region.id,
    );
    this.textures.addCanvas(groundTexKey, groundCanvas);
    const groundImg = this.add.image(0, 0, groundTexKey);
    groundImg.setOrigin(0, 0);
    groundImg.setDepth(-100);

    // 2. Props (flat ground decor under characters, vertical props Y-sorted!)
    for (const p of layout.props) {
      if (!this.textures.exists(p.texKey)) continue;
      const img = this.add.image(p.px, p.py, p.texKey);
      img.setOrigin(0.5, p.texKey === 'tree_shadow' ? 0.5 : 1);
      if (p.scale) img.setScale(p.scale);
      if (p.texKey === 'tree_shadow') {
        img.setAlpha(0.24);
      } else if (biome.treeTint !== 0xffffff && (p.texKey.startsWith('tree_') || p.texKey.startsWith('bush_') || p.texKey === 'cypress')) {
        img.setTint(biome.treeTint);
      }
      if (p.texKey === 'fountain') {
        const fs = this.add.ellipse(p.px, p.py - 8, 72, 24, 0x16220e, 0.24);
        fs.setDepth(-14);
      }
      if (p.flat) {
        img.setDepth(p.texKey === 'bridge_wood' ? -20 : p.texKey === 'tree_shadow' ? -15 : -10);
      } else {
        img.setDepth(p.py);
      }
      if (p.isLamp) {
        this.lampSprites.push(img);
      }
    }

    // 3. Soft radial glow halos for street lamps & smithy fire cauldron
    for (const lp of layout.lampPositions) {
      const glow = this.add.image(lp.px, lp.py - 28, 'soft_glow');
      const isFire = lp.color === 0xff8c42;
      const baseScale = (lp.radius * 2) / 128;
      glow.setTint(lp.color);
      glow.setBlendMode(Phaser.BlendModes.ADD);
      glow.setScale(baseScale);
      glow.setDepth(1010);
      glow.setAlpha(isFire ? 0.25 : 0);
      this.lampGlows.push({ sprite: glow, isFire, baseScale });
    }

    // 4. All 6 distinct village square buildings (Y-sorted at base foot) + soft shadow + proximity-only sharp labels
    for (const b of layout.buildings) {
      const isSale = b.kind === 'home_sale';
      const img = this.add.image(b.px, b.py, b.texKey);
      img.setOrigin(0.5, 1);
      if (isSale) {
        img.setTint(biome.buildingTint === 0xffffff ? 0xffe9b8 : biome.buildingTint);
      } else if (biome.buildingTint !== 0xffffff) {
        img.setTint(biome.buildingTint);
      }
      img.setDepth(b.py);
      img.setInteractive({ useHandCursor: true });
      img.on('pointerdown', () => {
        if (!this.blockedInput) this.callbacks.onInteractBuilding(b);
      });

      const bs = this.add.ellipse(b.px, b.py - 8, img.width * 0.94, 24, 0x16220e, 0.26);
      bs.setDepth(-14);

      const ownsHere = state.player.properties.some((p) => p.region === region.id);
      const plaqueText = isSale ? (ownsHere ? 'Your Home' : 'Cottage For Sale · 180g') : b.name;
      const label = this.add.text(b.px, b.py - img.height + 4, plaqueText, {
        fontFamily: 'DM Sans, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: isSale ? (ownsHere ? '#9ef0b8' : '#ffe08a') : '#f7eedc',
        backgroundColor: isSale && !ownsHere ? 'rgba(66, 46, 16, 0.92)' : 'rgba(13, 21, 38, 0.86)',
        padding: { x: 6, y: 2 },
        resolution: 2,
      });
      label.setOrigin(0.5, 1);
      label.setDepth(1100);
      // Always keep the For Sale cottage plaque visible so players spot it easily!
      label.setAlpha(isSale ? 1 : 0);
      this.villageBuildingLabels.push({ b, label });
    }

    // 5. Spawn the 8 distinct town square residents with real RACE + GENDER LPC sprites!
    const residents = selectVillageSquareResidents(state.npcs, region.id);
    for (const { npc, lpcKey: slotKey } of residents) {
      const schedule = layout.schedules[slotKey];
      if (!schedule) continue;
      const actualKey = getNpcSpriteKey(npc, slotKey);
      const npcStage = getLifeStage(npc.age, npc.race);
      const startWp = schedule.waypoints[0];
      const sprite = this.add.sprite(startWp.px, startWp.py, actualKey, DIR_ROW[startWp.faceDir] * 9);
      sprite.setOrigin(0.5, 0.88);
      const rs = getRaceBodyScale(npc.race, npcStage);
      sprite.setScale(rs.sx, rs.sy);
      sprite.setDepth(startWp.py);
      sprite.play(`${actualKey}_idle_${startWp.faceDir}`);
      sprite.setInteractive({ useHandCursor: true });
      sprite.on('pointerdown', () => {
        if (!this.blockedInput) this.callbacks.onInteractNpc(npc);
      });

      const shortName =
        npc.name.startsWith('Dr. ') || npc.name.startsWith('Sister ') || npc.name.startsWith('Reeve ')
          ? npc.name.split(' ').slice(0, 2).join(' ')
          : npc.name.split(' ')[0];
      const roleTitle = npc.job.charAt(0).toUpperCase() + npc.job.slice(1);
      const label = this.add.text(
        startWp.px,
        startWp.py - (schedule.isChild ? 44 : Math.round(58 * rs.sy)),
        `${shortName} · ${roleTitle}`,
        {
          fontFamily: 'DM Sans, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#f9dfa0',
          backgroundColor: 'rgba(13, 21, 38, 0.88)',
          padding: { x: 5, y: 2 },
          resolution: 2,
        },
      );
      label.setOrigin(0.5, 1);
      label.setDepth(1100);
      label.setAlpha(0);

      this.villageNpcs.push({
        npc,
        sprite,
        label,
        lpcKey: actualKey,
        schedule,
        wpIndex: 1 % schedule.waypoints.length,
        pauseTimer: startWp.pauseSec * 0.45,
        facing: startWp.faceDir,
        walking: false,
      });
    }

    // 6. Player character with real GENDER + RACE + AGING LPC spritesheet!
    const playerKey = getPlayerLpcKey(state.player.lifeStage, state.player.gender, state.player.race);
    this.activePlayerLpcKey = playerKey;
    this.lastPlayerStage = `${state.player.lifeStage}_${state.player.gender}_${state.player.race}`;

    let spawnTx = state.player.tx;
    let spawnTy = state.player.ty;
    if (
      spawnTx < 2 ||
      spawnTx >= layout.width - 2 ||
      spawnTy < 2 ||
      spawnTy >= layout.height - 2 ||
      layout.collidable[spawnTy]?.[spawnTx]
    ) {
      spawnTx = layout.spawnTx;
      spawnTy = layout.spawnTy;
    }
    const px = spawnTx * TILE_SIZE + 16;
    const py = spawnTy * TILE_SIZE + 16;

    const pSprite = this.add.sprite(px, py, playerKey, DIR_ROW[this.playerFacing] * 9);
    pSprite.setOrigin(0.5, 0.88);
    const pScale = getRaceBodyScale(state.player.race, state.player.lifeStage);
    pSprite.setScale(pScale.sx, pScale.sy);
    pSprite.setDepth(py);
    pSprite.play(`${playerKey}_idle_${this.playerFacing}`);
    this.playerLpcSprite = pSprite;

    const worldW = layout.width * TILE_SIZE;
    const worldH = layout.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setZoom(this.responsiveZoom(false));
    this.cameras.main.centerOn(px, py);
    this.cameras.main.startFollow(pSprite, true, 0.14, 0.14);
    this.cameras.main.setBackgroundColor(biome.bgColor);

    this.updateLightingAndLamps(state, 0);
  }

  private buildInteriorScene(state: GameState, region: RegionData, interior: ActiveInterior) {
    this.interiorData = generateInteriorMap(interior, region, state.seed);
    const data = this.interiorData;

    const tileKinds = new Set(data.tiles.flat());
    for (const kind of tileKinds) {
      const texKey = `int_${region.id}_${kind}`;
      if (this.textures.exists(texKey)) this.textures.remove(texKey);
      this.textures.addCanvas(texKey, drawInteriorTileCanvas(kind, region));
    }

    for (let y = 0; y < data.height; y++) {
      for (let x = 0; x < data.width; x++) {
        const kind = data.tiles[y][x];
        const img = this.add.image(x * TILE_SIZE + 16, y * TILE_SIZE + 16, `int_${region.id}_${kind}`);
        img.setDepth(kind === 'wall_in' || kind === 'pillar' ? 10 : 0);
      }
    }

    // Authentic LPC interior decor props & warm glowing wall lamps!
    const roomDecor: Array<{ key: string; tx: number; ty: number; glow?: number }> =
      interior.kind === 'forge'
        ? [
            { key: 'anvil', tx: 7, ty: 4 },
            { key: 'cauldron_fire', tx: 8, ty: 2.8, glow: 0xff8c42 },
            { key: 'barrel_water', tx: 2, ty: 5 },
            { key: 'crate_wood', tx: 13, ty: 5 },
            { key: 'lamp_lit', tx: 2, ty: 2.9, glow: 0xffc66e },
            { key: 'lamp_lit', tx: 13, ty: 2.9, glow: 0xffc66e },
          ]
        : interior.kind === 'ruin'
          ? [
              { key: 'cauldron_fire', tx: 3, ty: 3.4, glow: 0xc896ff },
              { key: 'cauldron_fire', tx: 18, ty: 3.4, glow: 0xc896ff },
              { key: 'lamp_lit', tx: 9, ty: 2.9, glow: 0xb08cff },
              { key: 'lamp_lit', tx: 12, ty: 2.9, glow: 0xb08cff },
            ]
          : [
              { key: 'planter_fern', tx: 2, ty: 3.1 },
              { key: 'urn_tree', tx: 13, ty: 3.1 },
              { key: 'barrel_cluster', tx: 2, ty: 8.1 },
              { key: 'crate_wood', tx: 13, ty: 8.1 },
              { key: 'lamp_lit', tx: 5, ty: 2.9, glow: 0xffc66e },
              { key: 'lamp_lit', tx: 10, ty: 2.9, glow: 0xffc66e },
            ];
    for (const d of roomDecor) {
      if (!this.textures.exists(d.key)) continue;
      const py = d.ty * TILE_SIZE + 16;
      const sp = this.add.image(d.tx * TILE_SIZE + 16, py, d.key);
      sp.setOrigin(0.5, 1);
      sp.setScale(d.key === 'lamp_lit' ? 0.72 : 0.92);
      sp.setDepth(py);
      if (d.glow) {
        const g = this.add.image(sp.x, py - 22, 'soft_glow');
        g.setTint(d.glow);
        g.setBlendMode(Phaser.BlendModes.ADD);
        g.setScale(1.6);
        g.setAlpha(0.55);
        g.setDepth(1010);
        this.lampGlows.push({ sprite: g, isFire: true, baseScale: 1.6 });
      }
    }

    const title =
      interior.kind === 'ruin'
        ? `${interior.buildingName} · Floor ${interior.floor}`
        : interior.buildingName;
    const banner = this.add.text((data.width * TILE_SIZE) / 2, 10, title, {
      fontFamily: 'Cinzel, Georgia, serif',
      fontSize: '12px',
      color: '#f4cf76',
      backgroundColor: 'rgba(13, 21, 38, 0.85)',
      padding: { x: 10, y: 3 },
      resolution: 2,
    });
    banner.setOrigin(0.5, 0);
    banner.setDepth(1100);

    for (const st of data.stations) {
      const isExit = st.action === 'exit';
      const lbl = this.add.text(
        st.tx * TILE_SIZE + 16,
        isExit ? st.ty * TILE_SIZE + 26 : st.ty * TILE_SIZE - 26,
        st.label,
        {
          fontFamily: 'DM Sans, sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: isExit ? '#f4cf76' : '#f7eedc',
          backgroundColor: isExit ? 'rgba(64, 42, 18, 0.88)' : 'rgba(13, 21, 38, 0.84)',
          padding: { x: 5, y: 2 },
          resolution: 2,
        },
      );
      lbl.setOrigin(0.5, isExit ? 0 : 1);
      lbl.setDepth(1100);
    }

    // Place resident host(s) inside homes & public buildings (supports multi-resident houses!)
    if (interior.kind !== 'ruin') {
      const pool = selectVillageSquareResidents(state.npcs, region.id);
      let hosts = interior.residentIds?.length
        ? state.npcs.filter((n) => n.alive && interior.residentIds!.includes(n.id))
        : [];
      if (hosts.length === 0) {
        const single =
          interior.kind === 'home'
            ? state.npcs.find((n) => n.alive && n.relationTag === 'Spouse')
            : (pool.find((r) => r.npc.homeLandmark.includes(interior.buildingName)) ?? pool[0])?.npc ??
              state.npcs.find((n) => n.alive && n.region === region.id && n.homeLandmark.includes(interior.buildingName)) ??
              state.npcs.find((n) => n.alive && n.region === region.id && n.isMajor);
        if (single) hosts = [single];
      }
      const offsets = [
        [2, -3],
        [-2, -3],
        [0, -4],
        [3, -1],
      ];
      hosts.slice(0, 4).forEach((host, idx) => {
        const [ox, oy] = offsets[idx % offsets.length];
        const lpcKey = getNpcSpriteKey(host);
        const hx = Math.max(2, Math.min(data.width - 3, data.spawnTx + ox));
        const hy = Math.max(4, Math.min(data.height - 2, data.spawnTy + oy));
        const px = hx * TILE_SIZE + 16;
        const py = hy * TILE_SIZE + 16;
        const sp = this.add.sprite(px, py, lpcKey, DIR_ROW.down * 9);
        sp.setOrigin(0.5, 0.88);
        const hrs = getRaceBodyScale(host.race, getLifeStage(host.age, host.race));
        sp.setScale(hrs.sx, hrs.sy);
        sp.setDepth(py);
        sp.play(`${lpcKey}_idle_down`);
        sp.setInteractive({ useHandCursor: true });
        sp.on('pointerdown', () => {
          if (!this.blockedInput) this.callbacks.onInteractNpc(host);
        });
        const statusTag = host.sim?.illness ? ' (Ill)' : state.hour >= 21 || state.hour < 6 ? ' (Home)' : '';
        const nm = this.add.text(px, py - Math.round(54 * hrs.sy), `${host.name.split(' ')[0]}${statusTag}`, {
          fontFamily: 'DM Sans, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#f9dfa0',
          backgroundColor: 'rgba(13, 21, 38, 0.86)',
          padding: { x: 5, y: 2 },
          resolution: 2,
        });
        nm.setOrigin(0.5, 1);
        nm.setDepth(1100);
        this.villageNpcs.push({
          npc: host,
          sprite: sp,
          label: nm,
          lpcKey,
          schedule: {
            lpcKey: 'npc_tamsin',
            speed: 0,
            waypoints: [{ px, py, pauseSec: 99, faceDir: 'down' }],
          },
          wpIndex: 0,
          pauseTimer: 99,
          facing: 'down',
          walking: false,
        });
      });
    }

    // Real 4-direction animated LPC player inside interiors (gender + race + aging!)
    const playerKey = getPlayerLpcKey(state.player.lifeStage, state.player.gender, state.player.race);
    this.activePlayerLpcKey = playerKey;
    this.lastPlayerStage = `${state.player.lifeStage}_${state.player.gender}_${state.player.race}`;
    const pSprite = this.add.sprite(
      data.spawnTx * TILE_SIZE + 16,
      data.spawnTy * TILE_SIZE + 16,
      playerKey,
      DIR_ROW.up * 9,
    );
    pSprite.setOrigin(0.5, 0.88);
    const ipScale = getRaceBodyScale(state.player.race, state.player.lifeStage);
    pSprite.setScale(ipScale.sx, ipScale.sy);
    this.playerFacing = 'up';
    pSprite.setDepth(pSprite.y);
    pSprite.play(`${playerKey}_idle_up`);
    this.playerLpcSprite = pSprite;

    const worldW = data.width * TILE_SIZE;
    const worldH = data.height * TILE_SIZE;
    this.cameras.main.setBounds(-160, -120, worldW + 320, worldH + 240);
    this.cameras.main.setZoom(this.responsiveZoom(true));
    this.cameras.main.centerOn(pSprite.x, pSprite.y);
    this.cameras.main.startFollow(pSprite, true, 0.16, 0.16);
    this.cameras.main.setBackgroundColor('#0d101b');
  }

  private buildExteriorScene(state: GameState, region: RegionData) {
    this.mapData = generateRegionMap(region, state.seed);

    const kinds = [
      'ground',
      'ground_alt',
      'path',
      'water',
      'wall',
      'roof',
      'tree',
      'crop',
      'bridge',
      'dock',
      'flower',
      'ruin',
    ] as const;
    for (const kind of kinds) {
      const key = `tile_${region.id}_${kind}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.addCanvas(key, drawTileCanvas(kind, region, kind.length));
    }

    for (let y = 0; y < this.mapData.height; y++) {
      for (let x = 0; x < this.mapData.width; x++) {
        const kind = this.mapData.tiles[y][x];
        const img = this.add.image(x * TILE_SIZE + 16, y * TILE_SIZE + 16, `tile_${region.id}_${kind}`);
        img.setDepth(kind === 'tree' || kind === 'roof' ? 10 : 0);
      }
    }

    for (const b of this.mapData.buildings) {
      const lbl = this.add.text(b.tx * TILE_SIZE + 16, (b.ty - 3) * TILE_SIZE + 14, b.name, {
        fontFamily: 'DM Sans, sans-serif',
        fontSize: '10px',
        color: '#f7eedc',
        backgroundColor: 'rgba(13, 21, 38, 0.78)',
        padding: { x: 5, y: 2 },
        resolution: 2,
      });
      lbl.setOrigin(0.5, 1);
      lbl.setDepth(1100);
    }

    const localNpcs = state.npcs
      .filter((n) => n.alive && n.region === region.id)
      .sort((a, b) => Number(b.isMajor) - Number(a.isMajor))
      .slice(0, 14);
    const usedTiles = new Set<string>([`${this.mapData.spawnTx}_${this.mapData.spawnTy}`]);

    for (const npc of localNpcs) {
      const key = `npc_${npc.id}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      const threadColor = threadsJson.elements.find((e) => e.id === npc.threadElement)?.color;
      this.textures.addCanvas(
        key,
        drawCharacterSprite({
          skinTone: npc.skinTone,
          hairColor: npc.hairColor,
          outfitColor: npc.outfitColor,
          stage: getLifeStage(npc.age, npc.race),
          race: npc.race,
          hasThreadGlow: threadColor,
        }),
      );
      let nx = npc.tx;
      let ny = npc.ty;
      for (let attempt = 0; attempt < 16; attempt++) {
        const free =
          !this.mapData.collidable[ny]?.[nx] &&
          !usedTiles.has(`${nx}_${ny}`) &&
          !usedTiles.has(`${nx - 1}_${ny}`) &&
          !usedTiles.has(`${nx + 1}_${ny}`);
        if (free) break;
        nx = Math.max(8, Math.min(this.mapData.width - 6, npc.tx + ((attempt % 5) - 2) * 2));
        ny = Math.max(8, Math.min(this.mapData.height - 5, npc.ty + (Math.floor(attempt / 5) - 1) * 2));
      }
      usedTiles.add(`${nx}_${ny}`);

      const sp = this.add.image(nx * TILE_SIZE + 16, ny * TILE_SIZE + 16, key);
      sp.setDepth(120 + ny);
      sp.setInteractive({ useHandCursor: true });
      sp.on('pointerdown', () => {
        if (!this.blockedInput) this.callbacks.onInteractNpc(npc);
      });

      const shortMajor =
        npc.name.startsWith('Dr. ') || npc.name.startsWith('Sister ') || npc.name.startsWith('Reeve ')
          ? npc.name.split(' ').slice(0, 2).join(' ')
          : npc.name.split(' ')[0];
      const nameText = this.add.text(
        sp.x,
        sp.y - 22,
        npc.isMajor ? shortMajor : npc.job.charAt(0).toUpperCase() + npc.job.slice(1),
        {
          fontFamily: 'DM Sans, sans-serif',
          fontSize: npc.isMajor ? '10px' : '9px',
          color: npc.isMajor ? '#f7d781' : '#dcd6c8',
          backgroundColor: 'rgba(13, 21, 38, 0.68)',
          padding: { x: 4, y: 1 },
          resolution: 2,
        },
      );
      nameText.setOrigin(0.5, 1);
      nameText.setDepth(1100);

      this.legacyNpcs.push({
        npc,
        sprite: sp,
        label: nameText,
        baseTx: nx,
        baseTy: ny,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.ensureLegacyPlayerTexture(state);
    const px = (state.player.tx || this.mapData.spawnTx) * TILE_SIZE + 16;
    const py = (state.player.ty || this.mapData.spawnTy) * TILE_SIZE + 16;
    this.playerSprite = this.add.image(px, py, 'player_sprite');
    this.playerSprite.setDepth(200);

    const worldW = this.mapData.width * TILE_SIZE;
    const worldH = this.mapData.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setZoom(1.45);
    this.cameras.main.startFollow(this.playerSprite, true, 0.14, 0.14);
    this.cameras.main.setBackgroundColor(region.palette.groundAlt);
  }

  private ensureLegacyPlayerTexture(state: GameState) {
    const sig = `${state.player.lifeStage}_${state.player.race}_${state.player.outfitColor}_${state.player.skinTone}`;
    if (sig === this.lastPlayerStage && this.textures.exists('player_sprite')) return;
    this.lastPlayerStage = sig;
    if (this.textures.exists('player_sprite')) this.textures.remove('player_sprite');
    this.textures.addCanvas(
      'player_sprite',
      drawCharacterSprite({
        skinTone: state.player.skinTone,
        hairColor: state.player.hairColor,
        outfitColor: state.player.outfitColor,
        stage: state.player.lifeStage,
        race: state.player.race,
        isPlayer: true,
      }),
    );
    if (this.playerSprite) {
      this.playerSprite.setTexture('player_sprite');
    }
  }

  private syncPlayerLpcAppearance(state: GameState) {
    if (!this.playerLpcSprite) return;
    const desiredKey = getPlayerLpcKey(state.player.lifeStage, state.player.gender, state.player.race);
    const sig = `${state.player.lifeStage}_${state.player.gender}_${state.player.race}`;
    if (desiredKey !== this.activePlayerLpcKey || this.lastPlayerStage !== sig) {
      this.activePlayerLpcKey = desiredKey;
      this.lastPlayerStage = sig;
      this.playerLpcSprite.setTexture(desiredKey, DIR_ROW[this.playerFacing] * 9);
      this.playerLpcSprite.play(`${desiredKey}_idle_${this.playerFacing}`);
    }
    const stoop = isStoopedStage(state.player.lifeStage);
    const sc = getRaceBodyScale(state.player.race, state.player.lifeStage);
    this.playerLpcSprite.setScale(sc.sx, sc.sy);
    this.playerLpcSprite.setAngle(
      stoop ? (this.playerFacing === 'left' ? -3.5 : this.playerFacing === 'right' ? 3.5 : 0) : 0,
    );
  }

  private updateLightingAndLamps(state: GameState, time: number) {
    if (this.interiorData) {
      this.lightingOverlay.setFillStyle(this.interiorData.ambientTint, this.interiorData.ambientAlpha);
      return;
    }

    const hour = state.hour;
    let tint = 0x0b1024;
    let alpha = 0;
    let lampAlpha = 0;
    let lampsLit = false;

    if (hour < 6 || hour >= 20) {
      alpha = 0.44;
      tint = 0x0d1533;
      lampAlpha = 0.85;
      lampsLit = true;
    } else if (hour >= 17) {
      const t = (hour - 17) / 3;
      alpha = 0.14 + t * 0.28;
      tint = hour >= 18.5 ? 0x1a1738 : 0x5c2e1c;
      lampAlpha = 0.35 + t * 0.5;
      lampsLit = true;
    } else if (hour < 7.5) {
      const t = 1 - (hour - 6) / 1.5;
      alpha = Math.max(0, t * 0.22);
      tint = 0x452d26;
      lampAlpha = Math.max(0, t * 0.45);
      lampsLit = t > 0.25;
    } else if (state.weather === 'Storm') {
      alpha = 0.26;
      tint = 0x1b263b;
      lampAlpha = 0.55;
      lampsLit = true;
    } else if (state.weather === 'Overcast' || state.weather === 'Rain') {
      alpha = 0.13;
      tint = 0x1f2d3a;
      lampAlpha = 0.2;
      lampsLit = true;
    } else if (state.weather === 'Threadfall') {
      alpha = 0.16;
      tint = 0x2f1d45;
      lampAlpha = 0.45;
      lampsLit = true;
    }

    this.lightingOverlay.setFillStyle(tint, alpha);

    for (const lamp of this.lampSprites) {
      const desired = lampsLit ? 'lamp_lit' : 'lamp_off';
      if (lamp.texture.key !== desired && this.textures.exists(desired)) {
        lamp.setTexture(desired);
      }
    }

    const flicker = 0.94 + Math.sin(time * 0.006) * 0.06;
    for (const g of this.lampGlows) {
      const a = g.isFire ? Math.max(0.28, lampAlpha * 0.95) * flicker : lampAlpha * flicker;
      g.sprite.setAlpha(a);
      g.sprite.setScale(g.baseScale * (g.isFire ? 0.96 + Math.sin(time * 0.011) * 0.07 : 1));
    }
  }

  private facingToward(dx: number, dy: number): FacingDir {
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx < 0 ? 'left' : 'right';
    }
    return dy < 0 ? 'up' : 'down';
  }

  public update(time: number, rawDt: number) {
    const dt = Math.min(rawDt / 1000, 0.05);
    const state = this.stateRef();
    if (!state) return;

    this.rebuildIfNeeded(false);

    const activePlayer = this.playerLpcSprite ?? this.playerSprite;
    if (!activePlayer) return;

    const isVillage = this.villageLayout !== null && !this.interiorData;
    const activeCollidable = this.interiorData
      ? this.interiorData.collidable
      : this.villageLayout
        ? this.villageLayout.collidable
        : this.mapData.collidable;
    const activeW = this.interiorData
      ? this.interiorData.width
      : this.villageLayout
        ? this.villageLayout.width
        : this.mapData.width;
    const activeH = this.interiorData
      ? this.interiorData.height
      : this.villageLayout
        ? this.villageLayout.height
        : this.mapData.height;

    this.updateLightingAndLamps(state, time);

    // Ambient weather particles
    const pColor = this.interiorData
      ? this.interiorData.interior.kind === 'ruin'
        ? 0xc896ff
        : 0xffd27a
      : state.weather === 'Rain' || state.weather === 'Storm'
        ? 0x8ecae6
        : state.weather === 'Snow'
          ? 0xf0f6fa
          : state.weather === 'Sandstorm'
            ? 0xe9b872
            : state.weather === 'Threadfall'
              ? 0xd6b0ff
              : 0xf4cf76;
    const speedMult = this.interiorData
      ? 0.35
      : state.weather === 'Storm' || state.weather === 'Rain'
        ? 3.2
        : state.weather === 'Sandstorm'
          ? 2.8
          : 0.7;
    for (const p of this.particles) {
      p.rect.fillColor = pColor;
      p.rect.x += p.vx * dt * speedMult;
      p.rect.y += (this.interiorData ? -Math.abs(p.vy) : p.vy) * dt * speedMult;
      if (p.rect.y > activeH * TILE_SIZE) p.rect.y = 0;
      if (p.rect.y < 0) p.rect.y = activeH * TILE_SIZE;
      if (p.rect.x < 0) p.rect.x = activeW * TILE_SIZE;
      if (p.rect.x > activeW * TILE_SIZE) p.rect.x = 0;
      p.rect.setSize(
        this.interiorData ? 2 : 3,
        this.interiorData ? 2 : state.weather === 'Rain' ? 10 : 4,
      );
      p.rect.alpha = this.interiorData ? 0.28 : state.weather === 'Clear' ? 0.16 : p.alpha;
    }

    // Update NPC animations & movement
    if (isVillage) {
      const isNight = state.hour >= 21 || state.hour < 6;
      const isStorm = state.weather === 'Storm';
      for (const item of this.villageNpcs) {
        const isGuard = item.npc.job === 'guard' || item.npc.job === 'soldier';
        const liveNpc = state.npcs.find((n) => n.id === item.npc.id) ?? item.npc;
        const tuckedIndoors =
          !this.interiorData &&
          (!liveNpc.alive || (!isGuard && (Boolean(liveNpc.sim?.illness) || isNight || isStorm)));
        item.sprite.setVisible(!tuckedIndoors);
        if (tuckedIndoors) {
          item.label.setVisible(false);
          continue;
        }
        const distToPlayer = Math.hypot(
          item.sprite.x - activePlayer.x,
          item.sprite.y - activePlayer.y,
        );

        // If player is close, NPC pauses politely and faces player!
        if (distToPlayer < 48) {
          const dir = this.facingToward(activePlayer.x - item.sprite.x, activePlayer.y - item.sprite.y);
          if (item.walking || item.facing !== dir) {
            item.walking = false;
            item.facing = dir;
            item.sprite.play(`${item.lpcKey}_idle_${dir}`);
          }
        } else if (item.pauseTimer > 0) {
          item.pauseTimer -= dt;
          if (item.walking) {
            item.walking = false;
            item.sprite.play(`${item.lpcKey}_idle_${item.facing}`);
          }
        } else {
          const wp = item.schedule.waypoints[item.wpIndex];
          const ddx = wp.px - item.sprite.x;
          const ddy = wp.py - item.sprite.y;
          const dist = Math.hypot(ddx, ddy);
          if (dist < 4) {
            item.sprite.x = wp.px;
            item.sprite.y = wp.py;
            item.pauseTimer = wp.pauseSec;
            item.facing = wp.faceDir;
            item.walking = false;
            item.sprite.play(`${item.lpcKey}_idle_${wp.faceDir}`);
            item.wpIndex = (item.wpIndex + 1) % item.schedule.waypoints.length;
          } else {
            const step = Math.min(dist, item.schedule.speed * dt);
            item.sprite.x += (ddx / dist) * step;
            item.sprite.y += (ddy / dist) * step;
            const dir = this.facingToward(ddx, ddy);
            if (!item.walking || item.facing !== dir) {
              item.walking = true;
              item.facing = dir;
              item.sprite.play(`${item.lpcKey}_walk_${dir}`);
            }
          }
        }

        if (item.schedule.stoop) {
          item.sprite.setAngle(item.facing === 'left' ? -3.5 : item.facing === 'right' ? 3.5 : 0);
        }

        item.sprite.setDepth(item.sprite.y);
        item.label.x = item.sprite.x;
        item.label.y = item.sprite.y - (item.schedule.isChild ? 44 : 58);
      }
    } else {
      for (const item of this.legacyNpcs) {
        const wobble = this.interiorData
          ? Math.sin(time * 0.001 + item.phase) * 4
          : Math.sin(time * 0.0012 + item.phase) * 14;
        const nx = item.baseTx * TILE_SIZE + 16 + wobble;
        const ny =
          item.baseTy * TILE_SIZE +
          16 +
          (this.interiorData ? 0 : Math.cos(time * 0.0008 + item.phase) * 4);
        item.sprite.x = nx;
        item.sprite.y = ny;
        item.sprite.setDepth(120 + ny / TILE_SIZE);
        item.label.x = nx;
        item.label.y = ny - 22;
      }
    }

    // Update player appearance (handles live aging in both exteriors & interiors!)
    if (this.playerLpcSprite) {
      this.syncPlayerLpcAppearance(state);
    } else {
      this.ensureLegacyPlayerTexture(state);
    }

    if (this.blockedInput) {
      if (this.playerLpcSprite) {
        const idleKey = `${this.activePlayerLpcKey}_idle_${this.playerFacing}`;
        if (this.playerLpcSprite.anims.currentAnim?.key !== idleKey) {
          this.playerLpcSprite.play(idleKey);
        }
      }
      return;
    }

    // Player movement (keyboard + mobile virtual D-pad!)
    let dx = this.virtualDx;
    let dy = this.virtualDy;
    if (this.cursors.left.isDown || this.wasd.A.isDown) dx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) dx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) dy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      const speed = this.interiorData
        ? 115
        : state.player.activeTransport === 'horse'
          ? 175
          : state.player.activeTransport === 'cart'
            ? 125
            : isVillage
              ? 142
              : 132;
      const nextX = activePlayer.x + dx * speed * dt;
      const nextY = activePlayer.y + dy * speed * dt;

      const isBlocked = (px: number, py: number) => {
        const txL = Math.floor((px - 6) / TILE_SIZE);
        const txR = Math.floor((px + 6) / TILE_SIZE);
        const ty = Math.floor(py / TILE_SIZE);
        return Boolean(activeCollidable[ty]?.[txL] || activeCollidable[ty]?.[txR]);
      };

      if (!isBlocked(nextX, activePlayer.y)) {
        activePlayer.x = nextX;
      }
      if (!isBlocked(activePlayer.x, nextY)) {
        activePlayer.y = nextY;
      }

      if (this.playerLpcSprite) {
        const dir = this.facingToward(dx, dy);
        this.playerFacing = dir;
        const walkKey = `${this.activePlayerLpcKey}_walk_${dir}`;
        if (this.playerLpcSprite.anims.currentAnim?.key !== walkKey) {
          this.playerLpcSprite.play(walkKey);
        }
      } else if (this.playerSprite) {
        this.walkDist += speed * dt;
        this.playerSprite.setScale(1, 1 + Math.sin(this.walkDist * 0.16) * 0.06);
      }

      this.stepTimer += dt;
      if (this.stepTimer > 0.34) {
        this.stepTimer = 0;
        soundEngine.playSfx('step');
        if (!this.interiorData) {
          this.callbacks.onMovePlayerTile(
            Math.floor(activePlayer.x / TILE_SIZE),
            Math.floor(activePlayer.y / TILE_SIZE),
          );
        }
      }
    } else {
      if (this.playerLpcSprite) {
        const idleKey = `${this.activePlayerLpcKey}_idle_${this.playerFacing}`;
        if (this.playerLpcSprite.anims.currentAnim?.key !== idleKey) {
          this.playerLpcSprite.play(idleKey);
        }
      } else if (this.playerSprite) {
        this.playerSprite.setScale(1, 1);
      }
    }

    if (this.playerLpcSprite) {
      activePlayer.setDepth(activePlayer.y);
    } else {
      activePlayer.setDepth(125 + activePlayer.y / TILE_SIZE);
    }

    // Proximity checks + SHARP name text shown ONLY for the closest nearby NPC!
    let closestNpc: NPCData | null = null;
    let closestNpcDist = this.villageNpcs.length > 0 ? 66 : 56;
    let closestLabelNpc: VillageNpcRuntime | null = null;
    let closestLabelDist = 104;

    if (this.villageNpcs.length > 0) {
      for (const item of this.villageNpcs) {
        const d = Math.hypot(item.sprite.x - activePlayer.x, item.sprite.y - activePlayer.y);
        item.label.setAlpha(0);
        if (d < closestLabelDist) {
          closestLabelDist = d;
          closestLabelNpc = item;
        }
        if (d < closestNpcDist) {
          closestNpcDist = d;
          closestNpc = item.npc;
        }
      }
      if (closestLabelNpc) {
        closestLabelNpc.label.setAlpha(1);
      }
    } else {
      for (const item of this.legacyNpcs) {
        const d = Math.hypot(item.sprite.x - activePlayer.x, item.sprite.y - activePlayer.y);
        if (d < closestNpcDist) {
          closestNpcDist = d;
          closestNpc = item.npc;
        }
      }
    }

    let closestStation: InteriorStation | null = null;
    let closestBuilding: { id: string; name: string; kind: string; tx: number; ty: number } | null =
      null;

    if (this.interiorData && !closestNpc) {
      let best = 52;
      for (const st of this.interiorData.stations) {
        const sx = st.tx * TILE_SIZE + 16;
        const sy = st.ty * TILE_SIZE + 16;
        const d = Math.hypot(sx - activePlayer.x, sy - activePlayer.y);
        if (d < best) {
          best = d;
          closestStation = st;
        }
      }
    } else if (isVillage && this.villageLayout) {
      let best = 66;
      const ownsHere = state.player.properties.some((p) => p.region === this.region.id);
      for (const { b, label } of this.villageBuildingLabels) {
        const bx = b.tx * TILE_SIZE + 16;
        const by = b.ty * TILE_SIZE + 16;
        const d = Math.hypot(bx - activePlayer.x, by - activePlayer.y);
        const isSale = b.kind === 'home_sale';
        if (isSale) {
          const wantText = ownsHere ? 'Your Home' : 'Cottage For Sale · 180g';
          if (label.text !== wantText) {
            label.setText(wantText);
            label.setColor(ownsHere ? '#9ef0b8' : '#ffe08a');
          }
          label.setAlpha(1);
        } else {
          // Show building plaque only when player walks near its doorway/front!
          const nearFront = Math.hypot(b.px - activePlayer.x, b.py - activePlayer.y) <= 130 || d <= 112;
          label.setAlpha(nearFront ? 1 : 0);
        }
        if (!closestNpc && d < best) {
          best = d;
          closestBuilding = b;
        }
      }
    } else if (!this.interiorData && !closestNpc) {
      let best = 54;
      for (const b of this.mapData.buildings) {
        const bx = b.tx * TILE_SIZE + 16;
        const by = b.ty * TILE_SIZE + 16;
        const d = Math.hypot(bx - activePlayer.x, by - activePlayer.y);
        if (d < best) {
          best = d;
          closestBuilding = b;
        }
      }
    }

    const ownsHere = state.player.properties.some((p) => p.region === this.region.id);
    const hint = closestNpc
      ? `E · Talk to ${closestNpc.name} (${closestNpc.job})`
      : closestStation
        ? closestStation.hint
        : closestBuilding
          ? closestBuilding.kind === 'home_sale'
            ? ownsHere
              ? 'E · Enter Your Home'
              : `E · Buy Cottage (180g)`
            : `E · Enter ${closestBuilding.name}`
          : null;
    if (hint !== this.lastHint) {
      this.lastHint = hint;
      this.callbacks.onHintChange(hint);
    }

    const wantsInteract = this.interactQueued || Phaser.Input.Keyboard.JustDown(this.wasd.E);
    if (wantsInteract) {
      this.interactQueued = false;
      if (closestNpc) {
        soundEngine.playSfx('click');
        this.callbacks.onInteractNpc(closestNpc);
      } else if (closestStation) {
        soundEngine.playSfx('click');
        this.callbacks.onInteractStation(closestStation);
      } else if (closestBuilding) {
        soundEngine.playSfx('click');
        this.callbacks.onInteractBuilding(closestBuilding);
      }
    }
  }
}

export class PhaserWorldController {
  private game: Phaser.Game;
  private scene: AevumScene;

  constructor(container: HTMLElement, getState: () => GameState | null, callbacks: WorldCallbacks) {
    this.scene = new AevumScene(getState, callbacks);
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: container,
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight,
      pixelArt: true,
      roundPixels: true,
      backgroundColor: '#0d1526',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [this.scene],
      banner: false,
      audio: { noAudio: true },
    });
  }

  public setBlocked(blocked: boolean) {
    this.scene.setInputBlocked(blocked);
  }

  public syncScene() {
    if (this.scene.sys?.isActive()) {
      this.scene.rebuildIfNeeded(false);
    }
  }

  public setVirtualMove(dx: number, dy: number) {
    this.scene.setVirtualMove(dx, dy);
  }

  public triggerInteract() {
    this.scene.triggerInteract();
  }

  public destroy() {
    soundEngine.stopMusic();
    this.game.destroy(true);
  }
}
