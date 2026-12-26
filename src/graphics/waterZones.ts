export type WaterThemeId = 0 | 1 | 2 | 3; // 0 = Morning Turquoise, 1 = Alpine Crystal, 2 = Crimson Sunset, 3 = Ultra-Realistic Moonlit Night River

export interface WaterZoneDef {
  readonly id: string;
  readonly x1: number;
  readonly x2: number;
  readonly waterY: number;
  readonly bedY: number;
  readonly flowSpeed: number;
  readonly theme: WaterThemeId;
  readonly waterfall?: {
    readonly x: number;
    readonly width: number;
  };
}

/**
 * Exact world-space water bodies synchronized with SakuraRiverSystem,
 * SakuraBastionHighlandTerrain (Alpine Lake) & SakuraBastionCrimsonPond.
 */
export const WATER_ZONES: readonly WaterZoneDef[] = [
  {
    id: 'area4-river-stepping',
    x1: 8040,
    x2: 9360,
    waterY: 588,
    bedY: 696,
    flowSpeed: 58,
    theme: 0,
    waterfall: { x: 8045, width: 78 },
  },
  {
    id: 'area4-river-bridge',
    x1: 9880,
    x2: 10480,
    waterY: 594,
    bedY: 704,
    flowSpeed: 64,
    theme: 0,
    waterfall: { x: 9878, width: 92 },
  },
  {
    id: 'area9-alpine-lake',
    x1: 17940,
    x2: 18860,
    waterY: -742,
    bedY: -622,
    flowSpeed: 22,
    theme: 1,
  },
  {
    id: 'area10-crimson-pond',
    x1: 23980,
    x2: 24460,
    waterY: -694,
    bedY: -574,
    flowSpeed: 16,
    theme: 2,
  },
  {
    id: 'area12-moonlit-river',
    x1: 29730,
    x2: 95000,
    waterY: 304,
    bedY: 560,
    flowSpeed: 42,
    theme: 3,
    waterfall: { x: 30095, width: 112 },
  },
];
