(function () {
  'use strict';

  /**
   * Ultra-Realistic Natural Ancient Sakura Tree Bastion ("Natural Sakura Attalaya") — Core Module
   * ----------------------------------------------------------------------------------------------
   * Holds world layout, physics/collision, rope climbing, and top-level render orchestration.
   * Rendering & sprite modules are split into focused companion files:
   *   - sakura_bastion_sprites.js          (shared constants, helpers & offscreen sprite bakers)
   *   - sakura_bastion_crimson_pond.js     (Crimson Slope pond, Taiko-bashi bridge & bridge lanterns)
   *   - sakura_bastion_highland_terrain.js (highland ground chunks, Alpine lake, Edanda & foliage)
   *   - sakura_bastion_structures.js       (Pagoda fallback, Torii gates, Toro & Chochin lanterns)
   *   - sakura_bastion_attalaya.js         (Attalaya treehouse architecture, ropes, trunks & traps)
   */

  const {
    TOWER_X1, TOWER_X2, TOWER_W, BASE_Y, SUMMIT_Y,
    CRIMSON_START_X, NIGHT_JUNGLE_START_X, PAGODA_CX, PAGODA_GROUND_Y, UPPER_END_X,
    CRIMSON_POND, AREA10_SPANS,
    LAKE_X1, LAKE_X2, LAKE_WATER_Y, LAKE_BED_Y, BRIDGE_X1, BRIDGE_X2,
    clamp, makeRng, smootherstep,
    bakeSakuraCluster, bakeGreenFoliageCluster, bakeNaturalBranchLedge,
    bakeHighlandSakuraTree, bakeCrimsonCluster, bakeCrimsonSakuraTree
  } = window.SakuraBastionCore;

  class SakuraTimberBastion {
    constructor() {
      this.towerX1 = TOWER_X1;
      this.towerX2 = TOWER_X2;
      this.baseY = BASE_Y;
      this.summitY = SUMMIT_Y;
      this.upperEndX = UPPER_END_X;

      this.ledgeSprites = Object.create(null);
      this.canopySprites = [
        bakeSakuraCluster(78, 9101),
        bakeSakuraCluster(64, 9203),
        bakeSakuraCluster(90, 9307),
        bakeSakuraCluster(56, 9411)
      ];
      this.greenSprites = [
        bakeGreenFoliageCluster(54, 6101),
        bakeGreenFoliageCluster(42, 6207),
        bakeGreenFoliageCluster(66, 6313)
      ];
      this.highlandTrees = [
        bakeHighlandSakuraTree(4101),
        bakeHighlandSakuraTree(4207)
      ];
      this.crimsonSakuraTrees = [
        bakeCrimsonSakuraTree(8101, 0),
        bakeCrimsonSakuraTree(8207, 1),
        bakeCrimsonSakuraTree(8313, 2)
      ];

      // -----------------------------------------------------------------------
      // 15 ALTERNATING ZIG-ZAG NATURAL BRANCH-DECK LEDGES (Same fast rhythm!)
      // -----------------------------------------------------------------------
      this.ledges = [];
      const tiers = 14;
      const stepY = (BASE_Y - SUMMIT_Y) / tiers; // ~87.1px per tier (Kael jump apex = 124px!)
      for (let i = 1; i <= tiers; i++) {
        const y = Math.round(BASE_Y - i * stepY);
        const onRight = (i % 2 === 1);
        const w = i === tiers ? (TOWER_W - 12) : (210 + (i % 3) * 24);
        let x1;
        if (i === tiers) {
          // Full-width Summit Treehouse Deck spanning ALL 3 ropes right into the Cloudline Highland!
          x1 = TOWER_X1 + 22;
        } else if (onRight) {
          x1 = TOWER_X2 - w - 34 - ((i * 19) % 36);
        } else {
          x1 = TOWER_X1 + 34 + ((i * 23) % 42);
        }
        this.ledges.push({
          id: `bastion-ledge-${i}`,
          tier: i,
          x1,
          x2: x1 + w,
          w,
          y
        });
      }

      // Starter natural branch-step right at the mossy Sakura tree entrance
      this.ledges.unshift({
        id: 'bastion-ledge-0',
        tier: 0,
        x1: TOWER_X1 + 26,
        x2: TOWER_X1 + 226,
        w: 200,
        y: BASE_Y - 76
      });

      // -----------------------------------------------------------------------
      // CLIMBABLE SWINGING HEMP ROPES (3 ropes — all reach cleanly to the Summit!)
      // -----------------------------------------------------------------------
      this.climbingRopes = [
        { id: 'rope-left',  x: TOWER_X1 + 128, topY: SUMMIT_Y - 12, botY: BASE_Y - 14, angle: 0, angVel: 0, gripY: BASE_Y - 14, phase: 0.4 },
        { id: 'rope-mid',   x: TOWER_X1 + 360, topY: SUMMIT_Y - 12, botY: BASE_Y - 18, angle: 0, angVel: 0, gripY: BASE_Y - 18, phase: 1.5 },
        { id: 'rope-right', x: TOWER_X2 - 128, topY: SUMMIT_Y - 12, botY: BASE_Y - 14, angle: 0, angVel: 0, gripY: BASE_Y - 14, phase: 2.6 }
      ];
      this.activeRope = null;
      this.nearRope = null;
      this.lastRopeId = null;
      this.sameRopeCooldown = 0;
      this.ropeCooldown = 0;
      this.climbPhase = 0;
      this.climbSpeedRatio = 0;

      // -----------------------------------------------------------------------
      // ORGANIC BACKGROUND BRANCHES & BLOSSOM CLUSTERS (Pre-computed layout!)
      // -----------------------------------------------------------------------
      const rng = makeRng(77409);
      this.archBranches = [];
      for (let wy = BASE_Y - 170; wy >= SUMMIT_Y + 30; wy -= 145) {
        const dir = ((Math.round(wy) % 2) === 0) ? 1 : -1;
        this.archBranches.push({
          y1: wy + (rng() - 0.5) * 24,
          y2: wy - 40 + (rng() - 0.5) * 34,
          sag: (rng() - 0.35) * 58,
          thick: 16 + rng() * 14,
          dir,
          hasLantern: rng() < 0.45,
          lanternT: 0.25 + rng() * 0.5
        });
      }

      this.canopyClusters = [];
      for (let wy = BASE_Y - 190; wy >= SUMMIT_Y - 120; wy -= 135) {
        // Outer left blossoming Sakura boughs
        this.canopyClusters.push({
          x: TOWER_X1 - 22 - rng() * 48,
          y: wy + (rng() - 0.5) * 36,
          spriteIdx: Math.floor(rng() * this.canopySprites.length),
          swayPhase: rng() * Math.PI * 2
        });
        // Outer right blossoming Sakura boughs
        this.canopyClusters.push({
          x: TOWER_X2 + 18 + rng() * 46,
          y: wy - 35 + (rng() - 0.5) * 36,
          spriteIdx: Math.floor(rng() * this.canopySprites.length),
          swayPhase: rng() * Math.PI * 2
        });
        // Occasional soft inner-background blossom puffs behind the climbing path
        if (rng() < 0.55) {
          this.canopyClusters.push({
            x: TOWER_X1 + 140 + rng() * (TOWER_W - 280),
            y: wy + (rng() - 0.5) * 30,
            spriteIdx: 1 + Math.floor(rng() * 2),
            swayPhase: rng() * Math.PI * 2
          });
        }
      }

      // Natural Emerald-Green Mountain Foliage Clusters tucked organically in the middle of the Attalaya!
      this.greenClusters = [];
      for (let wy = BASE_Y - 120; wy >= SUMMIT_Y - 60; wy -= 115) {
        this.greenClusters.push({
          x: TOWER_X1 + 95 + rng() * (TOWER_W - 190),
          y: wy + (rng() - 0.5) * 34,
          spriteIdx: Math.floor(rng() * this.greenSprites.length),
          swayPhase: rng() * Math.PI * 2
        });
        if (rng() < 0.55) {
          this.greenClusters.push({
            x: TOWER_X1 + (rng() < 0.5 ? 24 : TOWER_W - 24) + (rng() - 0.5) * 40,
            y: wy - 28 + (rng() - 0.5) * 24,
            spriteIdx: Math.floor(rng() * this.greenSprites.length),
            swayPhase: rng() * Math.PI * 2
          });
        }
      }

      // Lush hanging mountain vines & flowering Sakura creepers ("Gas Wal") draping the Attalaya!
      this.hangingVines = [];
      for (let i = 0; i < 38; i++) {
        this.hangingVines.push({
          x: TOWER_X1 + 26 + rng() * (TOWER_W - 52),
          y: SUMMIT_Y - 90 + rng() * (BASE_Y - SUMMIT_Y - 60),
          len: 64 + rng() * 110,
          phase: rng() * Math.PI * 2,
          hasFlowers: rng() < 0.62,
          thick: 1.8 + rng() * 1.4
        });
      }

      // Warm golden fireflies drifting softly around the glowing lanterns inside the Attalaya
      this.fireflies = [];
      for (let i = 0; i < 30; i++) {
        this.fireflies.push({
          x: TOWER_X1 + 40 + rng() * (TOWER_W - 80),
          y: SUMMIT_Y - 120 + rng() * (BASE_Y - SUMMIT_Y + 80),
          phase: rng() * Math.PI * 2,
          speed: 0.9 + rng() * 1.2,
          r: 1.8 + rng() * 1.9
        });
      }

      // Unique Sakura Attalaya Architectural Lookouts (Curved Japanese Pagoda Eave Alcoves & Shoji Windows!)
      this.attalayaLookouts = [
        { x: TOWER_X1 + 78,  y: BASE_Y - 298, side: -1, phase: 0.4 },
        { x: TOWER_X2 - 78,  y: BASE_Y - 635, side: 1,  phase: 1.9 },
        { x: TOWER_X1 + 82,  y: BASE_Y - 965, side: -1, phase: 3.3 }
      ];

      // Translucent Sakura-Glass Fūrin Wind-Chimes & Fluttering Pink Tanzaku Wish Strips on arched boughs!
      this.attalayaChimes = [];
      for (let i = 0; i < this.archBranches.length; i++) {
        const br = this.archBranches[i];
        this.attalayaChimes.push({
          branchIdx: i,
          t: i % 2 === 0 ? 0.50 : 0.44,
          phase: rng() * Math.PI * 2,
          tintPink: i % 2 === 0
        });
      }

      // Magical Spiraling Vertical Sakura Petal Updraft rising gently up the Attalaya toward the clouds!
      this.attalayaPetals = [];
      for (let i = 0; i < 38; i++) {
        this.attalayaPetals.push({
          x: TOWER_X1 + 36 + rng() * (TOWER_W - 72),
          yOff: rng(),
          riseSpeed: 28 + rng() * 34,
          swayAmp: 16 + rng() * 26,
          phase: rng() * Math.PI * 2,
          r: 2.8 + rng() * 2.6,
          light: rng() < 0.45,
          isGoldMote: rng() < 0.24
        });
      }

      // -----------------------------------------------------------------------
      // AREA 8 CLOUDLINE HIGHLAND — FULL LOWER-WORLD QUALITY TREES, BUSHES, FLOWERS & SOIL STRATA!
      // -----------------------------------------------------------------------
      this.forestRef = null;
      const ultraTreeIds = [
        'tree-somei-yoshino', 'tree-shidare', 'tree-yaezakura', 'tree-yamazakura',
        'tree-spirit-sakura', 'tree-garden-gnarled', 'tree-twin-trunk'
      ];
      this.highlandTreeLayout = [];
      let utIdx = 0;
      for (let tx = TOWER_X2 + 210; tx < UPPER_END_X - 110; tx += 340 + Math.round(rng() * 95)) {
        if (tx > LAKE_X1 - 95 && tx < LAKE_X2 + 95) continue;
        if (tx > CRIMSON_POND.x1 - 24 && tx < CRIMSON_POND.x2 + 24) continue;
        // Reserve clear vistas around Elara's Rescue Tree (20240..21280), Pagoda Courtyard (26880..28360),
        // and keep the Waterwheel Mill-House hero silhouette crisp (28760..29520)!
        if (tx > 20240 && tx < 21280) continue;
        if (tx > 26880 && tx < 28360) continue;
        if (tx > 28760 && tx < 29520) continue;
        const isNightJungle = tx >= NIGHT_JUNGLE_START_X;
        const isCrimsonZone = !isNightJungle && tx >= CRIMSON_START_X;
        this.highlandTreeLayout.push({
          x: tx,
          ultraId: ultraTreeIds[utIdx++ % ultraTreeIds.length],
          isCrimson: isCrimsonZone,
          isNightJungle,
          useNormalForestTree: isNightJungle && (utIdx % 3 !== 0), // 2:1 mix of REAL developed normal Japanese jungle trees & Ultra Sakura trees!
          greenIdx: utIdx % 8,
          crimsonVariant: utIdx % 3,
          scale: isNightJungle ? (0.86 + rng() * 0.22) : (isCrimsonZone ? (0.90 + rng() * 0.24) : (0.86 + rng() * 0.24)),
          flip: rng() < 0.5 ? 1 : -1,
          hasLanterns: rng() < (isCrimsonZone ? 0.55 : 0.65)
        });
      }
      // Guarantee a grand blossoming Sakura tree framing the far lakeside shore!
      this.highlandTreeLayout.push({
        x: LAKE_X2 + 165,
        ultraId: 'tree-somei-yoshino',
        scale: 1.06,
        flip: -1,
        hasLanterns: true
      });
      // Hand-framed real developed Japanese Forest Trees flanking the Moonlit Waterwheel Mill-House
      // (leaving x = 28640 clear for the standalone Hero Wide-Spreading Ancient Moonlit Sakura Tree!)
      this.highlandTreeLayout.push(
        { x: 28445, ultraId: 'tree-shidare', isCrimson: false, isNightJungle: true, useNormalForestTree: true, greenIdx: 0, scale: 0.92, flip: 1, hasLanterns: true },
        { x: 29605, ultraId: 'tree-cliffside', isCrimson: false, isNightJungle: true, useNormalForestTree: true, greenIdx: 3, scale: 0.92, flip: 1, hasLanterns: true }
      );

      // Dense flowering emerald bushes along the upper highland ground (skipping lake water!)
      this.highlandBushes = [];
      for (let bx = TOWER_X2 + 95; bx < UPPER_END_X - 90; bx += 155 + Math.round(rng() * 125)) {
        if (bx > LAKE_X1 - 36 && bx < LAKE_X2 + 36) continue;
        if (bx > CRIMSON_POND.x1 - 24 && bx < CRIMSON_POND.x2 + 24) continue;
        if (Math.abs(bx - 20790) < 230) continue;
        if (bx > 26980 && bx < 28220) continue;
        this.highlandBushes.push({
          x: bx,
          w: 62 + Math.round(rng() * 44),
          h: 36 + Math.round(rng() * 22),
          hasBlossoms: rng() < 0.78,
          phase: rng() * Math.PI * 2,
          seed: Math.floor(rng() * 10000)
        });
      }

      // All 10 natural Sakura flower varieties scattered in pockets across the upper highland!
      const flowerIds = [
        'sakura-somei-yoshino', 'sakura-yae-zakura', 'sakura-shidare', 'sakura-shiba-zakura',
        'sakura-yama-zakura', 'sakura-ukon-zakura', 'sakura-shrine-stone', 'sakura-kawazu',
        'sakura-kohigan', 'sakura-oyamazakura'
      ];
      this.highlandFlowers = [];
      let fIdx = 0;
      for (let fx = TOWER_X2 + 75; fx < UPPER_END_X - 80; fx += 98 + Math.round(rng() * 72)) {
        if (fx > LAKE_X1 - 24 && fx < LAKE_X2 + 24) continue;
        if (fx > CRIMSON_POND.x1 - 24 && fx < CRIMSON_POND.x2 + 24) continue;
        this.highlandFlowers.push({
          x: fx,
          id: flowerIds[fIdx++ % flowerIds.length],
          scale: 0.44 + rng() * 0.14,
          isFront: (fIdx % 3 === 0),
          phase: rng() * Math.PI * 2
        });
      }

      // Scattered mossy trail stones & embedded cliff boulders/roots in soil cutaway
      this.highlandStones = [];
      for (let sx = TOWER_X2 + 120; sx < UPPER_END_X - 90; sx += 145 + Math.round(rng() * 120)) {
        if (sx > LAKE_X1 - 28 && sx < LAKE_X2 + 28) continue;
        if (sx > CRIMSON_POND.x1 - 24 && sx < CRIMSON_POND.x2 + 24) continue;
        const stones = [];
        const cnt = 2 + Math.floor(rng() * 3);
        for (let k = 0; k < cnt; k++) {
          stones.push({
            dx: (rng() - 0.5) * 42,
            dy: (rng() - 0.3) * 5,
            rx: 4.5 + rng() * 6.5,
            ry: 2.6 + rng() * 3.8,
            moss: rng() < 0.6
          });
        }
        this.highlandStones.push({ x: sx, stones });
      }

      // Alpine Lake Koi Fish, Floating Lily Pads, Submerged Pebbles, Underwater Grass & Dragonflies!
      this.lakeKoi = [
        { x: LAKE_X1 + 210, y: LAKE_WATER_Y + 34, vx: 26, len: 22, color: '#f26430', accent: '#fff4e6', phase: 0.3 },
        { x: LAKE_X1 + 490, y: LAKE_WATER_Y + 56, vx: -22, len: 26, color: '#f7b538', accent: '#ffffff', phase: 1.8 },
        { x: LAKE_X1 + 710, y: LAKE_WATER_Y + 42, vx: -28, len: 20, color: '#e8483c', accent: '#fff6eb', phase: 3.1 },
        { x: LAKE_X1 + 360, y: LAKE_WATER_Y + 72, vx: 19, len: 24, color: '#ffffff', accent: '#e04238', phase: 4.5 }
      ];
      this.lakeLilies = [];
      for (let lx = LAKE_X1 + 85; lx < LAKE_X2 - 75; lx += 96 + Math.round(rng() * 68)) {
        this.lakeLilies.push({
          x: lx,
          rx: 13 + rng() * 10,
          hasLotus: rng() < 0.56,
          phase: rng() * Math.PI * 2
        });
      }
      this.lakeBedPebbles = [];
      for (let px = LAKE_X1 + 45; px < LAKE_X2 - 45; px += 26 + Math.round(rng() * 22)) {
        this.lakeBedPebbles.push({
          x: px,
          dy: -4 + rng() * 12,
          rx: 8 + rng() * 13,
          ry: 4 + rng() * 6,
          tone: rng() < 0.5 ? '#244b5e' : '#356070'
        });
      }
      this.lakeWeeds = [];
      for (let wx = LAKE_X1 + 75; wx < LAKE_X2 - 75; wx += 48 + Math.round(rng() * 44)) {
        this.lakeWeeds.push({
          x: wx,
          h: 26 + rng() * 34,
          phase: rng() * Math.PI * 2
        });
      }
      this.lakeDragonflies = [
        { x: LAKE_X1 + 260, y: LAKE_WATER_Y - 32, phase: 0.4, speed: 1.4, color: '#5be3f5' },
        { x: LAKE_X1 + 610, y: LAKE_WATER_Y - 46, phase: 2.2, speed: 1.7, color: '#a2f584' }
      ];

      // Chiseled Alpine Granite & Lavender-Slate Cliff Blocks embedded in the Sky Highland rock strata!
      this.highlandSoilRocks = [];
      for (let rx = TOWER_X2 + 55; rx < UPPER_END_X - 55; rx += 82 + Math.round(rng() * 68)) {
        this.highlandSoilRocks.push({
          x: rx,
          dy: 30 + rng() * 124,
          rx: 15 + rng() * 24,
          ry: 7 + rng() * 12,
          rot: (rng() - 0.5) * 0.40,
          tone: rng() < 0.34 ? 'pale' : (rng() < 0.70 ? 'slate' : 'deep')
        });
      }

      // Embedded Rose-Quartz & Pale Ice-Crystal Clusters glowing subtly inside the alpine mountain cliff!
      this.highlandCrystals = [];
      for (let cx = TOWER_X2 + 95; cx < UPPER_END_X - 90; cx += 165 + Math.round(rng() * 130)) {
        const shards = [];
        const cnt = 2 + Math.floor(rng() * 3);
        for (let k = 0; k < cnt; k++) {
          shards.push({
            dx: (k - (cnt - 1) * 0.5) * 9 + (rng() - 0.5) * 3,
            h: 11 + rng() * 14,
            w: 4.2 + rng() * 3.2,
            tilt: (k - (cnt - 1) * 0.5) * 0.34 + (rng() - 0.5) * 0.14
          });
        }
        this.highlandCrystals.push({
          x: cx,
          dy: 48 + rng() * 98,
          isPink: rng() < 0.72,
          shards,
          phase: rng() * Math.PI * 2
        });
      }

      // Ancient Hand-Cut Japanese Shrine Flagstones ("Tobi-ishi") embedded flush along the Sky Highland & Bandit Shore!
      this.highlandFlagstones = [];
      for (let fx = TOWER_X2 + 65; fx < UPPER_END_X - 75; fx += 78 + Math.round(rng() * 44)) {
        if (fx > LAKE_X1 - 32 && fx < LAKE_X2 + 32) continue;
        this.highlandFlagstones.push({
          x: fx,
          w: 36 + rng() * 26,
          h: 8 + rng() * 3.5,
          hasMoss: rng() < 0.62,
          hasPetal: rng() < 0.75,
          crack: (rng() - 0.5) * 14
        });
      }

      // Sweeping Fallen Sakura Petal Snow-Drifts carpeting the high-altitude alpine jade turf!
      this.highlandPetalDrifts = [];
      for (let px = TOWER_X2 + 90; px < UPPER_END_X - 90; px += 120 + Math.round(rng() * 95)) {
        if (px > LAKE_X1 - 36 && px < LAKE_X2 + 36) continue;
        const flakes = [];
        for (let k = 0; k < 7; k++) {
          flakes.push({
            dx: (rng() - 0.5) * 58,
            dy: (rng() - 0.5) * 6,
            r: 2.2 + rng() * 2.4,
            ang: rng() * Math.PI,
            light: rng() < 0.45
          });
        }
        this.highlandPetalDrifts.push({
          x: px,
          rx: 28 + rng() * 26,
          ry: 4.5 + rng() * 2.8,
          flakes
        });
      }

      // Poetic Japanese Balanced Mountain Stone Cairns ("Tsukiyama") framing the Sky Highland, Bridgeheads & Crimson Slopes!
      this.highlandCairns = [
        { x: TOWER_X2 + 290, scale: 1.0, hasBlossom: true },
        { x: LAKE_X1 - 68,   scale: 1.15, hasBlossom: true },
        { x: LAKE_X2 + 74,   scale: 1.12, hasBlossom: true },
        { x: LAKE_X2 + 860,  scale: 0.96, hasBlossom: false },
        { x: LAKE_X2 + 1620, scale: 1.08, hasBlossom: true },
        { x: 21840,          scale: 1.08, hasBlossom: true },
        { x: 23180,          scale: 1.04, hasBlossom: true },
        { x: 24595,          scale: 1.12, hasBlossom: true },
        { x: 25440,          scale: 1.02, hasBlossom: true },
        { x: 26920,          scale: 1.15, hasBlossom: true }
      ];

      // Carved Mossy Japanese Mountain Shrine Stone Lanterns ("Tōrō") framing Sky Highland, Bandit Bridge & Crimson Slopes!
      this.highlandStoneLanterns = [
        { x: TOWER_X2 + 150, scale: 0.96, phase: 0.2 },
        { x: LAKE_X1 - 120,  scale: 1.05, phase: 1.4 },
        { x: LAKE_X2 + 130,  scale: 1.05, phase: 2.8 },
        { x: LAKE_X2 + 1140, scale: 0.98, phase: 4.1 },
        { x: 21520,          scale: 1.04, phase: 0.6 },
        { x: 22880,          scale: 1.02, phase: 2.1 },
        { x: 23795,          scale: 1.00, phase: 0.8 },
        { x: 23885,          scale: 1.10, phase: 2.4 },
        { x: 24555,          scale: 1.10, phase: 3.7 },
        { x: 24650,          scale: 1.00, phase: 5.1 },
        { x: 25300,          scale: 1.02, phase: 4.8 },
        { x: 26820,          scale: 1.08, phase: 1.2 }
      ];

      // Iconic Weathered Vermilion Mountain Torii Trail Gates marking the Gang Leader's Chaos Key Escape Path!
      this.crimsonToriiGates = [
        { x: 21380, scale: 1.02 },
        { x: 23060, scale: 0.96 },
        { x: 25280, scale: 1.00 },
        { x: 26790, scale: 1.12 } // Grand Sanctuary Approach Torii right before the Sakura Pagoda Citadel!
      ];

      // Monumental 4-Tier Evening Sakura Pagoda Citadel ("Sakura Tenshukaku") Walkable Roof Tiers & Top Boss Arena!
      // Every vertical step is 94-98px (comfortably below Kael's 124px jump apex) for effortless climbing to the rooftop!
      this.pagodaCX = PAGODA_CX;
      this.pagodaGroundY = PAGODA_GROUND_Y;
      this.pagodaPlatforms = [
        { id: 'pagoda-step-l', x1: PAGODA_CX - 575, x2: PAGODA_CX - 435, y: PAGODA_GROUND_Y - 48 },  // Left wooden stair porch
        { id: 'pagoda-tier-1', x1: PAGODA_CX - 480, x2: PAGODA_CX + 480, y: PAGODA_GROUND_Y - 94 },  // Story 1 wide sweeping eave
        { id: 'pagoda-tier-2', x1: PAGODA_CX - 415, x2: PAGODA_CX + 415, y: PAGODA_GROUND_Y - 190 }, // Story 2 blossom gallery roof
        { id: 'pagoda-tier-3', x1: PAGODA_CX - 360, x2: PAGODA_CX + 360, y: PAGODA_GROUND_Y - 286 }, // Story 3 twilight pavilion roof
        { id: 'pagoda-boss-roof', x1: PAGODA_CX - 400, x2: PAGODA_CX + 400, y: PAGODA_GROUND_Y - 384 } // Story 4 GRAND 800px TOP ROOF BOSS ARENA!
      ];
      this.pagodaBossArena = {
        cx: PAGODA_CX,
        x1: PAGODA_CX - 400,
        x2: PAGODA_CX + 400,
        y: PAGODA_GROUND_Y - 384
      };
      this._pagodaCanvas = null;

      // Drifting evening Sakura petals & glowing ember sparks floating across the Pagoda Citadel!
      this.pagodaPetals = [];
      for (let pp = 0; pp < 18; pp++) {
        this.pagodaPetals.push({
          ox: (rng() - 0.5) * 960,
          oy: -40 - rng() * 440,
          r: 2.2 + rng() * 2.4,
          phase: rng() * Math.PI * 2,
          speed: 14 + rng() * 18,
          isEmber: pp < 6
        });
      }

      // Subtle shimmering Golden Chaos-Key trail motes drifting eastward across Area 10's slopes!
      this.chaosKeyMotes = [];
      for (let mx = CRIMSON_START_X + 80; mx < UPPER_END_X - 100; mx += 115 + Math.round(rng() * 75)) {
        this.chaosKeyMotes.push({
          x: mx,
          lift: 14 + rng() * 58,
          r: 1.8 + rng() * 2.2,
          phase: rng() * Math.PI * 2,
          speed: 1.4 + rng() * 1.4,
          isRuby: rng() < 0.35
        });
      }

      // High-detail offscreen 640px chunk cache for ultra-realistic Sakura-Alpine sanctuary ground!
      this.highlandChunkCache = new Map();

      // -----------------------------------------------------------------------
      // REAL-TIME NATURAL FOREST TRAPS (Bamboo Shoots, Vine Logs & Blow-Darts)
      // -----------------------------------------------------------------------
      this.spikeTraps = [3, 6, 9, 12].map((tierIdx, k) => {
        const ld = this.ledges.find((l) => l.tier === tierIdx);
        return {
          x: (ld.x1 + ld.x2) * 0.5,
          y: ld.y,
          w: 64,
          cycle: 2.9,
          phase: k * 0.85,
          state: 'hidden',
          extend: 0
        };
      });

      this.pendulums = [
        { pivotX: TOWER_X1 + TOWER_W * 0.5, pivotY: BASE_Y - 380, length: 138, maxAngle: 0.92, speed: 2.05, phase: 0.0, logR: 18, x: 0, y: 0 },
        { pivotX: TOWER_X1 + TOWER_W * 0.5, pivotY: BASE_Y - 730, length: 146, maxAngle: 0.96, speed: 2.25, phase: 2.1, logR: 18, x: 0, y: 0 },
        { pivotX: TOWER_X1 + TOWER_W * 0.5, pivotY: BASE_Y - 1070, length: 142, maxAngle: 0.92, speed: 2.35, phase: 4.2, logR: 18, x: 0, y: 0 }
      ];

      this.arrowEmitters = [
        { x: TOWER_X2 - 26, y: BASE_Y - 510, dir: -1, interval: 3.1, timer: 1.2, warn: 0 },
        { x: TOWER_X1 + 26, y: BASE_Y - 870, dir: 1,  interval: 2.8, timer: 2.0, warn: 0 }
      ];
      this.arrows = [];

      this.trapCooldown = 0;
      this.trapMessage = '';
      this.trapMessageTimer = 0;
      this.trapFlashTimer = 0;

      // Drifting sunlit clouds floating around the high Sakura canopy!
      this.skyClouds = [];
      for (let i = 0; i < 16; i++) {
        this.skyClouds.push({
          x: TOWER_X1 - 600 + rng() * 4400,
          y: SUMMIT_Y - 180 + rng() * 980,
          w: 150 + rng() * 200,
          h: 36 + rng() * 36,
          speed: 9 + rng() * 14,
          alpha: 0.24 + rng() * 0.28
        });
      }
    }

    _getLedgeSprite(w, tier) {
      const key = `${w}_${tier % 3}`;
      if (!this.ledgeSprites[key]) this.ledgeSprites[key] = bakeNaturalBranchLedge(w, 5500 + tier * 131);
      return this.ledgeSprites[key];
    }

    _getBasePlateauY(x) {
      const localX = x - TOWER_X2;
      const wave = Math.sin(localX * 0.0045) * 18 + Math.cos(localX * 0.011) * 7;
      const blend = clamp(localX / 180, 0, 1);
      const area89Y = SUMMIT_Y + wave * blend;
      if (x <= CRIMSON_START_X) return area89Y;

      // Area 10: Rolling flat plains ("thanithala") & gentle C2-smooth slopes ("podi baum")!
      // Smoothly cross-fade from area89Y at CRIMSON_START_X over 180px for zero height step!
      const anchorLocal = CRIMSON_START_X - TOWER_X2;
      const anchorOff = (Math.sin(anchorLocal * 0.0045) * 18 + Math.cos(anchorLocal * 0.011) * 7);
      let spanOff = AREA10_SPANS[AREA10_SPANS.length - 1].y2;
      let isFlat = true;
      for (let i = 0; i < AREA10_SPANS.length; i++) {
        const sp = AREA10_SPANS[i];
        if (x >= sp.x1 && x <= sp.x2) {
          if (sp.kind === 'flat') {
            spanOff = sp.y1;
            isFlat = true;
          } else {
            const t = smootherstep((x - sp.x1) / Math.max(1, sp.x2 - sp.x1));
            spanOff = sp.y1 + (sp.y2 - sp.y1) * t;
            isFlat = false;
          }
          break;
        }
      }
      const micro = isFlat
        ? (Math.sin(x * 0.008) * 1.4)
        : (Math.sin(x * 0.012) * 2.4 + Math.cos(x * 0.027) * 1.1);
      const joinFade = 1 - smootherstep((x - CRIMSON_START_X) / 220);
      return SUMMIT_Y + spanOff + micro + anchorOff * joinFade;
    }

    getCrimsonIsletY(x) {
      const p = CRIMSON_POND;
      return x >= p.islandX1 && x <= p.islandX2 ? p.islandY : null;
    }

    getUpperPlateauY(x) {
      const baseY = this._getBasePlateauY(x);
      // Smoothly carve the compact Crimson Sakura pond in Blossom Hollow.
      const crimsonBank = 86;
      if (x > CRIMSON_POND.x1 - 24 && x < CRIMSON_POND.x2 + 24) {
        if (x < CRIMSON_POND.x1 + crimsonBank) {
          const t = smootherstep((x - (CRIMSON_POND.x1 - 24)) / (crimsonBank + 24));
          const depth = 0.82 + Math.sin((x - CRIMSON_POND.x1) * 0.018) * 0.10;
          return baseY + CRIMSON_POND.bedOff * t * depth;
        }
        if (x > CRIMSON_POND.x2 - crimsonBank) {
          const t = smootherstep(((CRIMSON_POND.x2 + 24) - x) / (crimsonBank + 24));
          const depth = 0.82 + Math.sin((CRIMSON_POND.x2 - x) * 0.016) * 0.10;
          return baseY + CRIMSON_POND.bedOff * t * depth;
        }
        const u = (x - CRIMSON_POND.x1) / (CRIMSON_POND.x2 - CRIMSON_POND.x1);
        return baseY + CRIMSON_POND.bedOff * (0.92 + Math.sin(u * Math.PI * 2.2) * 0.08);
      }
      // Smoothly carve the serene Alpine Sakura Lake basin (LAKE_X1 .. LAKE_X2)!
      const bankSlope = 86;
      if (x <= LAKE_X1 - 24 || x >= LAKE_X2 + 24) return baseY;
      if (x < LAKE_X1 + bankSlope) {
        const t = smootherstep((x - (LAKE_X1 - 24)) / (bankSlope + 24));
        return baseY + (LAKE_BED_Y - baseY) * t;
      }
      if (x > LAKE_X2 - bankSlope) {
        const t = smootherstep(((LAKE_X2 + 24) - x) / (bankSlope + 24));
        return baseY + (LAKE_BED_Y - baseY) * t;
      }
      return LAKE_BED_Y;
    }

    getCrimsonBridgeY(x) {
      const p = CRIMSON_POND;
      if (x < p.bridgeX1 || x > p.bridgeX2) return null;
      const u = clamp((x - p.bridgeX1) / (p.bridgeX2 - p.bridgeX1), 0, 1);
      const yL = this._getBasePlateauY(p.bridgeX1);
      const yR = this._getBasePlateauY(p.bridgeX2);
      return yL + (yR - yL) * u - Math.sin(u * Math.PI) * 26;
    }

    /**
     * Exact walkable surface Y along the massive Fallen-Tree-Trunk Footbridge ("Gas Kota Edanda")!
     * Subtle natural organic bend (zero synthetic handrail!) cradling into both mossy lakebanks.
     */
    getBridgeY(x) {
      if (x < BRIDGE_X1 || x > BRIDGE_X2) return null;
      const u = clamp((x - BRIDGE_X1) / (BRIDGE_X2 - BRIDGE_X1), 0, 1);
      const yL = this._getBasePlateauY(BRIDGE_X1);
      const yR = this._getBasePlateauY(BRIDGE_X2);
      const linearY = yL + (yR - yL) * u;
      return linearY - Math.sin(u * Math.PI) * 18 + Math.sin(u * Math.PI * 2) * 3.5;
    }

    getSupportY(x, actorFeetY) {
      // 0A. Delegate Area 11 & 12 Moonlit Winch Cliff + Great Moonlit River directly to MoonlitWinchCliff!
      if (this.moonlitCliffRef && x >= 28440 && typeof this.moonlitCliffRef.getSupportY === 'function') {
        return this.moonlitCliffRef.getSupportY(x, actorFeetY);
      }

      // 0B. Delegate Pagoda Citadel climbing roofs & boss arena directly to SakuraPagodaCitadel!
      if (this.pagodaRef && typeof this.pagodaRef.getSupportY === 'function') {
        const py = this.pagodaRef.getSupportY(x, actorFeetY);
        if (py !== null) return py;
      }

      if (x >= CRIMSON_POND.bridgeX1 && x <= CRIMSON_POND.bridgeX2) {
        const crimsonBridgeY = this.getCrimsonBridgeY(x);
        if (crimsonBridgeY !== null) return crimsonBridgeY;
      }

      // 1. 100% Solid Walkable Natural Log Footbridge ("Edanda") spanning the Sky Highland Alpine Lake!
      //    Never drops Kael through into the lake bed during fast dives, flips, or knockback landings!
      if (x >= BRIDGE_X1 && x <= BRIDGE_X2) {
        const bY = this.getBridgeY(x);
        if (bY !== null) return bY;
      }

      if (x >= TOWER_X2 - 20) {
        const upY = this.getUpperPlateauY(x);
        // Solid sky highland ground past the tower edge (prevents falling through on lag-frame landings!)
        if (x >= TOWER_X2 + 40 || actorFeetY === undefined || actorFeetY === null || actorFeetY <= upY + 72) {
          return upY;
        }
      }

      if (x >= TOWER_X1 - 10 && x <= TOWER_X2 + 34 && actorFeetY !== undefined && actorFeetY !== null) {
        let bestY = null;
        for (let i = 0; i < this.ledges.length; i++) {
          const ld = this.ledges[i];
          if (x >= ld.x1 + 2 && x <= ld.x2 - 2) {
            if (actorFeetY <= ld.y + 24) {
              if (bestY === null || ld.y < bestY) bestY = ld.y;
            }
          }
        }
        return bestY;
      }

      return null;
    }

    resolveWallCollisions(player) {
      const feetY = player.y + player.h;

      // Solid right ancient cliff & trunk wall strictly below the summit deck (never blocks top floor!)
      if (feetY > SUMMIT_Y + 52) {
        if (player.x + player.w > TOWER_X2 - 18 && player.x < TOWER_X2 + 40) {
          player.x = TOWER_X2 - 18 - player.w;
          if (player.vx > 0) player.vx = 0;
        }
      }

      // Solid left ancient Sakura trunk above the open root-arch entrance (and below the open summit!)
      if (feetY < BASE_Y - 140 && feetY > SUMMIT_Y + 24 && player.x < TOWER_X1 + 22 && player.x + player.w > TOWER_X1 - 30) {
        player.x = TOWER_X1 + 22;
        if (player.vx < 0) player.vx = 0;
      }
    }

    updateTraps(dt, player, time) {
      if (this.trapCooldown > 0) this.trapCooldown = Math.max(0, this.trapCooldown - dt);
      if (this.trapMessageTimer > 0) this.trapMessageTimer = Math.max(0, this.trapMessageTimer - dt);
      if (this.trapFlashTimer > 0) this.trapFlashTimer = Math.max(0, this.trapFlashTimer - dt);

      const px = player.x + player.w * 0.5;
      const pyMid = player.y + player.h * 0.5;
      const feetY = player.y + player.h;
      // Only activate Attalaya traps while Kael is actually inside/approaching the Treehouse shaft (NEVER on Sky Highland!)
      const nearTower = px > TOWER_X1 - 240 && px < TOWER_X2 + 12 && feetY > SUMMIT_Y + 24;

      // 1. Timed Sharpened Bamboo Shoots
      for (let i = 0; i < this.spikeTraps.length; i++) {
        const sp = this.spikeTraps[i];
        const phaseT = (time + sp.phase) % sp.cycle;
        if (phaseT < 1.35) {
          sp.state = 'hidden';
          sp.extend = Math.max(0, sp.extend - dt * 9);
        } else if (phaseT < 1.85) {
          sp.state = 'warn';
          sp.extend = 0.24 + Math.sin(time * 36) * 0.06;
        } else {
          sp.state = 'active';
          sp.extend = Math.min(1, sp.extend + dt * 12);
          if (nearTower && this.trapCooldown <= 0 && sp.extend > 0.65) {
            if (Math.abs(px - sp.x) < sp.w * 0.5 + 8 && feetY > sp.y - 20 && player.y < sp.y + 4) {
              this._hitPlayer(player, 'Bamboo Shoot Trap! -20 HP', px < sp.x ? -1 : 1);
            }
          }
        }
      }

      // 2. Swinging Vine-Hung Mossy Thorn Logs
      for (let i = 0; i < this.pendulums.length; i++) {
        const pd = this.pendulums[i];
        const ang = Math.sin(time * pd.speed + pd.phase) * pd.maxAngle;
        pd.angle = ang;
        pd.x = pd.pivotX + Math.sin(ang) * pd.length;
        pd.y = pd.pivotY + Math.cos(ang) * pd.length;

        if (nearTower && this.trapCooldown <= 0) {
          const dx = px - pd.x;
          const dy = pyMid - pd.y;
          if (dx * dx + dy * dy < (pd.logR + 22) * (pd.logR + 22)) {
            this._hitPlayer(player, 'Swinging Vine Log! -20 HP', dx >= 0 ? 1 : -1);
          }
        }
      }

      // 3. Hollow-Branch Bamboo Blow-Darts
      for (let i = 0; i < this.arrowEmitters.length; i++) {
        const em = this.arrowEmitters[i];
        em.timer -= dt;
        em.warn = em.timer < 0.55 ? clamp(1 - em.timer / 0.55, 0, 1) : 0;
        if (em.timer <= 0) {
          em.timer = em.interval;
          if (nearTower) {
            this.arrows.push({ x: em.x, y: em.y, vx: em.dir * 340, dir: em.dir, life: 2.3 });
          }
        }
      }

      for (let i = this.arrows.length - 1; i >= 0; i--) {
        const ar = this.arrows[i];
        ar.x += ar.vx * dt;
        ar.life -= dt;
        if (ar.x < TOWER_X1 + 18 || ar.x > TOWER_X2 - 18 || ar.life <= 0) {
          this.arrows.splice(i, 1);
          continue;
        }
        if (this.trapCooldown <= 0 && Math.abs(ar.x - px) < 20 && Math.abs(ar.y - pyMid) < 36) {
          this._hitPlayer(player, 'Bamboo Dart Trap! -20 HP', ar.dir);
          this.arrows.splice(i, 1);
        }
      }
    }

    isClimbingRope() {
      return this.activeRope !== null;
    }

    /**
     * Computes exact world X of a swinging climbing rope at any world height wy.
     * Above Kael's hands the rope is 100% straight & taut under his weight; below his hands the tail trails naturally!
     */
    _getRopeXAtY(rp, wy, time) {
      const totalLen = Math.max(1, rp.botY - rp.topY);
      const active = (this.activeRope === rp);
      const pivotDist = clamp((active ? rp.gripY : rp.botY) - rp.topY, 60, totalLen);
      const effSwingAmp = Math.min(pivotDist, 320) * Math.sin(rp.angle);
      const breeze = active ? 0 : Math.sin(time * 1.6 + rp.phase) * 3.5;

      if (wy <= (active ? rp.gripY : rp.botY)) {
        // Straight taut segment from top anchor to Kael's gripped hands (zero kink!)
        const t = clamp((wy - rp.topY) / pivotDist, 0, 1);
        return rp.x + (effSwingAmp + breeze) * t;
      } else {
        // Free hanging rope tail below Kael's hands trails smoothly with inertia
        const gripX = rp.x + effSwingAmp;
        const tailFrac = clamp((wy - rp.gripY) / Math.max(120, rp.botY - rp.gripY), 0, 1);
        return gripX + (Math.sin(rp.angle) * 34 - rp.angVel * 28) * tailFrac;
      }
    }

    /**
     * Realistic Pendulum Swinging & Hand-Over-Hand Rope Climbing inside the Sakura Attalaya!
     * - Grab with W / Up / E (or auto-catch a different rope mid-air when leaping!)
     * - Swing smoothly with A / D (real pendulum inertia — hands stay 100% locked onto the rope!)
     * - Climb fast with W / Up (Shift = fast climb), slide down with S / Down
     * - Leap to another rope or ledge with Space (inherits swing momentum to dodge traps!)
     * - Auto-vaults cleanly onto the summit at the top!
     */
    updateRopeClimb(dt, player, keys, time) {
      if (this.ropeCooldown > 0) this.ropeCooldown = Math.max(0, this.ropeCooldown - dt);
      if (this.sameRopeCooldown > 0) this.sameRopeCooldown = Math.max(0, this.sameRopeCooldown - dt);

      // Always simulate realistic pendulum physics on all idle ropes so they keep swinging after you leap!
      for (let i = 0; i < this.climbingRopes.length; i++) {
        const r = this.climbingRopes[i];
        if (r === this.activeRope) continue;
        const acc = -7.0 * Math.sin(r.angle);
        r.angVel += acc * dt;
        r.angVel *= Math.exp(-dt * 1.5);
        r.angle = clamp(r.angle + r.angVel * dt, -0.58, 0.58);
      }

      const px = player.x + player.w * 0.5;
      const handY = player.y + 22; // Exact world Y of Kael's hands!
      const feetY = player.y + player.h;

      // Never grab Attalaya climbing ropes while on Sky Highland (prevents E Guard / W from yanking Kael back into the tower!)
      if (!this.activeRope && (px > TOWER_X2 + 10 || (feetY <= SUMMIT_Y + 8 && !keys.down))) {
        this.nearRope = null;
        return false;
      }

      // Track nearest climbable rope at Kael's current height
      this.nearRope = null;
      let bestDist = 48;
      for (let i = 0; i < this.climbingRopes.length; i++) {
        const rp = this.climbingRopes[i];
        if (feetY < rp.topY - 14 || feetY > rp.botY + 34) continue;
        const ropeX = this._getRopeXAtY(rp, handY, time);
        const d = Math.abs(px - ropeX);
        if (d < bestDist) {
          bestDist = d;
          this.nearRope = rp;
        }
      }

      // 1. Grab rope: manual (W / Up / E) OR seamless mid-air rope-to-rope catch!
      if (!this.activeRope) {
        if (this.ropeCooldown <= 0 && this.nearRope) {
          const isSame = (this.nearRope.id === this.lastRopeId && this.sameRopeCooldown > 0);
          const midAirCatch = !player.onGround && !keys.down && this.nearRope.id !== this.lastRopeId && (Math.abs(player.vx) > 40 || keys.up || keys.interact);
          const manualGrab = keys.up || keys.interact;
          if (!isSame && (manualGrab || midAirCatch)) {
            this.activeRope = this.nearRope;
            this.lastRopeId = this.nearRope.id;
            if (window.sakuraAudio) window.sakuraAudio.playVineGrab();
            // Face the rope cleanly on grab (and keep facing steady while swinging so Kael never teleports across!)
            const ropeXAtGrab = this._getRopeXAtY(this.activeRope, handY, time);
            if (Math.abs(ropeXAtGrab - px) > 4) player.facing = ropeXAtGrab >= px ? 1 : -1;
            // Transfer Kael's horizontal jump momentum smoothly into the rope's pendulum swing!
            this.activeRope.angVel += clamp(player.vx / 280, -1.45, 1.45);
            this.activeRope.gripY = handY;
            this.climbPhase = 0;
            player.vx = 0;
            player.vy = 0;
            player.onGround = false;
            player.spinAngle = 0;
            player.yawAngle = 0;
          } else {
            return false;
          }
        } else {
          return false;
        }
      }

      // 2. Active pendulum rope climbing & swinging physics
      const rp = this.activeRope;
      const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

      // Pump pendulum swing with A / D + smooth gravity restoring torque (never flips player.facing!)
      const climbDir = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      const pumpTorque = moveDir * 3.8;
      const gravTorque = -6.4 * Math.sin(rp.angle);
      rp.angVel += (gravTorque + pumpTorque) * dt;
      rp.angVel *= Math.exp(-dt * 0.75);
      rp.angle = clamp(rp.angle + rp.angVel * dt, -0.52, 0.52);
      if (Math.abs(rp.angle) >= 0.515 && Math.sign(rp.angVel) === Math.sign(rp.angle)) rp.angVel *= -0.15;

      // Leap off the rope with Space (faces leap direction & inherits swing velocity to catch the next rope!)
      if (keys.jumpPressed && !keys.up) {
        const swingVelX = rp.angVel * 320;
        if (moveDir !== 0) player.facing = moveDir;
        this.activeRope = null;
        this.lastRopeId = rp.id;
        this.sameRopeCooldown = 0.42;
        this.ropeCooldown = 0.08;
        player.spinAngle = 0;
        player.vy = -575;
        player.vx = clamp(swingVelX + (moveDir !== 0 ? moveDir * 290 : player.facing * 150), -470, 470);
        player.onGround = false;
        if (window.sakuraAudio) window.sakuraAudio.playVineLaunch();
        return false;
      }

      // Vertical climb along the taut rope
      const climbSpeed = keys.shift ? 330 : 255;
      player.y += climbDir * climbSpeed * dt;
      player.vy = 0;
      player.vx = 0;
      player.onGround = false;
      player.spinAngle = 0; // Keep root upright so fists stay 100% welded to exact IK rope X!

      // Rigidly lock Kael's fists directly onto the rope (zero drift, zero separation at ANY swing speed!)
      rp.gripY = player.y + 22;
      const ropeAtHands = this._getRopeXAtY(rp, rp.gripY, time);
      player.x = ropeAtHands - player.facing * 23 - player.w * 0.5;

      if (climbDir !== 0) {
        const prevStep = Math.floor(Math.abs(this.climbPhase) / Math.PI);
        this.climbPhase += dt * (keys.shift ? 13.5 : 10.2) * -climbDir;
        if (Math.floor(Math.abs(this.climbPhase) / Math.PI) !== prevStep && window.sakuraAudio) {
          window.sakuraAudio.playRopeClimbStep();
        }
        this.climbSpeedRatio = Math.min(1, this.climbSpeedRatio + dt * 8);
      } else {
        this.climbSpeedRatio = Math.max(0, this.climbSpeedRatio - dt * 8);
      }

      // Auto-vault cleanly ABOVE the Summit Treehouse Deck so Kael lands effortlessly on the top floor!
      const newFeetY = player.y + player.h;
      if (newFeetY <= SUMMIT_Y + 26 && keys.up) {
        this.activeRope = null;
        this.ropeCooldown = 0.40;
        this.sameRopeCooldown = 0.45;
        player.spinAngle = 0;
        player.y = SUMMIT_Y - player.h - 14;
        player.vy = -340;
        player.vx = moveDir !== 0 ? moveDir * 190 : 120;
        player.onGround = false;
        if (window.sakuraAudio) window.sakuraAudio.playVineLaunch();
        return false;
      }

      // Step off cleanly at the ground base if sliding all the way down
      if (newFeetY >= rp.botY + 14 && keys.down) {
        this.activeRope = null;
        this.ropeCooldown = 0.25;
        player.spinAngle = 0;
        return false;
      }

      // Exact IK-solved hand-over-hand rope grip + natural trailing legs & scarf as the rope swings!
      const sw = Math.sin(this.climbPhase) * this.climbSpeedRatio;
      const cw = Math.cos(this.climbPhase) * this.climbSpeedRatio;
      const fU = clamp((1 - sw) * 0.5, 0, 1);
      const bU = clamp((1 + sw) * 0.5, 0, 1);
      const swingLag = (rp.angle * 34 + rp.angVel * 8) * player.facing;
      const pose = {
        bobY: sw * 2.0,
        torsoLean: 4 - swingLag * 0.14,
        headTilt: climbDir < 0 ? -8 : (climbDir > 0 ? 5 : -2),
        secondary: -14 - swingLag * 1.15 - sw * 6,
        katanaAngle: 10 - swingLag * 0.45,
        // Legs trail naturally behind the swing momentum while fists stay 100% locked onto the rope!
        fHip: -34 + sw * 24 + swingLag * 0.65,
        fKnee: 74 + cw * 16,
        bHip: -20 - sw * 24 + swingLag * 0.65,
        bKnee: 68 - cw * 16,
        fShoulder: -70 - 48 * fU,
        fElbow: -40 + 30 * fU,
        bShoulder: -52 - 46 * bU,
        bElbow: -114 + 40 * bU
      };
      const blend = Math.min(1, dt * 24);
      for (const k in player.pose) {
        player.pose[k] += (pose[k] - player.pose[k]) * blend;
      }

      return true;
    }

    _hitPlayer(player, msg, knockDir) {
      if (window.sakuraAudio) window.sakuraAudio.playTrapHit();
      this.activeRope = null;
      this.ropeCooldown = 0.65;
      player.spinAngle = 0;
      if (typeof player.maxHp !== 'number') player.maxHp = 200;
      if (typeof player.hp !== 'number') player.hp = player.maxHp;
      player.hp = Math.max(0, player.hp - 20);
      this.trapCooldown = 0.95;
      this.trapFlashTimer = 0.55;

      if (player.isDead) return;
      if (player.hp <= 0) {
        this.trapCooldown = 2.4;
        this.trapMessage = 'Kael has fallen!';
        this.trapMessageTimer = 1.8;
        const doRespawn = () => {
          player.x = TOWER_X1 - 120;
          player.y = BASE_Y - player.h;
          player.vx = 0;
          player.vy = 0;
          player.onGround = true;
          player.hp = player.maxHp;
          this.trapMessage = 'Defeated on Sakura Tree Bastion! Returned to Base.';
          this.trapMessageTimer = 2.6;
        };
        if (typeof player.triggerDeath === 'function') {
          player.triggerDeath(doRespawn, { knockDir: knockDir || -1, duration: 1.75 });
        } else {
          doRespawn();
        }
      } else {
        player.vy = -340;
        player.vx = (knockDir || -1) * 190;
        player.onGround = false;
        this.trapMessage = `${msg} (${player.hp} / ${player.maxHp} HP)`;
        this.trapMessageTimer = 2.0;
      }
    }

    // =========================================================================
    // 5. ULTRA-REALISTIC ORGANIC SAKURA TREE BASTION & CLOUDLINE RENDERER
    // =========================================================================
    renderBack(ctx, camX, camY, logicalW, logicalH, time) {
      // Keep this renderer alive around the Crimson pond even when the distant tower is off-screen.
      if (UPPER_END_X + 400 < camX || TOWER_X1 - 700 > camX + logicalW) {
        return;
      }

      // 1. Soft morning clouds drifting gently behind the giant Sakura boughs
      for (let i = 0; i < this.skyClouds.length; i++) {
        const cl = this.skyClouds[i];
        const cx = (cl.x + time * cl.speed) - camX;
        const cy = cl.y - camY;
        if (cx + cl.w < -120 || cx - cl.w > logicalW + 120 || cy + cl.h < -80 || cy - cl.h > logicalH + 80) continue;
        ctx.fillStyle = `rgba(255, 246, 250, ${cl.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cl.w * 0.5, cl.h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - cl.w * 0.26, cy + 5, cl.w * 0.34, cl.h * 0.42, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + cl.w * 0.25, cy + 4, cl.w * 0.32, cl.h * 0.40, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const sx1 = TOWER_X1 - camX;
      const sx2 = TOWER_X2 - camX;

      if (sx1 < logicalW + 240 && sx2 > -240) {
        // 1B. Diagonal Golden-Sakura Morning Sunbeams filtering down through the towering Attalaya canopy!
        this._drawAttalayaSunbeams(ctx, sx1, sx2, camY, logicalH, time);

        // 2. Back-layer Lush Sakura Blossom Canopy Clouds framing the open-air treehouse!
        for (let i = 0; i < this.canopyClusters.length; i++) {
          const cc = this.canopyClusters[i];
          const sp = this.canopySprites[cc.spriteIdx];
          const sway = Math.sin(time * 1.45 + cc.swayPhase) * 3.8;
          const dx = cc.x - camX - sp.width * 0.5 + sway;
          const dy = cc.y - camY - sp.height * 0.5;
          if (dx + sp.width < -40 || dx > logicalW + 40 || dy + sp.height < -40 || dy > logicalH + 40) continue;
          ctx.drawImage(sp, dx, dy);
        }

        // 2B. Natural Emerald-Green Foliage Clusters scattered gently in the middle & around boughs!
        for (let i = 0; i < this.greenClusters.length; i++) {
          const gc = this.greenClusters[i];
          const sp = this.greenSprites[gc.spriteIdx];
          const sway = Math.sin(time * 1.6 + gc.swayPhase) * 3.2;
          const dx = gc.x - camX - sp.width * 0.5 + sway;
          const dy = gc.y - camY - sp.height * 0.5;
          if (dx + sp.width < -40 || dx > logicalW + 40 || dy + sp.height < -40 || dy > logicalH + 40) continue;
          ctx.drawImage(sp, dx, dy);
        }

        // 2C. Recessed Traditional Japanese Pagoda Lookout Alcoves & Glowing Shoji Watch-Balconies!
        for (let i = 0; i < this.attalayaLookouts.length; i++) {
          const lk = this.attalayaLookouts[i];
          const lsx = lk.x - camX;
          const lsy = lk.y - camY;
          if (lsx < -190 || lsx > logicalW + 190 || lsy < -190 || lsy > logicalH + 190) continue;
          this._drawPagodaLookoutAlcove(ctx, lsx, lsy, lk.side, time, lk.phase);
        }

        // 3. Sweeping Natural Intertwined Sakura Boughs & Forest Cross-Branches (Open Sky Behind!)
        ctx.lineCap = 'round';
        for (let i = 0; i < this.archBranches.length; i++) {
          const br = this.archBranches[i];
          const y1 = br.y1 - camY;
          const y2 = br.y2 - camY;
          if (Math.min(y1, y2) > logicalH + 100 || Math.max(y1, y2) < -100) continue;
          const midX = (sx1 + sx2) * 0.5;
          const midY = (y1 + y2) * 0.5 + br.sag;

          // Dark bark outline
          ctx.strokeStyle = '#2d1c15';
          ctx.lineWidth = br.thick + 5;
          ctx.beginPath();
          ctx.moveTo(sx1 + 18, y1);
          ctx.quadraticCurveTo(midX, midY, sx2 - 18, y2);
          ctx.stroke();

          // Warm Japanese Sakura bark body
          ctx.strokeStyle = '#5a3b2e';
          ctx.lineWidth = br.thick;
          ctx.stroke();

          // Sunlit upper bark rim highlight
          ctx.strokeStyle = 'rgba(176, 132, 108, 0.35)';
          ctx.lineWidth = Math.max(2, br.thick * 0.24);
          ctx.beginPath();
          ctx.moveTo(sx1 + 22, y1 - br.thick * 0.24);
          ctx.quadraticCurveTo(midX, midY - br.thick * 0.24, sx2 - 22, y2 - br.thick * 0.24);
          ctx.stroke();

          // Sacred twisted Shimenawa prayer cord & fluttering Sakura silk ribbons tied along arched boughs!
          const ch = this.attalayaChimes[i];
          if (ch) {
            const ct = ch.t;
            const comt = 1 - ct;
            const chx = comt * comt * (sx1 + 18) + 2 * comt * ct * midX + ct * ct * (sx2 - 18);
            const chy = comt * comt * y1 + 2 * comt * ct * midY + ct * ct * y2;
            this._drawGlassWindChime(ctx, chx, chy + br.thick * 0.35, time, ch.phase, ch.tintPink);
          }

          // Fluttering crimson & blush-pink silk shrine ribbons knotted onto each bough!
          for (let ri = 0; ri < 2; ri++) {
            const rt = ri === 0 ? 0.36 : 0.64;
            const romt = 1 - rt;
            const rx = romt * romt * (sx1 + 18) + 2 * romt * rt * midX + rt * rt * (sx2 - 18);
            const ry = romt * romt * y1 + 2 * romt * rt * midY + rt * rt * y2 + br.thick * 0.3;
            const wave1 = Math.sin(time * 3.4 + i * 1.3 + ri * 2.1) * 7;
            const wave2 = Math.sin(time * 4.6 + i * 1.7 + ri) * 11;
            ctx.strokeStyle = (i + ri) % 2 === 0 ? 'rgba(218, 64, 72, 0.85)' : 'rgba(255, 186, 214, 0.88)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.quadraticCurveTo(rx + wave1, ry + 16, rx + wave2, ry + 32);
            ctx.stroke();
          }

          // Two glowing Japanese chochin lanterns hanging naturally from every arched Sakura bough!
          for (let li = 0; li < 2; li++) {
            const t = li === 0 ? 0.22 : 0.78;
            const omt = 1 - t;
            const bx = omt * omt * (sx1 + 18) + 2 * omt * t * midX + t * t * (sx2 - 18);
            const by = omt * omt * y1 + 2 * omt * t * midY + t * t * y2;
            this._drawJapaneseLantern(ctx, bx, by + 4, time, i * 1.4 + li * 2.1, 1.0, (i + li) % 2 === 1);
          }
        }

        // 4. Lush Cascading Hanging Mountain Vines & Flowering Sakura Creepers ("Gas Wal")!
        for (let i = 0; i < this.hangingVines.length; i++) {
          const vn = this.hangingVines[i];
          const vx = vn.x - camX;
          const vy = vn.y - camY;
          if (vx < -50 || vx > logicalW + 50 || vy > logicalH + 50 || vy + vn.len < -50) continue;
          const sw = Math.sin(time * 1.85 + vn.phase) * 8;
          ctx.strokeStyle = 'rgba(52, 114, 42, 0.88)';
          ctx.lineWidth = vn.thick || 2.1;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx + sw * 0.5, vy + vn.len * 0.55, vx + sw, vy + vn.len);
          ctx.stroke();

          const leafCount = Math.max(4, Math.round(vn.len / 20));
          for (let k = 1; k <= leafCount; k++) {
            const frac = k / (leafCount + 0.5);
            const lx = vx + sw * frac;
            const ly = vy + vn.len * frac;
            ctx.fillStyle = k % 2 === 0 ? '#6fc250' : '#4fa13a';
            ctx.beginPath();
            ctx.ellipse(lx + (k % 2 ? 4 : -4), ly, 4.8, 2.2, k % 2 ? 0.52 : -0.52, 0, Math.PI * 2);
            ctx.fill();
            // Blooming pink Sakura blossoms clinging to the hanging vines!
            if (vn.hasFlowers && k % 2 === 0) {
              ctx.fillStyle = k % 4 === 0 ? '#ffe0ec' : '#ffadc8';
              ctx.beginPath();
              ctx.arc(lx + (k % 3 ? -3.5 : 3.5), ly + 2, 3.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffe58f';
              ctx.beginPath();
              ctx.arc(lx + (k % 3 ? -3.5 : 3.5), ly + 2, 1.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // 5. TWO MONUMENTAL ORGANIC ANCIENT SAKURA TRUNKS (Left & Right Pillars of the Attalaya!)
        this._drawAncientSakuraTrunk(ctx, sx1 + 14, SUMMIT_Y - 135, BASE_Y + 46, camY, logicalH, 54, -1, time);
        this._drawAncientSakuraTrunk(ctx, sx2 - 12, SUMMIT_Y - 130, BASE_Y + 60, camY, logicalH, 62, 1, time);

        // 5B. GRAND OPEN-AIR SAKURA SKY-SHRINE PAGODA CROWN, BRONZE WATCH-BELL & SUMMIT LANTERN GARLAND!
        const summitSy = SUMMIT_Y - camY;
        if (summitSy > -260 && summitSy < logicalH + 280) {
          this._drawSummitSkyPagodaCrown(ctx, sx1, sx2, summitSy, time);
        }

        // 5C. GRAND VERMILION SAKURA TORII SHRINE GATE & ANCIENT ROOT-ARCHWAY ENTRANCE AT BASE!
        const entY = BASE_Y - camY;
        if (entY > -80 && entY - 240 < logicalH + 80) {
          this._drawSakuraToriiEntrance(ctx, sx1, entY, time);
        }

        // 5D. Swirling Updraft of Glowing Sakura Petals & Golden Spirit Motes rising up the Attalaya!
        const shaftSpan = (BASE_Y - (SUMMIT_Y - 130));
        for (let i = 0; i < this.attalayaPetals.length; i++) {
          const pt = this.attalayaPetals[i];
          const prog = (pt.yOff + (time * pt.riseSpeed) / shaftSpan) % 1;
          const wy = BASE_Y - prog * shaftSpan;
          const py = wy - camY;
          if (py < -24 || py > logicalH + 24) continue;
          const px = pt.x + Math.sin(time * 1.75 + pt.phase + prog * 9.0) * pt.swayAmp - camX;
          if (px < -24 || px > logicalW + 24) continue;
          const fade = Math.sin(prog * Math.PI);
          if (pt.isGoldMote) {
            ctx.fillStyle = `rgba(255, 236, 168, ${(fade * 0.65).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(px, py, pt.r * 0.72, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(time * 1.9 + pt.phase);
            ctx.globalAlpha = fade * 0.88;
            ctx.fillStyle = pt.light ? '#ffeef6' : '#ffb8d4';
            ctx.beginPath();
            ctx.ellipse(0, 0, pt.r * 1.15, pt.r * 0.56, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Warm glowing fireflies drifting peacefully inside the Sakura Attalaya!
        for (let i = 0; i < this.fireflies.length; i++) {
          const ff = this.fireflies[i];
          const fx = ff.x + Math.sin(time * ff.speed + ff.phase) * 18 - camX;
          const fy = ff.y + Math.cos(time * ff.speed * 0.8 + ff.phase) * 12 - camY;
          if (fx < -20 || fx > logicalW + 20 || fy < -20 || fy > logicalH + 20) continue;
          const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.4 + ff.phase));
          ctx.fillStyle = `rgba(255, 224, 132, ${(pulse * 0.35).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(fx, fy, ff.r * 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255, 248, 200, ${pulse.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(fx, fy, ff.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 6. UPPER SKY-HIGH CLOUDLINE SAKURA HIGHLAND (x = 16,440 .. 19,200!)
      //    Full lower-world quality: mossy back ridge, multi-layered soil strata, boulders,
      //    Ultra-Realistic Sakura trees, dense flowering bushes, Sakura flowers & trail stones!
      const step = 28;
      const upStartX = Math.max(TOWER_X2 - 16, Math.floor((camX - 80) / step) * step);
      const upEndX = Math.min(UPPER_END_X, Math.ceil((camX + logicalW + 80) / step) * step);
      if (upEndX > upStartX) {
        const botScreenY = Math.max(logicalH + 40, BASE_Y + 200 - camY);

        // 6A. Soft misty background ridge: Alpine Jade-Teal for Area 8-9, Warm Sunset Rose-Plum for Area 10!
        const drawBackRidgeSpan = (xFrom, xTo, fillCol) => {
          if (xTo <= xFrom) return;
          ctx.fillStyle = fillCol;
          ctx.beginPath();
          ctx.moveTo(xFrom - camX, botScreenY);
          for (let wx = xFrom; wx <= xTo; wx += step) {
            const ridgeLift = 13 + Math.sin(wx * 0.012) * 5.5 + Math.cos(wx * 0.025) * 2.8;
            ctx.lineTo(wx - camX, this.getUpperPlateauY(wx) - ridgeLift - camY);
          }
          ctx.lineTo(xTo - camX, this.getUpperPlateauY(xTo) - 10 - camY);
          ctx.lineTo(xTo - camX, botScreenY);
          ctx.closePath();
          ctx.fill();
        };
        if (upStartX < CRIMSON_START_X) {
          drawBackRidgeSpan(upStartX, Math.min(upEndX, CRIMSON_START_X), '#3b7366');
        }
        if (upEndX > CRIMSON_START_X && upStartX < NIGHT_JUNGLE_START_X) {
          drawBackRidgeSpan(Math.max(upStartX, CRIMSON_START_X - step), Math.min(upEndX, NIGHT_JUNGLE_START_X), '#7c435c');
        }
        if (upEndX > NIGHT_JUNGLE_START_X) {
          drawBackRidgeSpan(Math.max(upStartX, NIGHT_JUNGLE_START_X - step), upEndX, '#173446');
        }

        // 6B. REAL Developed Studio Prefab Trees (Area 8-9 Sakura, Area 10 Crimson Sakura, Area 11 Moonlit Jungle Normal + Sakura Trees!)
        const ultraMap = this.forestRef && this.forestRef.ultraSakuraSprites;
        const greenSprites = this.forestRef && this.forestRef.midGreenSprites;
        for (let i = 0; i < this.highlandTreeLayout.length; i++) {
          const tr = this.highlandTreeLayout[i];
          const tsx = tr.x - camX;
          if (tsx < -340 || tsx > logicalW + 340) continue;
          const tsy = this.getUpperPlateauY(tr.x) - camY;
          if (tsy < -140 || tsy > logicalH + 420) continue;

          if (tr.isNightJungle && tr.useNormalForestTree && greenSprites && greenSprites.length > 0) {
            const gSp = greenSprites[(tr.greenIdx || i) % greenSprites.length];
            if (gSp && gSp.canvas && gSp.ready) {
              const dw = gSp.w * tr.scale * 0.76;
              const dh = gSp.h * tr.scale * 0.76;
              ctx.save();
              ctx.translate(tsx, tsy + 16);
              if (tr.flip < 0) ctx.scale(-1, 1);
              ctx.globalAlpha = 0.80;
              ctx.drawImage(gSp.canvas, -gSp.ax * tr.scale * 0.76, -gSp.ay * tr.scale * 0.76, dw, dh);
              ctx.restore();
            }
          } else if (tr.isCrimson && this.crimsonSakuraTrees) {
            const cSp = this.crimsonSakuraTrees[(tr.crimsonVariant || i) % this.crimsonSakuraTrees.length];
            const dw = cSp.width * tr.scale;
            const dh = cSp.height * tr.scale;
            ctx.save();
            ctx.translate(tsx, tsy + 18);
            if (tr.flip < 0) ctx.scale(-1, 1);
            ctx.drawImage(cSp, -dw * 0.5, -dh + 8, dw, dh);
            ctx.restore();
          } else {
            const uSp = ultraMap && ultraMap[tr.ultraId];
            if (uSp && uSp.canvas) {
              const dw = uSp.w * tr.scale;
              const dh = uSp.h * tr.scale;
              ctx.save();
              ctx.translate(tsx, tsy + 14);
              if (tr.flip < 0) ctx.scale(-1, 1);
              if (tr.isNightJungle) ctx.globalAlpha = 0.72; // Soft moonlit attenuation so night Sakura blends into starry sky!
              ctx.drawImage(uSp.canvas, -uSp.ax * tr.scale, -uSp.ay * tr.scale, dw, dh);
              ctx.restore();
            } else {
              const treeSp = this.highlandTrees[i % this.highlandTrees.length];
              ctx.drawImage(treeSp, tsx - treeSp.width * 0.5, tsy - treeSp.height + 16);
            }
          }

          if (tr.hasLanterns) {
            this._drawJapaneseLantern(ctx, tsx - 46, tsy - 146, time, tr.x * 0.01, 0.90, true);
            this._drawJapaneseLantern(ctx, tsx + 54, tsy - 152, time, tr.x * 0.01 + 1.7, 0.90, false);
          }
        }

        // 6B2. Weathered Vermilion Mountain Torii Trail Gates along Area 10's Crimson Sakura Slopes!
        if (this.crimsonToriiGates) {
          for (let i = 0; i < this.crimsonToriiGates.length; i++) {
            const tg = this.crimsonToriiGates[i];
            const tx = tg.x - camX;
            if (tx < -140 || tx > logicalW + 140) continue;
            const ty = this.getUpperPlateauY(tg.x) - camY + 4;
            if (ty < -180 || ty > logicalH + 180) continue;
            this._drawCrimsonTorii(ctx, tx, ty, tg.scale, time);
          }
        }

        // 6C. Dense Flowering Emerald Mountain Bushes sitting naturally along the grass!
        for (let i = 0; i < this.highlandBushes.length; i++) {
          const b = this.highlandBushes[i];
          const bsx = b.x - camX;
          if (bsx < -110 || bsx > logicalW + 110) continue;
          const bsy = this.getUpperPlateauY(b.x) - camY + 4;
          if (bsy < -80 || bsy > logicalH + 80) continue;
          this._drawHighlandBush(ctx, bsx, bsy, b, time);
        }

        // 6C2. Ultra-Realistic Alpine Mountain Lake, Crimson Bridge Pink/Orange Grove & Crimson Pond Water!
        this._renderHighlandLake(ctx, camX, camY, logicalW, logicalH, time);
        this._renderCrimsonBridgeGrove(ctx, camX, camY, logicalW, logicalH, time);
        this._renderCrimsonPond(ctx, camX, camY, logicalW, logicalH, time);

        // 6D. OFFSCREEN-BAKED ULTRA-REALISTIC HIGHLAND GROUND CHUNKS (640px cached — 100+ FPS!)
        //     Fill deep bedrock extension below baked chunks if camera is low on the Attalaya shaft
        const chunkBottomScreenY = (SUMMIT_Y + 372) - camY;
        if (botScreenY > chunkBottomScreenY) {
          ctx.fillStyle = camX > NIGHT_JUNGLE_START_X - 400 ? '#0b1324' : (camX > CRIMSON_START_X - 400 ? '#1e0f19' : '#191e30');
          ctx.fillRect(Math.max(0, upStartX - camX), chunkBottomScreenY, Math.min(logicalW, upEndX - camX) - Math.max(0, upStartX - camX) + 2, botScreenY - chunkBottomScreenY + 2);
        }

        const HL_CHUNK_W = 640;
        const firstChunk = Math.floor(Math.max(TOWER_X2 - 16, camX - 40) / HL_CHUNK_W);
        const lastChunk = Math.floor(Math.min(UPPER_END_X, camX + logicalW + 40) / HL_CHUNK_W);
        for (let ci = firstChunk; ci <= lastChunk; ci++) {
          const ch = this._getHighlandGroundChunk(ci);
          ctx.drawImage(ch.canvas, Math.floor(ch.x0 - camX), Math.floor(ch.topY - camY));
        }

        // 6D2. Monumental 7-Story Pagoda Citadel is rendered by dedicated SakuraPagodaCitadel module!
        if (!this.pagodaRef) {
          this._renderSakuraPagoda(ctx, camX, camY, logicalW, logicalH, time);
        }

        // Subtle live shimmering crystal sparkles over the baked rose-quartz & ice-crystal pockets!
        for (let i = 0; i < this.highlandCrystals.length; i++) {
          const cr = this.highlandCrystals[i];
          const cx = cr.x - camX;
          if (cx < -30 || cx > logicalW + 30) continue;
          const cy = this.getUpperPlateauY(cr.x) + cr.dy - camY;
          if (cy < -30 || cy > logicalH + 30) continue;
          const gl = Math.max(0, Math.sin(time * 2.8 + cr.phase));
          if (gl > 0.45) {
            const a = (gl - 0.45) * 1.6;
            const r = 3.5 + gl * 3.5;
            ctx.strokeStyle = cr.isPink
              ? `rgba(255, 232, 246, ${(a * 0.85).toFixed(2)})`
              : `rgba(226, 248, 255, ${(a * 0.85).toFixed(2)})`;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
            ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
            ctx.stroke();
          }
        }

        // Ethereal drifting silver-blush cloud wisps floating past the lower cliff bedrock!
        ctx.fillStyle = 'rgba(248, 228, 240, 0.11)';
        for (let wx = Math.ceil(upStartX / 260) * 260; wx <= upEndX; wx += 260) {
          const sx = wx - camX + Math.sin(time * 0.35 + wx * 0.01) * 18;
          const sy = this.getUpperPlateauY(wx) + 172 - camY;
          if (sy < -40 || sy > logicalH + 40) continue;
          ctx.beginPath();
          ctx.ellipse(sx, sy, 98, 17, 0, 0, Math.PI * 2);
          ctx.ellipse(sx + 62, sy + 9, 70, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 6E. Multi-Depth Live Wind-Swaying Grass & Blossom-Tipped Reeds (Jade-Mint in Area 8-9, Sunset Coral-Gold in Area 10!)
        const drawGrassSpan = (xFrom, xTo, backCol, frontCol, tipA, tipB) => {
          if (xTo <= xFrom) return;
          ctx.strokeStyle = backCol;
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          for (let wx = Math.ceil(xFrom / 36) * 36; wx <= xTo; wx += 36) {
            if ((wx > LAKE_X1 - 12 && wx < LAKE_X2 + 12) || (wx > CRIMSON_POND.x1 - 14 && wx < CRIMSON_POND.x2 + 14)) continue;
            const gx = wx - camX;
            const gy = this.getUpperPlateauY(wx) - camY;
            if (gy < -20 || gy > logicalH + 20) continue;
            const sw = Math.sin(time * 2.1 + wx * 0.035) * 3.8;
            ctx.moveTo(gx - 3, gy + 1);
            ctx.quadraticCurveTo(gx - 3 + sw * 0.5, gy - 6, gx - 3 + sw, gy - 12);
          }
          ctx.stroke();

          ctx.strokeStyle = frontCol;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let wx = Math.ceil(xFrom / 44) * 44; wx <= xTo; wx += 44) {
            if ((wx > LAKE_X1 - 12 && wx < LAKE_X2 + 12) || (wx > CRIMSON_POND.x1 - 14 && wx < CRIMSON_POND.x2 + 14)) continue;
            const gx = wx - camX;
            const gy = this.getUpperPlateauY(wx) - camY;
            if (gy < -20 || gy > logicalH + 20) continue;
            const sw = Math.sin(time * 2.4 + wx * 0.03 + 0.6) * 4.5;
            ctx.moveTo(gx, gy + 1);
            ctx.quadraticCurveTo(gx + sw * 0.5, gy - 7, gx + sw, gy - 13);
          }
          ctx.stroke();

          ctx.fillStyle = tipA;
          ctx.beginPath();
          for (let wx = Math.ceil(xFrom / 76) * 76; wx <= xTo; wx += 76) {
            if (wx % 152 !== 0 || (wx > LAKE_X1 - 14 && wx < LAKE_X2 + 14) || (wx > CRIMSON_POND.x1 - 16 && wx < CRIMSON_POND.x2 + 16)) continue;
            const gx = wx - camX;
            const gy = this.getUpperPlateauY(wx) - camY;
            if (gy < -20 || gy > logicalH + 20) continue;
            const sw = Math.sin(time * 2.4 + wx * 0.03 + 0.6) * 4.5;
            ctx.moveTo(gx + sw + 2.5, gy - 13.5);
            ctx.arc(gx + sw, gy - 13.5, 2.5, 0, Math.PI * 2);
          }
          ctx.fill();
          ctx.fillStyle = tipB;
          ctx.beginPath();
          for (let wx = Math.ceil(xFrom / 76) * 76; wx <= xTo; wx += 76) {
            if (wx % 152 === 0 || (wx > LAKE_X1 - 14 && wx < LAKE_X2 + 14) || (wx > CRIMSON_POND.x1 - 16 && wx < CRIMSON_POND.x2 + 16)) continue;
            const gx = wx - camX;
            const gy = this.getUpperPlateauY(wx) - camY;
            if (gy < -20 || gy > logicalH + 20) continue;
            const sw = Math.sin(time * 2.4 + wx * 0.03 + 0.6) * 4.5;
            ctx.moveTo(gx + sw + 2.5, gy - 13.5);
            ctx.arc(gx + sw, gy - 13.5, 2.5, 0, Math.PI * 2);
          }
          ctx.fill();
        };
        if (upStartX < CRIMSON_START_X) {
          drawGrassSpan(upStartX, Math.min(upEndX, CRIMSON_START_X), '#3c9672', '#9ef0c2', '#fff0f6', '#ffc2dc');
        }
        if (upEndX > CRIMSON_START_X) {
          drawGrassSpan(Math.max(upStartX, CRIMSON_START_X), upEndX, '#a83c56', '#f2a488', '#ffebd1', '#ff8c9e');
        }

        // Subtle shimmering Golden Chaos-Key trail motes drifting eastward across Area 10's slopes!
        if (this.chaosKeyMotes && upEndX > CRIMSON_START_X) {
          for (let i = 0; i < this.chaosKeyMotes.length; i++) {
            const mt = this.chaosKeyMotes[i];
            const driftX = (time * 22 * mt.speed + mt.phase * 40) % 140;
            const mx = mt.x + driftX - camX;
            if (mx < -20 || mx > logicalW + 20) continue;
            const my = this.getUpperPlateauY(mt.x + driftX) - mt.lift + Math.sin(time * 2.6 + mt.phase) * 9 - camY;
            if (my < -20 || my > logicalH + 20) continue;
            const pulse = 0.42 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.4 + mt.phase));
            ctx.fillStyle = mt.isRuby
              ? `rgba(255, 134, 152, ${(pulse * 0.34).toFixed(2)})`
              : `rgba(255, 214, 128, ${(pulse * 0.36).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(mx, my, mt.r * 3.1, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = mt.isRuby
              ? `rgba(255, 214, 224, ${pulse.toFixed(2)})`
              : `rgba(255, 246, 206, ${pulse.toFixed(2)})`;
            ctx.beginPath(); ctx.arc(mx, my, mt.r, 0, Math.PI * 2); ctx.fill();
          }
        }

        // Soft ground shadows under Highland Sakura trees
        for (let i = 0; i < this.highlandTreeLayout.length; i++) {
          const tr = this.highlandTreeLayout[i];
          const tsx = tr.x - camX;
          if (tsx < -160 || tsx > logicalW + 160) continue;
          const tsy = this.getUpperPlateauY(tr.x) - camY;
          ctx.fillStyle = 'rgba(20, 26, 44, 0.24)';
          ctx.beginPath();
          ctx.ellipse(tsx, tsy + 4, 68 * tr.scale, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 6F. Carved Mossy Japanese Stone Lanterns ("Tōrō") & Balanced Mountain Stone Cairns!
        for (let i = 0; i < this.highlandStoneLanterns.length; i++) {
          const ln = this.highlandStoneLanterns[i];
          const sx = ln.x - camX;
          if (sx < -70 || sx > logicalW + 70) continue;
          const sy = this.getUpperPlateauY(ln.x) - camY + 1;
          this._drawStoneLantern(ctx, sx, sy, ln.scale, time, ln.phase);
        }
        for (let i = 0; i < this.highlandStones.length; i++) {
          const st = this.highlandStones[i];
          const sx = st.x - camX;
          if (sx < -60 || sx > logicalW + 60) continue;
          const sy = this.getUpperPlateauY(st.x) - camY + 3;
          for (let k = 0; k < st.stones.length; k++) {
            const p = st.stones[k];
            ctx.fillStyle = '#68738a';
            ctx.beginPath();
            ctx.ellipse(sx + p.dx, sy + p.dy, p.rx, p.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#c8d0e0';
            ctx.beginPath();
            ctx.ellipse(sx + p.dx - p.rx * 0.2, sy + p.dy - p.ry * 0.3, p.rx * 0.46, p.ry * 0.35, 0, 0, Math.PI * 2);
            ctx.fill();
            if (p.moss) {
              ctx.fillStyle = '#52ad7e';
              ctx.beginPath();
              ctx.ellipse(sx + p.dx + p.rx * 0.15, sy + p.dy - p.ry * 0.35, p.rx * 0.4, p.ry * 0.28, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Balanced Japanese Mountain Stone Cairns ("Tsukiyama") along Sky Highland & Bridgeheads!
        for (let i = 0; i < this.highlandCairns.length; i++) {
          const cn = this.highlandCairns[i];
          const sx = cn.x - camX;
          if (sx < -60 || sx > logicalW + 60) continue;
          const sy = this.getUpperPlateauY(cn.x) - camY + 1;
          const sc = cn.scale;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(sc, sc);
          // Ground shadow
          ctx.fillStyle = 'rgba(18, 24, 38, 0.36)';
          ctx.beginPath(); ctx.ellipse(0, 2, 18, 4.5, 0, 0, Math.PI * 2); ctx.fill();
          // 4 balanced smooth pale mountain river-stones stacked organically
          const stack = [
            { y: -4,  rx: 15, ry: 5.5, col: '#697388', hi: '#b8c2d6' },
            { y: -12, rx: 11, ry: 4.5, col: '#7c869c', hi: '#ced6e6' },
            { y: -19, rx: 7.5, ry: 3.6, col: '#8e98ad', hi: '#dde4f0' },
            { y: -24.5, rx: 4.5, ry: 2.6, col: '#a2acc0', hi: '#edf2fa' }
          ];
          for (let s = 0; s < stack.length; s++) {
            const st = stack[s];
            ctx.fillStyle = st.col;
            ctx.strokeStyle = '#252c3d';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(s === 2 ? 1 : 0, st.y, st.rx, st.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = st.hi;
            ctx.beginPath(); ctx.ellipse((s === 2 ? 1 : 0) - st.rx * 0.2, st.y - st.ry * 0.32, st.rx * 0.48, st.ry * 0.34, 0, 0, Math.PI * 2); ctx.fill();
          }
          // Tiny emerald moss + single Sakura blossom resting atop the stone cairn!
          ctx.fillStyle = '#58b886';
          ctx.beginPath(); ctx.ellipse(-7, -7, 5, 2, -0.2, 0, Math.PI * 2); ctx.fill();
          if (cn.hasBlossom) {
            ctx.fillStyle = '#ffc2dc';
            ctx.beginPath(); ctx.arc(1, -27.5, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff0f7';
            ctx.beginPath(); ctx.arc(1, -27.5, 1.4, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        // 6G. Back-layer Natural Sakura Flower Pockets (reusing forest.flowerSprites!)
        this._renderHighlandFlowers(ctx, camX, camY, logicalW, false, time);

        // 6H. Natural Rustic Log Footbridge ("Edanda") & Ornate Crimson Taiko-bashi Bridge (drawn cleanly over banks!)
        this._renderNaturalEdanda(ctx, camX, camY, logicalW, logicalH, time);
        this._renderCrimsonBridge(ctx, camX, camY, logicalW, logicalH, time);
      }

      // 7. Zig-Zag Living-Branch & Cedar Treehouse Ledges
      for (let i = 0; i < this.ledges.length; i++) {
        const ld = this.ledges[i];
        const sx = ld.x1 - camX;
        const sy = ld.y - camY;
        if (sx + ld.w < -40 || sx > logicalW + 40 || sy < -60 || sy > logicalH + 60) continue;
        const sp = this._getLedgeSprite(ld.w, ld.tier);
        ctx.drawImage(sp, sx - 24, sy - 14);
      }

      // 7B. Climbable Knotted Japanese Hemp Ropes (Easy fast climb up the Sakura Attalaya!)
      this._renderClimbingRopes(ctx, camX, camY, logicalW, logicalH, time);

      // 8. Real-Time Natural Forest Traps (Bamboo Shoots, Vine Logs & Bamboo Blow-Darts)
      this._renderTraps(ctx, camX, camY, logicalW, logicalH, time);
    }

    attachForest(forest) {
      this.forestRef = forest;
    }

    /**
     * Kept as a lightweight hook (Kael's 2 real SVG hands on z:2 naturally clasp the continuous rope on z:1!).
     */
    renderFrontRopeGrip() {
      // Intentionally empty so Kael uses ONLY his 2 real SVG arms/hands with zero duplicate hands!
    }

    /**
     * Foreground Sakura flower pockets + translucent lake surface sheen on the Upper Cloudline Highland!
     */
    renderFrontHighlandFlowers(fgCtx, camX, logicalW, time) {
      if (TOWER_X2 - 80 > camX + logicalW) return;
      this._renderHighlandFlowers(fgCtx, camX, 0, logicalW, true, time);

      // Soft translucent foreground shimmer on the Alpine Lake surface (if visible)
      const lx1 = LAKE_X1 - camX;
      const lx2 = LAKE_X2 - camX;
      if (lx2 > -40 && lx1 < logicalW + 40) {
        const wy = LAKE_WATER_Y;
        fgCtx.fillStyle = 'rgba(130, 218, 240, 0.14)';
        fgCtx.fillRect(Math.max(-20, lx1), wy, Math.min(logicalW + 40, lx2) - Math.max(-20, lx1), 24);
      }
    }
  }

  window.SakuraTimberBastion = SakuraTimberBastion;
})();
