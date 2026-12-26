import type { AreaDefinition, EveningCloudInstance, SurfaceType } from '@/types/game';

export const LOGICAL_W = 1280;
export const LOGICAL_H = 720;
export const WORLD_WIDTH = 33400; // 3,340m Sakura Adventure + Moonlit Winch Cliff & Great Moonlit River
export const BASE_GROUND_Y = 560;
export const GRAVITY = 1650;
export const RENDER_DPR = 1; // Crisp 1280x720 logical buffers scaled smoothly by GPU #stage-scaler
export const HOLD_MOVE_MS = 155;
export const CHECKPOINT_KEY = 'sakura_world_checkpoint_v1';

export const AREAS: readonly AreaDefinition[] = [
  { num: 1, x1: 0, x2: 2400, name: 'Sakura Grassland', sub: 'Open Meadows • Wildflowers • Gentle Hills' },
  { num: 2, x1: 2400, x2: 5000, name: 'Forest Hiking Trail', sub: 'Uphill & Downhill Paths • Roots, Stones & Bushes' },
  { num: 3, x1: 5000, x2: 7900, name: 'Rocky Mountain Path', sub: 'Elevated Platforms • Cliff Walls • Fallen Trunks' },
  { num: 4, x1: 7900, x2: 10640, name: 'River Crossing', sub: 'Wide Waterfall Jumps • 3-Vine Swing • Cedar Bridge' },
  { num: 5, x1: 10640, x2: 13400, name: 'Deep Sakura Forest', sub: 'Dense Blossom Canopy • Hidden Elevated Routes' },
  { num: 6, x1: 13400, x2: 15650, name: 'Scenic Mountain Viewpoint', sub: 'Ancient Sakura Tree • Distant Snow-Capped Peak' },
  { num: 7, x1: 15650, x2: 16440, name: 'Ancient Sakura Attalaya', sub: 'Giant Living Sakura Treehouse • Dodge Bamboo, Vine Logs & Darts!' },
  { num: 8, x1: 16440, x2: 17860, name: 'Cloudline Highland', sub: 'High-Altitude Summit Plateau Above the Clouds' },
  { num: 9, x1: 17860, x2: 21200, name: 'Alpine Lake & Bandit Bridge', sub: 'Fallen-Trunk Edanda • 8 Bandits Ambush Across the Crystal Lake!' },
  { num: 10, x1: 21200, x2: 28400, name: 'Crimson Sakura Citadel', sub: 'Sakura Evening Trail • Rolling Slopes & Multi-Tier Pagoda Fortress!' },
  { num: 11, x1: 28400, x2: 30050, name: 'Moonlit Winch Cliff', sub: 'Starry Night Cliffside • Counterweight Lift & Climbing Puzzle Tower' },
  { num: 12, x1: 30050, x2: 95000, name: 'Great Moonlit River', sub: 'Ultra-Realistic Moonlit Waters • Lantern Pier & Ferry to the Village' },
];

export const EVENING_CLOUD_INSTANCES: readonly EveningCloudInstance[] = [
  { x0: -110, y: -26, scale: 0.72, speed: 6.0, parallax: 0.026, alpha: 0.88 },
  { x0: 840, y: -18, scale: 0.74, speed: 5.0, parallax: 0.022, alpha: 0.88 },
  { x0: 1180, y: 26, scale: 0.64, speed: 7.4, parallax: 0.034, alpha: 0.76 },
];

export function getSurfaceType(x: number, y: number): SurfaceType {
  if (x >= 28820 && x <= 30360) return y < -805 || y > 200 ? 'wood' : 'stone';
  if (x >= 27000 && y < -825) return 'stone';
  if (x >= 21200 && y < -520) return 'grass';
  if (x >= 17890 && x <= 18910 && y < -520) return 'wood';
  if (x >= 9896 && x <= 10464 && y > 350) return 'wood';
  if (x >= 16420 && y < -520) return 'stone';
  return 'grass';
}
