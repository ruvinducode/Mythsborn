/**
 * Studio-Grade GPU WebGL Anime Waterfall GLSL Shader (Makoto Shinkai / Ori / Ghibli style)
 * Rendered via PixiJS v8 WebGL directly inside GpuWaterRenderer at locked 60 FPS!
 *
 * Features:
 * - Live Screen-Space Cliff Refraction (uScene) warping the wet basalt rocks behind the torrent
 * - Organic gravity-accelerated multi-octave cascading FBM water braids & turbulent lace
 * - Curved tumbling white-water crest at the mountain rock spout
 * - Localized mid-cliff rock split turbulence & Snag Ledge splash mist
 * - Crisp Full-Moon diamond specular glints & silver Fresnel edges
 * - Volumetric aerated plunge-pool mist & churning foam fusing seamlessly into the GPU Night River
 */

export const ANIME_WATERFALL_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUV;
varying vec2 vScreenPos;

uniform sampler2D uScene;
uniform vec2 uResolution;
uniform vec4 uRect;      // (x, y, w, h) clipped visible quad in logical 1280x720 coords
uniform vec4 uWfBounds;  // (screenWfCenterX, screenWfTopY, fullWfWidth, fullWfHeight)
uniform vec4 uRockHits;  // (midRockNx, midRockNy, ledgeNy, ledgeStrength) — negative ny disables hit
uniform float uTime;
uniform float uTheme;    // 0.0 = Sunlit Morning Crystal Turquoise (Area 4), 3.0 = Moonlit Silver Night (Area 11/12)

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Fast 3-octave directional turbulent FBM tuned for silky 60 FPS waterfall cascades
float wfFbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * vec2(2.05, 1.95) + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}

void main() {
  float cx = uWfBounds.x;
  float topY = uWfBounds.y;
  float fullW = max(20.0, uWfBounds.z);
  float fullH = max(40.0, uWfBounds.w);

  // Normalized waterfall coordinates: nx in [-1..1] across width, ny in [0..1] from spout top to river plunge
  float nx = (vScreenPos.x - cx) / (fullW * 0.5);
  float ny = (vScreenPos.y - topY) / fullH;
  if (ny < -0.02 || ny > 1.04) discard;

  // Gravity acceleration warp: water stretches and accelerates downward smoothly
  float gravY = ny + ny * ny * 0.32;
  // Height-aware vertical noise scale (1.0 on tall 994px cliff waterfall; silky un-squashed braids on 220-270px falls!)
  float hScale = clamp(fullH / 994.0, 0.36, 1.15);
  float spdScale = mix(0.84, 1.0, clamp((hScale - 0.36) / 0.64, 0.0, 1.0));

  // Organic domain-warped silhouette edges (widens subtly toward the booming plunge pool!)
  float edgeWave =
    (vnoise(vec2(ny * 10.5 * hScale - uTime * 3.4 * spdScale, 2.3)) - 0.5) * 0.14 +
    (vnoise(vec2(ny * 22.0 * hScale - uTime * 5.8 * spdScale, 7.1)) - 0.5) * 0.06;
  float halfWidth = mix(0.68, 0.92, clamp(ny, 0.0, 1.0)) + edgeWave;

  // Soft volumetric mist halo extends slightly wider than core water torrent
  float distEdge = abs(nx) / max(0.25, halfWidth);
  float coreMask = 1.0 - smoothstep(0.64, 1.04, distEdge);
  float sprayMask = 1.0 - smoothstep(0.75, 1.38, distEdge);

  // Curved top spout lip & soft bottom plunge-pool merge
  float topArc = smoothstep(-0.01, 0.045, ny - nx * nx * 0.025);
  float botFade = 1.0 - smoothstep(0.955, 1.035, ny);
  float overallMask = topArc * botFade;
  if (overallMask * sprayMask <= 0.004) discard;

  // --- 1. MULTI-SCALE CASCADING FLUID TURBULENCE (3 PARALLAX SPEEDS!) ---
  // Slow deep water-sheet surge
  vec2 uv1 = vec2(nx * 4.2, gravY * 7.5 * hScale - uTime * 2.65 * spdScale);
  float warp = (vnoise(vec2(nx * 2.6, ny * 6.0 * hScale - uTime * 1.9 * spdScale)) - 0.5) * 0.65;
  float flow1 = wfFbm(uv1 + vec2(warp, 0.0));

  // Fast fine silver-white cascading braids & filaments
  vec2 uv2 = vec2(nx * 10.5 + warp * 1.4, gravY * 14.5 * hScale - uTime * 4.85 * spdScale);
  float flow2 = wfFbm(uv2);

  // Ultra-fine shimmering droplet spray streaks
  vec2 uv3 = vec2(nx * 22.0 - warp * 0.9, gravY * 24.0 * hScale - uTime * 7.1 * spdScale);
  float flow3 = vnoise(uv3);

  // --- 2. LIVE SCREEN-SPACE CLIFF ROCK REFRACTION (uScene) ---
  vec2 sceneUV = vScreenPos / uResolution;
  vec2 refractOff = vec2(
    (flow1 - 0.5) * 0.016 + (flow2 - 0.5) * 0.008,
    (flow2 - 0.5) * 0.024 + 0.012
  ) * coreMask;
  vec3 bgRock = texture2D(uScene, clamp(sceneUV + refractOff, vec2(0.002), vec2(0.998))).rgb;

  // --- 3. PHYSICAL WATERFALL COLORING (SUNLIT MORNING TURQUOISE vs MOONLIT SILVER NIGHT!) ---
  // Real waterfalls start as denser crystal-aqua water near the lip, then break apart under gravity
  // into airy, lacy, luminous pure-white translucent mist & shimmering spray toward the bottom!
  float lowerAir = smoothstep(0.36, 0.96, ny);
  float bottomMist = smoothstep(0.66, 1.0, ny);
  float isDay = 1.0 - step(0.5, uTheme); // 1.0 for Morning Daylight (Area 4), 0.0 for Moonlit Night (Area 11/12)

  vec3 nightDeep = mix(vec3(0.08, 0.27, 0.45), vec3(0.42, 0.60, 0.72), lowerAir * 0.65);
  vec3 nightMid  = mix(vec3(0.30, 0.66, 0.86), vec3(0.76, 0.89, 0.96), lowerAir * 0.72);
  vec3 dayDeep   = mix(vec3(0.11, 0.54, 0.76), vec3(0.50, 0.82, 0.92), lowerAir * 0.65);
  vec3 dayMid    = mix(vec3(0.40, 0.86, 0.97), vec3(0.86, 0.97, 1.00), lowerAir * 0.72);

  vec3 deepAqua = mix(nightDeep, dayDeep, isDay);
  vec3 midCyan  = mix(nightMid, dayMid, isDay);
  vec3 crestSilver = mix(vec3(0.86, 0.95, 1.0), vec3(0.93, 0.99, 1.0), isDay);
  vec3 pureWhiteMist = mix(vec3(0.98, 0.995, 1.0), vec3(0.995, 1.0, 1.0), isDay);
  vec3 rockTint = mix(vec3(0.72, 0.92, 1.08), vec3(0.82, 0.98, 1.06), isDay);

  // Translucent refracted water body — grows more transparent & airy as it falls!
  float rockBlend = mix(0.68, 0.34, lowerAir);
  vec3 waterBody = mix(bgRock * rockTint, mix(deepAqua, midCyan, flow1 * 0.8 + 0.2), rockBlend);

  // Delicate aerated white-water cascading curtains & wispy spray braids
  float braid = smoothstep(0.40, 0.84, flow1 * 0.48 + flow2 * 0.52);
  float fineStreaks = smoothstep(0.52, 0.88, flow2 * 0.58 + flow3 * 0.42);
  float gossamerVeil = smoothstep(0.28, 0.82, flow1 * 0.6 + flow3 * 0.4) * lowerAir;

  // Tumbling white-water crest at the curved stone spout (top 9%)
  float crestZone = exp(-max(0.0, ny) * 16.5) * coreMask;
  float crestFoam = crestZone * smoothstep(0.22, 0.70, flow2 + 0.30);

  // Localized mid-cliff protruding mossy boulder split turbulence (enabled per waterfall via uRockHits.y > 0)
  float midSplash = 0.0;
  if (uRockHits.y > 0.01) {
    vec2 midRockD = vec2((nx - uRockHits.x) * 2.15, (ny - uRockHits.y) * (10.0 + 4.0 * hScale));
    midSplash = exp(-dot(midRockD, midRockD) * 1.1) * smoothstep(0.20, 0.74, flow2 + 0.28);
  }

  // Optional Cliff Snag Ledge crashing white spray mist (enabled on Area 12 via uRockHits.w > 0)
  float ledgeSplash = 0.0;
  if (uRockHits.w > 0.01) {
    ledgeSplash = exp(-pow((ny - uRockHits.z) * 14.5, 2.0)) * coreMask * (0.45 + 0.55 * flow2) * uRockHits.w;
  }

  // Booming plunge-pool aerated white mist & gossamer spray cloud at river surface (bottom 22%)
  float plungeZone = smoothstep(0.74, 0.99, ny);
  float plungeMist = plungeZone * smoothstep(0.14, 0.76, flow1 * 0.55 + flow2 * 0.45 + 0.18);

  // Combine translucent water body + luminous airy white lower veils + foam surges
  float foamAmt = clamp(
    braid * 0.62 +
    fineStreaks * 0.48 +
    gossamerVeil * 0.55 +
    crestFoam * 0.90 +
    midSplash * 0.88 +
    ledgeSplash * 0.58 +
    plungeMist * 0.92,
    0.0,
    1.0
  );

  // Smooth shift toward clean luminous white-silver in the lower half!
  vec3 color = mix(waterBody, crestSilver, clamp(braid * 0.78 + lowerAir * 0.42, 0.0, 1.0));
  color = mix(color, pureWhiteMist, clamp(smoothstep(0.38, 0.92, foamAmt) + bottomMist * 0.35, 0.0, 1.0));

  // Crisp Sun / Full-Moon diamond specular glints twinkling on fastest water droplets!
  float sparkleNoise = vnoise(vec2(nx * 32.0, gravY * 42.0 * hScale - uTime * 9.6 * spdScale));
  float diamondGlint = pow(clamp(sparkleNoise, 0.0, 1.0), 10.0) * (0.55 + 0.45 * foamAmt) * coreMask;
  vec3 glintTint = mix(vec3(0.97, 0.995, 1.0), vec3(1.0, 0.985, 0.91), isDay);
  color += glintTint * diamondGlint * mix(1.55, 1.85, isDay);

  // Soft translucent white mist veil along feathered spray margins & lower plunge pool
  float mistVeil = (sprayMask - coreMask * 0.58) * (0.26 + 0.38 * flow1) + plungeZone * sprayMask * 0.48;
  color = mix(color, pureWhiteMist, clamp(mistVeil * 0.72 + lowerAir * 0.25, 0.0, 0.85));

  // Final alpha: crisp glistening upper cascade -> progressively airier, more transparent milky-white mist near bottom!
  float coreDensity = mix(0.74, 0.44, lowerAir) + foamAmt * mix(0.22, 0.34, lowerAir);
  float alpha = clamp(
    (coreMask * coreDensity + mistVeil * (0.42 + bottomMist * 0.18)) * overallMask,
    0.0,
    mix(0.94, 0.78, bottomMist)
  );

  gl_FragColor = vec4(color * alpha, alpha);
}
`;
