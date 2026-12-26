/**
 * Studio-Grade Anime Water GLSL Shader (Makoto Shinkai / Ori style)
 * Designed for PixiJS v8 WebGL Mesh rendering over #world-canvas.
 *
 * Features:
 * - Live Screen-Space Reflection (SSR) reading the real #world-canvas sky, trees, sun & pagoda
 * - Multi-octave world-anchored wave distortion & underwater refraction
 * - Dual-layer animated Voronoi light caustics
 * - Specular sun diamond sparkles (Morning Turquoise, Alpine Crystal, Evening Crimson Sunset)
 * - Interactive Kael swimming / splash ripples
 * - Waterfall plunge-pool churn, aerated foam & mist glow
 */

export const ANIME_WATER_VERTEX = /* glsl */ `
precision highp float;

attribute vec2 aPosition;
attribute vec2 aUV;

uniform vec2 uResolution;
uniform vec4 uRect; // (x, y, w, h) in logical 1280x720 coordinates

varying vec2 vUV;
varying vec2 vScreenPos;

void main() {
  vUV = aUV;
  vec2 px = uRect.xy + aPosition * uRect.zw;
  vScreenPos = px;

  // Direct pixel-exact mapping to WebGL clip space (Y flipped top-down to match Canvas 2D)
  vec2 ndc = vec2(
    (px.x / uResolution.x) * 2.0 - 1.0,
    1.0 - (px.y / uResolution.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

export const ANIME_WATER_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUV;
varying vec2 vScreenPos;

uniform sampler2D uScene;
uniform vec2 uResolution;
uniform vec4 uRect;          // (x, y, w, h) clipped visible quad in logical 1280x720 pixels
uniform vec4 uWaterBounds;   // (worldBankX1, worldBankX2, screenWaterTopY, fullWaterHeight)
uniform float uTime;
uniform float uCamX;
uniform float uFlowSpeed;
uniform float uTheme;        // 0 = Morning River, 1 = Alpine Lake, 2 = Crimson Sunset Pond
uniform vec4 uPlayerRipple;  // (screenX, screenY, strength 0..1, phase)
uniform vec4 uCrocWake0;     // (screenX, screenY, strength 0..1, dir -1/1)
uniform vec4 uCrocWake1;     // (screenX, screenY, strength 0..1, dir -1/1)
uniform vec4 uWaterfall;     // (screenX, width, active 0/1, 0)

// --- Fast Procedural Hash & Smooth Value Noise ---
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

// --- Fast Dual-Octave Voronoi-Style Underwater Caustics (2x faster for locked 60 FPS on wide rivers!) ---
float causticLayer(vec2 uv, float t) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.0056;
  for (int n = 0; n < 2; n++) {
    float tn = t * (1.0 - (2.4 / float(n + 1)));
    i = p + vec2(
      cos(tn - i.x) + sin(tn + i.y),
      sin(tn - i.y) + cos(tn + i.x)
    );
    c += 1.0 / length(vec2(
      p.x / (sin(i.x + tn) / inten),
      p.y / (cos(i.y + tn) / inten)
    ));
  }
  c *= 0.5;
  c = 1.15 - pow(c, 1.35);
  return clamp(pow(abs(c), 6.5), 0.0, 1.0);
}

// --- Multi-Octave Animated Wave Height for Surface Edge & Normals ---
float waveHeight(float worldX, float t, float flow) {
  float x1 = worldX * 0.024 - t * (1.5 + flow * 0.022);
  float x2 = worldX * 0.058 + t * (1.15 - flow * 0.014);
  float x3 = worldX * 0.115 - t * 2.45;
  return sin(x1) * 1.85 + sin(x2) * 0.95 + cos(x3) * 0.45;
}

void main() {
  // World-space anchored X coordinate (waves never slide with camera!)
  float worldX = vScreenPos.x + uCamX;
  float depthPx = vScreenPos.y - uWaterBounds.z;

  // Dynamic undulating surface waterline (top ~6px padding absorbs wave peaks cleanly)
  float surfWave = waveHeight(worldX, uTime, uFlowSpeed);

  // Interactive Kael splash / swim surface disturbance
  float rippleBoost = 0.0;
  float rippleRing = 0.0;
  if (uPlayerRipple.z > 0.01) {
    float dx = vScreenPos.x - uPlayerRipple.x;
    float dy = (vScreenPos.y - uPlayerRipple.y) * 2.6;
    float dist = sqrt(dx * dx + dy * dy);
    float falloff = exp(-dist * 0.014) * uPlayerRipple.z;
    rippleBoost = sin(dist * 0.24 - uTime * 9.5) * 2.4 * falloff;
    rippleRing = pow(max(0.0, sin(dist * 0.28 - uTime * 8.5)), 4.0) * falloff;
  }

  // Half-submerged prowling crocodile GPU wakes (parts live reflections & adds trailing V-ripples!)
  for (int cw = 0; cw < 2; cw++) {
    vec4 wake = cw == 0 ? uCrocWake0 : uCrocWake1;
    if (wake.z > 0.01) {
      float cdx = (vScreenPos.x - wake.x) * wake.w; // + ahead of snout, - behind tail
      float cdy = (vScreenPos.y - wake.y) * 3.1;
      // Elongated wake corridor trailing behind the crocodile
      float wakeX = cdx < 0.0 ? cdx * 0.42 : cdx * 1.15;
      float cdist = sqrt(wakeX * wakeX + cdy * cdy);
      float cfalloff = exp(-cdist * 0.018) * wake.z;
      rippleBoost += sin(cdist * 0.26 - uTime * 7.2) * 1.65 * cfalloff;
      rippleRing += pow(max(0.0, sin(cdist * 0.30 - uTime * 6.8)), 4.0) * cfalloff * 0.72;
    }
  }

  // Waterfall plunge-pool surface boil
  float wfTurbulence = 0.0;
  float wfFoam = 0.0;
  if (uWaterfall.z > 0.5) {
    float wfCenter = uWaterfall.x + uWaterfall.y * 0.5;
    float wfDx = abs(vScreenPos.x - wfCenter) / max(18.0, uWaterfall.y * 0.72);
    float wfRadial = exp(-wfDx * wfDx * 1.45);
    float boilNoise = vnoise(vec2(worldX * 0.09, uTime * 5.2));
    wfTurbulence = wfRadial * (2.6 + boilNoise * 2.2) * exp(-max(0.0, depthPx) * 0.045);
    float depthFade = exp(-max(0.0, depthPx - 4.0) * 0.075);
    wfFoam = wfRadial * depthFade * smoothstep(0.28, 0.76, boilNoise + 0.28);
  }

  float surfaceOffset = 5.0 + surfWave + rippleBoost * 0.45 + sin(uTime * 11.0 + worldX * 0.14) * wfTurbulence * 0.4;
  float localY = depthPx - surfaceOffset;

  // Discard pixels above the animated wave crest (crisp anti-aliased waterline!)
  float surfaceMask = smoothstep(-1.4, 1.2, localY);
  if (surfaceMask <= 0.002) {
    discard;
  }

  float waterH = max(24.0, uWaterBounds.w - surfaceOffset);
  float depthNorm = clamp(localY / waterH, 0.0, 1.0);

  // --- Soft World-Space Bank & Bottom Feathering (ZERO boxy seams even when scrolled!) ---
  float edgeFeather = 28.0;
  float leftMask = smoothstep(0.0, edgeFeather, worldX - uWaterBounds.x);
  float rightMask = smoothstep(0.0, edgeFeather, uWaterBounds.y - worldX);
  float bottomMask = 1.0 - smoothstep(0.84, 1.0, depthNorm);
  float bankMask = leftMask * rightMask * bottomMask;

  // --- Screen-Space UV for Live Scene Sampling ---
  vec2 screenUV = vScreenPos / uResolution;
  float waterLineUV = (uWaterBounds.z + surfaceOffset) / uResolution.y;

  // Multi-scale ripple normal field (anchored to worldX + current flow!)
  vec2 flowUV = vec2(worldX * 0.015 - uTime * (0.28 + uFlowSpeed * 0.006), depthNorm * 4.8);
  float n1 = vnoise(flowUV * 1.8 + vec2(0.0, uTime * 0.35));
  float n2 = vnoise(flowUV * 4.2 - vec2(uTime * 0.55, uTime * 0.22));
  float rippleField = (n1 * 0.65 + n2 * 0.35) - 0.5;

  // Horizontal wave shimmer increases naturally with depth + interactive ripples
  float distortScale = (0.0028 + depthNorm * 0.0095) + rippleRing * 0.006 + wfTurbulence * 0.0022;
  float waveDx = (sin(worldX * 0.045 + depthNorm * 14.0 - uTime * 3.2) * 0.55 + rippleField * 1.25) * distortScale;
  float waveDy = (cos(worldX * 0.032 + depthNorm * 11.0 + uTime * 2.4) * 0.45 + rippleField) * (distortScale * 0.42);

  // 1. LIVE UNDERWATER REFRACTION (keeps riverbed pebbles, plants, fish & crocodiles crisp & wavy!)
  vec2 refractUV = clamp(screenUV + vec2(waveDx * 0.45, waveDy * 0.55), vec2(0.002), vec2(0.998));
  vec3 underCol = texture2D(uScene, refractUV).rgb;

  // 2. LIVE SCREEN-SPACE MIRROR REFLECTION of Sky, Sakura Trees, Sunset Sun & Pagoda!
  float reflectSpan = (screenUV.y - waterLineUV) * 1.35;
  vec2 reflectUV = vec2(
    clamp(screenUV.x + waveDx * 1.55, 0.003, 0.997),
    clamp(waterLineUV - reflectSpan + waveDy * 1.1, 0.004, max(0.006, waterLineUV - 0.003))
  );
  // Subtle anime chromatic shimmer on reflected highlights
  vec3 reflCol;
  reflCol.r = texture2D(uScene, clamp(reflectUV + vec2(0.0012, 0.0), 0.002, 0.998)).r;
  reflCol.g = texture2D(uScene, reflectUV).g;
  reflCol.b = texture2D(uScene, clamp(reflectUV - vec2(0.0012, 0.0), 0.002, 0.998)).b;

  // --- Theme Palettes (Morning Turquoise River / Alpine Crystal Lake / Crimson Sunset Pond) ---
  vec3 shallowTint;
  vec3 deepTint;
  vec3 causticTint;
  vec3 sparkleTint;
  vec3 crestTint;

  if (uTheme < 0.5) {
    // Area 4: Serene Morning Sakura Turquoise River
    shallowTint = vec3(0.28, 0.80, 0.86);
    deepTint    = vec3(0.06, 0.27, 0.44);
    causticTint = vec3(0.76, 0.98, 1.00);
    sparkleTint = vec3(1.00, 0.99, 0.96);
    crestTint   = vec3(0.90, 0.99, 1.00);
  } else if (uTheme < 1.5) {
    // Area 9: High-Altitude Crystal Alpine Sakura Lake
    shallowTint = vec3(0.42, 0.78, 0.94);
    deepTint    = vec3(0.11, 0.24, 0.46);
    causticTint = vec3(0.84, 0.94, 1.00);
    sparkleTint = vec3(1.00, 0.96, 0.99);
    crestTint   = vec3(0.94, 0.97, 1.00);
  } else if (uTheme < 2.5) {
    // Area 10: Evening Twilight Crimson Sunset Pond
    shallowTint = vec3(0.92, 0.48, 0.54);
    deepTint    = vec3(0.14, 0.09, 0.24);
    causticTint = vec3(1.00, 0.78, 0.56);
    sparkleTint = vec3(1.00, 0.88, 0.62);
    crestTint   = vec3(1.00, 0.84, 0.72);
  } else {
    // Area 12: Ultra-Realistic Starry Full-Moon Night River!
    shallowTint = vec3(0.18, 0.44, 0.68);
    deepTint    = vec3(0.02, 0.06, 0.16);
    causticTint = vec3(0.56, 0.88, 1.00);
    sparkleTint = vec3(0.92, 0.97, 1.00);
    crestTint   = vec3(0.84, 0.94, 1.00);
  }

  vec3 waterBodyTint = mix(shallowTint, deepTint, pow(depthNorm, 0.68));

  // Blend refracted underwater scene with rich anime depth absorption
  vec3 bodyCol = mix(underCol, waterBodyTint, uTheme > 2.5 ? (0.48 + depthNorm * 0.42) : (0.34 + depthNorm * 0.38));

  // Fresnel-style reflection balance (strong mirror sheen near top surface, clearer depth below)
  float reflStrength = mix(0.62, 0.18, pow(depthNorm, 0.65));
  if (uTheme > 1.5 && uTheme < 2.5) reflStrength *= 1.18; // Extra lush sunset reflection on Crimson Pond!
  if (uTheme > 2.5) reflStrength = mix(0.82, 0.30, pow(depthNorm, 0.58)); // Ultra-glossy Moonlit Night Mirror SSR!
  vec3 col = mix(bodyCol, reflCol * mix(vec3(1.0), shallowTint * 1.24, uTheme > 2.5 ? 0.22 : 0.28), clamp(reflStrength, 0.0, 0.84));

  // 3. ANIMATED VORONOI UNDERWATER CAUSTICS
  vec2 causticUV = vec2(worldX * 0.0046 - uTime * (0.04 + uFlowSpeed * 0.0009), depthNorm * 1.45);
  float cVal = causticLayer(causticUV, uTime * 0.72);
  float causticFade = (1.0 - depthNorm * 0.75) * smoothstep(0.0, 0.10, depthNorm);
  col += causticTint * cVal * causticFade * (uTheme > 2.5 ? 0.44 : (uTheme > 1.5 ? 0.38 : 0.46));

  // 3B. ULTRA-REALISTIC FULL-MOON SHIMMER CORRIDOR & LANTERN GLOW (Night River Theme 3!)
  if (uTheme > 2.5) {
    float moonScreenX = 918.0 / uResolution.x;
    float moonDx = (screenUV.x - moonScreenX) + waveDx * 2.6;
    float corridorW = 0.055 + depthNorm * 0.13;
    float moonGauss = exp(-(moonDx * moonDx) / (2.0 * corridorW * corridorW));
    float rippleBars = smoothstep(0.18, 0.88, sin(depthNorm * 46.0 - uTime * 3.6 + n1 * 4.5) * 0.5 + 0.5);
    float fineBars = smoothstep(0.32, 0.94, cos(depthNorm * 92.0 + uTime * 2.8 + n2 * 5.2) * 0.5 + 0.5);
    float moonPath = moonGauss * (0.34 + 0.66 * rippleBars) * (1.0 - depthNorm * 0.45);
    col += vec3(0.86, 0.94, 1.00) * moonPath * 0.68;
    col += vec3(1.00, 0.98, 0.92) * moonGauss * fineBars * exp(-depthNorm * 2.2) * 0.48;
  }

  // 4. MAKOTO SHINKAI ANIME SPECULAR SUN / MOON SPARKLES (Crisp diamond glints on wave crests!)
  float sp1 = vnoise(vec2(worldX * 0.085 - uTime * 1.45, depthNorm * 18.0 + uTime * 0.6));
  float sp2 = vnoise(vec2(worldX * 0.14 + uTime * 1.1, depthNorm * 24.0 - uTime * 0.85));
  float glint = pow(clamp(sp1 * sp2 * 2.15, 0.0, 1.0), 6.2);
  float glintBand = exp(-depthNorm * 3.8);
  col += sparkleTint * glint * glintBand * (uTheme > 2.5 ? 1.85 : (uTheme > 1.5 ? 1.55 : 1.25));

  // Horizontal glossy anime surface shimmer bands
  float bandWave = sin(worldX * 0.042 + sin(depthNorm * 12.0 + uTime * 1.8) * 2.2 - uTime * 2.1);
  float shimmerLine = smoothstep(0.76, 0.98, bandWave) * exp(-depthNorm * 4.5) * 0.24;
  col += crestTint * shimmerLine;

  // 5. LUMINOUS ANIME WATERLINE MENISCUS & FROTHY CREST
  float crestLine = exp(-abs(localY - 1.2) * 0.62);
  float subGlow = exp(-abs(localY - 4.5) * 0.24) * 0.28;
  col = mix(col, crestTint, clamp(crestLine * 0.82 + subGlow, 0.0, 0.88));

  // 6. INTERACTIVE KAEL SWIM / SPLASH RIPPLES
  if (rippleRing > 0.005) {
    col = mix(col, crestTint, clamp(rippleRing * 0.75, 0.0, 0.78));
  }

  // 7. WATERFALL PLUNGE-POOL AERATED WHITEWATER FOAM & MIST GLOW
  if (wfFoam > 0.005) {
    col = mix(col, vec3(0.95, 0.99, 1.0), clamp(wfFoam * 0.88, 0.0, 0.92));
  }

  float finalAlpha = surfaceMask * bankMask * 0.94;
  gl_FragColor = vec4(col * finalAlpha, finalAlpha);
}
`;
