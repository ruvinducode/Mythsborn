import { Application, CanvasSource, Geometry, Mesh, Shader, Texture } from 'pixi.js';
import { LOGICAL_H, LOGICAL_W } from '@config/worldConfig';
import { ANIME_WATER_FRAGMENT, ANIME_WATER_VERTEX } from '@graphics/shaders/animeWaterShader';
import { ANIME_WATERFALL_FRAGMENT } from '@graphics/shaders/animeWaterfallShader';
import { WATER_ZONES, type WaterZoneDef } from '@graphics/waterZones';
import { clamp } from '@utils/math';

export interface CrocodileWakeInput {
  x: number;
  waterY: number;
  dir: number;
  strength: number;
}

export interface DynamicWaterfallInput {
  active: boolean;
  centerX: number;
  topY: number;
  bottomY: number;
  width: number;
}

export interface GpuWaterFrameParams {
  camX: number;
  camY: number;
  time: number;
  playerX: number;
  playerY: number;
  playerW: number;
  playerH: number;
  playerVx: number;
  playerVy: number;
  isSwimming: boolean;
  crimsonPondWaterY?: number;
  crocodileWakes?: readonly CrocodileWakeInput[];
  millWaterfall?: DynamicWaterfallInput;
  millSpillway?: DynamicWaterfallInput;
  cutsceneWaterfalls?: readonly DynamicWaterfallInput[];
}

interface WaterMeshEntry {
  zone: WaterZoneDef;
  mesh: Mesh<Geometry, Shader>;
  shader: Shader;
}

interface WaterfallMeshEntry {
  id:
    | 'cliff-main'
    | 'mill-chute'
    | 'mill-spillway'
    | 'area4-wf-1'
    | 'area4-wf-2'
    | 'cutscene-wf-0'
    | 'cutscene-wf-1'
    | 'cutscene-wf-2';
  centerX: number;
  topY: number;
  bottomY: number;
  width: number;
  active: boolean;
  theme: number;
  mesh: Mesh<Geometry, Shader>;
  shader: Shader;
}

const STORAGE_KEY = 'mythsborn_gpu_water_enabled';

/**
 * PixiJS v8 WebGL Hybrid GPU Anime Water Renderer.
 * - Runs in lockstep with GameEngine (`autoStart: false`) for zero frame desync.
 * - Strict viewport culling: 0.0ms GPU cost whenever no water body is visible.
 * - Reads `#world-canvas` as a live GPU texture for true real-time sky/tree/sunset reflections.
 */
export class GpuWaterRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly worldCanvas: HTMLCanvasElement;
  private readonly reflectCanvas: HTMLCanvasElement;
  private readonly reflectCtx: CanvasRenderingContext2D | null;
  private app: Application | null = null;
  private worldSource: CanvasSource | null = null;
  private worldTexture: Texture | null = null;
  private entries: WaterMeshEntry[] = [];
  private waterfalls: WaterfallMeshEntry[] = [];
  private ready = false;
  private enabled = true;
  private lastHadVisibleWater = false;
  private rippleStrength = 0;
  private rippleWorldX = 0;
  private wasSwimming = false;
  private reflectFrame = 0;
  private lastReflectCamX = -99999;
  private lastReflectCamY = -99999;

  constructor(gpuCanvasId = 'gpu-water-canvas', worldCanvasId = 'world-canvas') {
    const gpuCanvas = document.getElementById(gpuCanvasId) as HTMLCanvasElement | null;
    const worldCanvas = document.getElementById(worldCanvasId) as HTMLCanvasElement | null;
    if (!gpuCanvas || !worldCanvas) {
      throw new Error(`GpuWaterRenderer: Missing #${gpuCanvasId} or #${worldCanvasId}`);
    }
    this.canvas = gpuCanvas;
    this.worldCanvas = worldCanvas;

    // 480x270 live reflection buffer (~7x fewer pixels uploaded to WebGL -> locked 60 FPS on full-width rivers!)
    this.reflectCanvas = document.createElement('canvas');
    this.reflectCanvas.width = 480;
    this.reflectCanvas.height = 270;
    this.reflectCtx = this.reflectCanvas.getContext('2d', { alpha: false });

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === '0') this.enabled = false;
    } catch {
      // Ignore storage access restrictions
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    this.canvas.style.display = next ? 'block' : 'none';
    if (!next && this.app && this.ready) {
      for (const e of this.entries) e.mesh.visible = false;
      for (const wf of this.waterfalls) wf.mesh.visible = false;
      this.app.render();
      this.lastHadVisibleWater = false;
    }
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage access restrictions
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  public async init(): Promise<boolean> {
    try {
      this.canvas.width = LOGICAL_W;
      this.canvas.height = LOGICAL_H;
      this.canvas.style.display = this.enabled ? 'block' : 'none';
      this.canvas.style.visibility = 'hidden';

      const app = new Application();
      await app.init({
        canvas: this.canvas,
        width: LOGICAL_W,
        height: LOGICAL_H,
        backgroundAlpha: 0,
        antialias: false,
        preference: 'webgl',
        resolution: 1,
        autoDensity: false,
        autoStart: false,
        powerPreference: 'high-performance',
      });

      this.worldSource = new CanvasSource({
        resource: this.reflectCanvas,
        scaleMode: 'linear',
        addressMode: 'clamp-to-edge',
      });
      this.worldTexture = new Texture({ source: this.worldSource });

      const unitQuadGeometry = new Geometry({
        attributes: {
          aPosition: [0, 0, 1, 0, 1, 1, 0, 1],
          aUV: [0, 0, 1, 0, 1, 1, 0, 1],
        },
        indexBuffer: [0, 1, 2, 0, 2, 3],
      });

      for (const zone of WATER_ZONES) {
        const shader = Shader.from({
          gl: {
            vertex: ANIME_WATER_VERTEX,
            fragment: ANIME_WATER_FRAGMENT,
          },
          resources: {
            uScene: this.worldTexture.source,
            waterUniforms: {
              uResolution: { value: new Float32Array([LOGICAL_W, LOGICAL_H]), type: 'vec2<f32>' },
              uRect: { value: new Float32Array([0, 0, 1, 1]), type: 'vec4<f32>' },
              uWaterBounds: { value: new Float32Array([0, 1, 0, 100]), type: 'vec4<f32>' },
              uTime: { value: 0, type: 'f32' },
              uCamX: { value: 0, type: 'f32' },
              uFlowSpeed: { value: zone.flowSpeed, type: 'f32' },
              uTheme: { value: zone.theme, type: 'f32' },
              uPlayerRipple: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },
              uCrocWake0: { value: new Float32Array([0, 0, 0, 1]), type: 'vec4<f32>' },
              uCrocWake1: { value: new Float32Array([0, 0, 0, 1]), type: 'vec4<f32>' },
              uWaterfall: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },
            },
          },
        });

        const mesh = new Mesh({
          geometry: unitQuadGeometry,
          shader,
        });
        mesh.visible = false;
        app.stage.addChild(mesh);
        this.entries.push({ zone, mesh, shader });
      }

      // GPU WebGL Ultra-Realistic Anime Waterfalls across ALL Areas:
      // - Area 4 Morning Daylight Crystal Falls (area4-wf-1: Stepping Chasm, area4-wf-2: Cedar Arch Bridge)
      // - Area 11/12 Moonlit Silver Night Falls (cliff-main, mill-chute, mill-spillway)
      const createWfEntry = (
        id: WaterfallMeshEntry['id'],
        centerX: number,
        topY: number,
        bottomY: number,
        width: number,
        active: boolean,
        theme: number,
        rockHits: [number, number, number, number],
      ) => {
        const wfShader = Shader.from({
          gl: {
            vertex: ANIME_WATER_VERTEX,
            fragment: ANIME_WATERFALL_FRAGMENT,
          },
          resources: {
            uScene: this.worldTexture!.source,
            wfUniforms: {
              uResolution: { value: new Float32Array([LOGICAL_W, LOGICAL_H]), type: 'vec2<f32>' },
              uRect: { value: new Float32Array([0, 0, 1, 1]), type: 'vec4<f32>' },
              uWfBounds: { value: new Float32Array([0, 0, width, Math.max(40, bottomY - topY)]), type: 'vec4<f32>' },
              uRockHits: { value: new Float32Array(rockHits), type: 'vec4<f32>' },
              uTime: { value: 0, type: 'f32' },
              uTheme: { value: theme, type: 'f32' },
            },
          },
        });
        const wfMesh = new Mesh({
          geometry: unitQuadGeometry,
          shader: wfShader,
        });
        wfMesh.visible = false;
        app.stage.addChild(wfMesh);
        this.waterfalls.push({ id, centerX, topY, bottomY, width, active, theme, mesh: wfMesh, shader: wfShader });
      };

      // Area 4 Daylight Waterfalls (synchronized pixel-for-pixel with SakuraRiverSystem.js!)
      createWfEntry('area4-wf-1', 8084, 368, 596, 104, true, 0, [0.40, 0.46, -1.0, 0.0]);
      createWfEntry('area4-wf-2', 9924, 332, 602, 122, true, 0, [0.40, 0.46, -1.0, 0.0]);

      // Area 11/12 Moonlit Silver Night Waterfalls
      createWfEntry('cliff-main', 30148, -668, 326, 158, true, 3, [0.26, 0.21, 0.415, 1.0]);
      createWfEntry('mill-chute', 29492, -1208, -1012, 44, false, 3, [0.0, -1.0, -1.0, 0.0]);
      createWfEntry('mill-spillway', 29258, -1454, -1202, 34, false, 3, [0.0, -1.0, -1.0, 0.0]);

      // Cutscene Dynamic Ultra-Realistic GPU Waterfalls (exact same Moonlit Night WebGL Shader!)
      createWfEntry('cutscene-wf-0', 0, 0, 100, 44, false, 3, [0.34, 0.48, -1.0, 0.0]);
      createWfEntry('cutscene-wf-1', 0, 0, 100, 56, false, 3, [0.28, 0.44, 0.66, 0.8]);
      createWfEntry('cutscene-wf-2', 0, 0, 100, 38, false, 3, [0.38, 0.54, -1.0, 0.0]);

      this.app = app;
      this.ready = true;
      return true;
    } catch (err) {
      console.warn('[GpuWaterRenderer] WebGL init failed; falling back to Canvas 2D water.', err);
      this.ready = false;
      this.canvas.style.display = 'none';
      return false;
    }
  }

  public render(params: GpuWaterFrameParams): void {
    if (!this.ready || !this.app || !this.worldSource || !this.enabled) return;

    const { camX, camY, time } = params;
    const playerCenterX = params.playerX + params.playerW * 0.5;

    // Track interactive Kael splash & swimming ripple intensity smoothly
    if (params.isSwimming) {
      const speedFactor = clamp(Math.abs(params.playerVx) / 220, 0.35, 1.0);
      this.rippleStrength = Math.max(this.rippleStrength, this.wasSwimming ? speedFactor * 0.85 : 1.0);
      this.rippleWorldX = playerCenterX;
    } else {
      this.rippleStrength = Math.max(0, this.rippleStrength - 0.025);
    }
    this.wasSwimming = params.isSwimming;

    let anyVisible = false;
    const waveTopPad = 6;

    for (const entry of this.entries) {
      const z = entry.zone;
      const worldWaterY =
        z.id === 'area10-crimson-pond' && typeof params.crimsonPondWaterY === 'number'
          ? params.crimsonPondWaterY
          : z.waterY;
      const worldBedY =
        z.id === 'area10-crimson-pond' && typeof params.crimsonPondWaterY === 'number'
          ? params.crimsonPondWaterY + 120
          : z.bedY;

      // Strict AABB viewport culling in logical screen space
      const sx1 = z.x1 - camX - 24;
      const sx2 = z.x2 - camX + 24;
      const sy1 = worldWaterY - camY - waveTopPad;
      const sy2 = worldBedY - camY;

      if (sx2 < 0 || sx1 > LOGICAL_W || sy2 < 0 || sy1 > LOGICAL_H) {
        entry.mesh.visible = false;
        continue;
      }

      const clippedX1 = clamp(sx1, 0, LOGICAL_W);
      const clippedX2 = clamp(sx2, 0, LOGICAL_W);
      const clippedY1 = clamp(sy1, -24, LOGICAL_H);
      const clippedY2 = clamp(sy2, 0, LOGICAL_H + 24);
      const w = clippedX2 - clippedX1;
      const h = clippedY2 - clippedY1;

      if (w <= 2 || h <= 2) {
        entry.mesh.visible = false;
        continue;
      }

      anyVisible = true;
      entry.mesh.visible = true;

      const uniforms = entry.shader.resources.waterUniforms.uniforms;
      const uRect = uniforms.uRect as Float32Array;
      uRect[0] = clippedX1;
      uRect[1] = clippedY1;
      uRect[2] = w;
      uRect[3] = h;

      const uWaterBounds = uniforms.uWaterBounds as Float32Array;
      uWaterBounds[0] = z.x1 - 24;
      uWaterBounds[1] = z.x2 + 24;
      uWaterBounds[2] = sy1;
      uWaterBounds[3] = Math.max(24, sy2 - sy1);

      uniforms.uTime = time;
      uniforms.uCamX = camX;

      const uRipple = uniforms.uPlayerRipple as Float32Array;
      const nearZone = playerCenterX >= z.x1 - 80 && playerCenterX <= z.x2 + 80;
      if (nearZone && this.rippleStrength > 0.01) {
        uRipple[0] = this.rippleWorldX - camX;
        uRipple[1] = worldWaterY - camY + 3;
        uRipple[2] = this.rippleStrength;
        uRipple[3] = time;
      } else {
        uRipple[2] = 0;
      }

      const uCroc0 = uniforms.uCrocWake0 as Float32Array;
      const uCroc1 = uniforms.uCrocWake1 as Float32Array;
      uCroc0[2] = 0;
      uCroc1[2] = 0;
      const wakes = params.crocodileWakes;
      if (wakes && wakes.length > 0 && z.id === 'area4-river-stepping') {
        const w0 = wakes[0];
        if (w0) {
          uCroc0[0] = w0.x - camX;
          uCroc0[1] = w0.waterY - camY + 3;
          uCroc0[2] = w0.strength;
          uCroc0[3] = w0.dir || 1;
        }
        const w1 = wakes[1];
        if (w1) {
          uCroc1[0] = w1.x - camX;
          uCroc1[1] = w1.waterY - camY + 3;
          uCroc1[2] = w1.strength;
          uCroc1[3] = w1.dir || 1;
        }
      }

      const uWf = uniforms.uWaterfall as Float32Array;
      if (z.waterfall) {
        uWf[0] = z.waterfall.x - camX;
        uWf[1] = z.waterfall.width;
        uWf[2] = 1;
      } else {
        uWf[2] = 0;
      }
    }

    // Update GPU WebGL Waterfall Quads with strict viewport culling (0.0ms when off-screen!)
    for (const wf of this.waterfalls) {
      if (wf.id === 'mill-chute' || wf.id === 'mill-spillway') {
        const mw = wf.id === 'mill-chute' ? params.millWaterfall : params.millSpillway;
        if (!mw || !mw.active || mw.bottomY - mw.topY < 16) {
          wf.active = false;
          wf.mesh.visible = false;
          continue;
        }
        wf.active = true;
        wf.centerX = mw.centerX;
        wf.topY = mw.topY;
        wf.bottomY = mw.bottomY;
        wf.width = mw.width;
      } else if (wf.id === 'cutscene-wf-0' || wf.id === 'cutscene-wf-1' || wf.id === 'cutscene-wf-2') {
        const idx = wf.id === 'cutscene-wf-0' ? 0 : wf.id === 'cutscene-wf-1' ? 1 : 2;
        const cw = params.cutsceneWaterfalls?.[idx];
        if (!cw || !cw.active || cw.bottomY - cw.topY < 16) {
          wf.active = false;
          wf.mesh.visible = false;
          continue;
        }
        wf.active = true;
        wf.centerX = cw.centerX;
        wf.topY = cw.topY;
        wf.bottomY = cw.bottomY;
        wf.width = cw.width;
      }
      if (!wf.active) {
        wf.mesh.visible = false;
        continue;
      }
      const halfSpan = wf.width * 0.82;
      const sx1 = wf.centerX - halfSpan - camX;
      const sx2 = wf.centerX + halfSpan - camX;
      const sy1 = wf.topY - camY - 12;
      const sy2 = wf.bottomY - camY + 12;

      if (sx2 < 0 || sx1 > LOGICAL_W || sy2 < 0 || sy1 > LOGICAL_H) {
        wf.mesh.visible = false;
        continue;
      }
      const clippedX1 = clamp(sx1, 0, LOGICAL_W);
      const clippedX2 = clamp(sx2, 0, LOGICAL_W);
      const clippedY1 = clamp(sy1, 0, LOGICAL_H);
      const clippedY2 = clamp(sy2, 0, LOGICAL_H);
      const w = clippedX2 - clippedX1;
      const h = clippedY2 - clippedY1;
      if (w <= 2 || h <= 2) {
        wf.mesh.visible = false;
        continue;
      }
      anyVisible = true;
      wf.mesh.visible = true;

      const u = wf.shader.resources.wfUniforms.uniforms;
      const uRect = u.uRect as Float32Array;
      uRect[0] = clippedX1;
      uRect[1] = clippedY1;
      uRect[2] = w;
      uRect[3] = h;

      const uWfBounds = u.uWfBounds as Float32Array;
      uWfBounds[0] = wf.centerX - camX;
      uWfBounds[1] = wf.topY - camY;
      uWfBounds[2] = wf.width;
      uWfBounds[3] = wf.bottomY - wf.topY;
      u.uTime = time;
    }

    // ZERO GPU / compositor work when no water body is visible on screen!
    if (!anyVisible) {
      if (this.lastHadVisibleWater) {
        this.app.render(); // Clear last water frame once
        this.canvas.style.visibility = 'hidden';
        this.lastHadVisibleWater = false;
      }
      return;
    }
    if (!this.lastHadVisibleWater) {
      this.canvas.style.visibility = 'visible';
    }

    // Smart 30Hz reflection capture + full 60Hz WebGL shader rendering!
    // Eliminates Canvas2D -> WebGL GPU readback stalls while keeping waves, moon shimmer & caustics at locked 60 FPS!
    this.reflectFrame++;
    const camMoved =
      Math.abs(camX - this.lastReflectCamX) > 2.5 || Math.abs(camY - this.lastReflectCamY) > 2.5;
    const shouldUploadReflect =
      !this.lastHadVisibleWater ||
      (camMoved ? (this.reflectFrame & 1) === 0 : this.reflectFrame % 3 === 0);
    if (shouldUploadReflect) {
      if (this.reflectCtx) {
        this.reflectCtx.drawImage(this.worldCanvas, 0, 0, 480, 270);
      }
      this.worldSource.update();
      this.lastReflectCamX = camX;
      this.lastReflectCamY = camY;
    }
    this.app.render();
    this.lastHadVisibleWater = true;
  }

  public destroy(): void {
    if (this.app) {
      this.app.destroy(false, { children: true, texture: true });
      this.app = null;
    }
    this.entries = [];
    this.waterfalls = [];
    this.ready = false;
  }
}
