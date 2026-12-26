(function () {
  'use strict';

  /**
   * Sky Highland Bridge Bandit Ambush System v2 — High-Detail 2D Side-Profile Rigs & Smart Crowd AI
   * -----------------------------------------------------------------------------------------------
   * Upgraded from bandit_enemies_studio_v2 to seamlessly match Kael's 2D side-profile anime art style:
   *   - True 2D Side-Profile Faces (sculpted jaw/chin, protruding nose profile, sharp glaring eyes,
   *     back-side ear, detailed scars/stubble/cloth face masks, bandana & topknot hair silhouettes)
   *   - True 2-Joint Skeletal Articulation (Shoulder + Elbow, Hip + Knee, Torso, Head, Hair/Bandana Tail)
   *     with smooth pose interpolation (zero stiff/snappy transitions!)
   *   - Smart Anti-Clump Tactical Crowd AI (all-type body separation, dynamic flank slots & combat spacing
   *     so enemies NEVER jam or stack on top of each other while running or attacking!)
   *   - 8 Enemies (3x Dagger Thief, 1x Kanabo Brute w/ 3.0s Tired state, 2x Agile Bandit w/ 2 Sword Cuts
   *     + lower-damage Shuriken Throw, 2x Forest Bowman long-range kiting archers)
   */

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const INK = '#161a21';
  const GRAVITY = 1650;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    const u = clamp(t, 0, 1);
    return u * u * (3 - 2 * u);
  }

  // =========================================================================
  // 1. HIGH-DETAIL 2D SIDE-PROFILE ARTICULATED SVG RIGS (Matching Kael's Style!)
  //    All 4 classes feature true 2D side-facing faces, detailed outfits,
  //    layered weapon grips, and 2-joint arms (shoulder+elbow) & legs (hip+knee)!
  // =========================================================================
  const RIG_TEMPLATES = {
    dagger: {
      name: 'Dagger Thief',
      scale: 0.292,
      w: 36,
      h: 100,
      maxHp: 74,
      speed: 248,
      pivots: {
        legB: [262, 344], kneeB: [272, 396],
        legF: [236, 344], kneeF: [234, 396],
        torso: [248, 342],
        head: [252, 206], tail: [212, 160],
        armB: [272, 226], elbowB: [288, 268],
        armF: [228, 228], elbowF: [214, 272]
      },
      buildInnerSvg() {
        return `
          <g class="rig-root" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
            <!-- Back Leg (2-Joint Hip + Knee) -->
            <g class="rig-leg-back">
              <path d="M250,340 L282,340 L288,398 L256,398 Z" fill="#20262e" stroke-width="2.2" />
              <g class="rig-knee-back">
                <path d="M260,394 L284,394 L282,442 L262,442 Z" fill="#c7bba4" stroke-width="2" />
                <path d="M261,403 L283,413 M283,413 L262,423 M262,423 L282,433" stroke="#852b26" stroke-width="4.6" fill="none" />
                <path d="M260,440 L284,440 L304,452 C306,456 301,458 292,458 L259,458 Z" fill="#151920" stroke-width="2.2" />
              </g>
            </g>

            <!-- Front Leg (2-Joint Hip + Knee) -->
            <g class="rig-leg-front">
              <path d="M220,340 L254,340 L250,398 L218,398 Z" fill="#2d343e" stroke-width="2.2" />
              <path d="M222,354 L234,354 L231,394 L220,394 Z" fill="#3a434f" stroke="none" />
              <g class="rig-knee-front">
                <path d="M222,394 L246,394 L244,442 L224,442 Z" fill="#dcd0b8" stroke-width="2" />
                <path d="M223,403 L245,413 M245,413 L224,423 M224,423 L244,433" stroke="#a63730" stroke-width="4.8" fill="none" />
                <path d="M222,440 L246,440 L268,452 C270,456 264,458 255,458 L220,458 Z" fill="#1a1f27" stroke-width="2.2" />
              </g>
            </g>

            <!-- Torso -->
            <g class="rig-torso">
              <!-- Back Arm (2-Joint Shoulder + Elbow) -->
              <g class="rig-arm-back">
                <path d="M264,220 C278,220 290,232 294,250 L298,274 L276,278 L268,248 Z" fill="#df9660" stroke-width="2.1" />
                <g class="rig-elbow-back">
                  <path d="M276,268 L298,266 L308,302 L286,306 Z" fill="#df9660" stroke-width="2.1" />
                  <path d="M280,278 L302,275 L308,302 L286,306 Z" fill="#262d36" stroke-width="1.9" />
                  <path d="M282,288 L304,285 M284,296 L306,293" stroke="${INK}" stroke-width="1.6" />
                  <g transform="translate(298, 308)">
                    <path d="M-9,-4 L10,-5 L13,9 C13,16 5,19 -4,18 C-11,17 -12,10 -9,-4 Z" fill="#eda874" stroke-width="1.9" />
                  </g>
                </g>
              </g>

              <!-- Cross-Collar Charcoal Under-Tunic + Shaded Ragged Vest -->
              <path d="M220,214 L282,214 L288,348 L214,348 Z" fill="#323942" stroke-width="2.2" />
              <path d="M242,214 L268,214 L258,256 Z" fill="#eda874" stroke-width="1.8" />
              <path d="M214,212 L244,212 L256,274 L266,212 L286,212 L296,352 L278,344 L266,358 L250,344 L232,358 L218,346 L206,354 Z" fill="#634b38" stroke-width="2.4" />
              <path d="M214,212 L236,212 L226,346 L206,354 Z" fill="#4d392a" stroke="none" />
              <!-- Stitched leather shoulder pad & diagonal chest strap -->
              <path d="M210,212 Q226,204 244,216 L236,232 Q218,228 208,224 Z" fill="#3d2c20" stroke-width="2.1" />
              <path d="M222,222 L286,304 L276,312 L214,230 Z" fill="#473324" stroke-width="1.9" />
              <!-- Twisted Hemp Rope Belt + Shaded Loot Pouch -->
              <path d="M214,300 Q252,308 290,300 L292,316 Q252,324 212,316 Z" fill="#b39a76" stroke-width="2.1" />
              <path d="M224,303 L234,316 M244,306 L254,318 M266,305 L276,317" stroke="#735f43" stroke-width="2" />
              <path d="M222,312 C208,324 208,348 228,352 C242,354 246,332 234,312 Z" fill="#8f7d68" stroke-width="2.1" />

              <!-- 2D SIDE-PROFILE HEAD (Looking cleanly RIGHT with sharp jawline, side nose & masked mouth!) -->
              <g class="rig-head">
                <g class="rig-tail">
                  <path d="M214,154 Q178,158 158,180 L172,188 Q190,172 214,166 Z" fill="#232930" stroke-width="2" />
                  <path d="M214,164 Q184,178 174,202 L187,204 Q196,184 216,172 Z" fill="#171b21" stroke-width="2" />
                </g>
                <!-- Neck -->
                <path d="M238,192 L262,192 L264,216 Q250,220 236,214 Z" fill="#d98f5b" stroke-width="2" />
                <!-- Spiky Side-Profile Black Hair Back/Crown -->
                <path d="M206,158 L186,148 L208,136 L198,118 L226,120 L242,98 L264,112 L292,110 L286,128 L302,138 L286,152 L214,176 Z" fill="#1a1f26" stroke-width="2.2" />
                <!-- True 2D Side-Profile Face Contour (forehead -> nose bridge -> masked chin/jaw!) -->
                <path d="M224,142 L280,142 C286,150 288,160 293,168 C296,173 292,178 287,181 C284,196 272,206 254,206 C234,206 220,192 220,172 C220,158 221,148 224,142 Z" fill="#f2ae78" stroke-width="2.2" />
                <!-- Single Back-Side Ear -->
                <ellipse cx="222" cy="170" rx="7.5" ry="10" fill="#e69e67" stroke-width="2" />
                <path d="M220,166 Q224,170 221,174" fill="none" stroke="#9e6238" stroke-width="1.5" />
                <!-- Headband with knot at back -->
                <path d="M214,148 Q256,140 288,148 L287,161 Q254,153 215,161 Z" fill="#2c333b" stroke-width="2.1" />
                <path d="M224,151 Q256,146 284,152" fill="none" stroke="#45505c" stroke-width="1.6" />
                <!-- Sharp Side-Profile Glaring Anime Eye (positioned forward on profile!) -->
                <path d="M258,166 Q270,162 282,167 Q272,174 258,172 Z" fill="#ffffff" stroke="none" />
                <circle cx="273" cy="168.5" r="3.8" fill="#1a1d24" stroke="none" />
                <circle cx="274.5" cy="167.2" r="1.2" fill="#ffffff" stroke="none" />
                <path d="M255,165 Q270,161 284,167" fill="none" stroke="${INK}" stroke-width="3.2" />
                <path d="M254,159 L284,163" fill="none" stroke="${INK}" stroke-width="4.2" />
                <!-- Side-Profile Cloth Bandit Mask hugging nose bridge & jawline -->
                <path d="M226,178 Q264,172 293,174 C292,196 276,208 254,208 C236,208 224,196 226,178 Z" fill="#242b33" stroke-width="2.2" />
                <path d="M234,189 Q264,193 288,186 M242,200 Q266,203 282,196" fill="none" stroke="#15191f" stroke-width="1.8" />
                <path d="M254,177 Q274,176 289,178" fill="none" stroke="#3c4652" stroke-width="1.8" />
                <!-- Forehead hair bangs sweeping over headband -->
                <path d="M222,140 L290,142 L282,154 L270,147 L256,157 L244,147 L230,158 Z" fill="#1a1f26" stroke-width="1.8" />
              </g>

              <!-- Front Arm (2-Joint Shoulder + Elbow + Forward-Thrusting Bandit Knife!) -->
              <g class="rig-arm-front">
                <path d="M228,220 C212,222 202,236 202,254 L204,276 L226,274 L232,248 Z" fill="#f2ae78" stroke-width="2.2" />
                <g class="rig-elbow-front">
                  <path d="M204,268 L226,268 L224,306 L202,306 Z" fill="#f2ae78" stroke-width="2.1" />
                  <path d="M202,280 L226,280 L224,306 L200,306 Z" fill="#2a313a" stroke-width="2" />
                  <path d="M202,289 L225,289 M201,297 L224,297" stroke="${INK}" stroke-width="1.7" />
                  <!-- Layered Knife Grip (Palm -> Plain Steel Dagger -> Curled Fingers) -->
                  <circle cx="214" cy="312" r="11" fill="#d9905b" stroke-width="1.9" />
                  <g class="rig-weapon" transform="translate(216, 312) rotate(6)">
                    <rect x="-14" y="-5.5" width="28" height="11" rx="3" fill="#242a32" stroke-width="2" />
                    <rect x="12" y="-12" width="5.5" height="24" rx="2" fill="#454f5c" stroke-width="2" />
                    <path d="M18,-6.5 L88,-4.5 L104,1.5 L18,7.5 Z" fill="#bcc7d1" stroke-width="2.1" />
                    <path d="M18,-6.5 L88,-4.5 L104,1.5 L18,0 Z" fill="#ebf2f7" stroke="none" />
                    <line x1="20" y1="0" x2="96" y2="1.5" stroke="#7d8c99" stroke-width="1.2" />
                  </g>
                  <g transform="translate(216, 312) rotate(6)">
                    <rect x="-10" y="-7.5" width="6" height="15" rx="3" fill="#f2ae78" stroke-width="1.7" />
                    <rect x="-4" y="-8" width="6" height="16" rx="3" fill="#f2ae78" stroke-width="1.7" />
                    <rect x="2" y="-7.5" width="6" height="15" rx="3" fill="#f2ae78" stroke-width="1.7" />
                    <path d="M-11,-9 C-3,-11 6,-8 8,-2 C6,2 -2,2 -10,-1 Z" fill="#f7ba88" stroke-width="1.8" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        `;
      }
    },

    kanabo: {
      name: 'Kanabo Brute',
      scale: 0.338,
      w: 48,
      h: 118,
      maxHp: 185,
      speed: 148,
      pivots: {
        legB: [274, 344], kneeB: [284, 398],
        legF: [226, 344], kneeF: [224, 398],
        torso: [250, 342],
        head: [254, 190], tail: [208, 142],
        armB: [294, 214], elbowB: [314, 266],
        armF: [210, 214], elbowF: [192, 264]
      },
      buildInnerSvg() {
        return `
          <g class="rig-root" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
            <!-- Heavy Muscular Back Leg (Hip + Knee) -->
            <g class="rig-leg-back">
              <path d="M258,340 L306,340 L312,400 L264,400 Z" fill="#3d281c" stroke-width="2.4" />
              <g class="rig-knee-back">
                <path d="M268,396 L304,396 L300,444 L274,444 Z" fill="#272e37" stroke-width="2.2" />
                <path d="M270,408 L302,416 M270,422 L301,430" stroke="${INK}" stroke-width="2.4" />
                <path d="M268,442 L302,442 L326,454 C328,458 322,460 312,460 L266,460 Z" fill="#171c22" stroke-width="2.3" />
              </g>
            </g>

            <!-- Heavy Muscular Front Leg (Hip + Knee) -->
            <g class="rig-leg-front">
              <path d="M202,340 L252,340 L248,400 L198,400 Z" fill="#523728" stroke-width="2.4" />
              <g class="rig-knee-front">
                <path d="M206,396 L242,396 L238,444 L212,444 Z" fill="#323a44" stroke-width="2.2" />
                <path d="M208,408 L240,416 M208,422 L239,430" stroke="${INK}" stroke-width="2.4" />
                <path d="M206,442 L240,442 L266,454 C268,458 260,460 250,460 L204,460 Z" fill="#1e242c" stroke-width="2.3" />
              </g>
            </g>

            <!-- Broad Muscular Torso -->
            <g class="rig-torso">
              <!-- Back Arm (2-Joint Shoulder + Elbow + Heavy Clenched Fist) -->
              <g class="rig-arm-back">
                <path d="M284,206 C308,206 326,222 328,246 L328,272 L298,272 L290,242 Z" fill="#e29860" stroke-width="2.4" />
                <g class="rig-elbow-back">
                  <path d="M298,262 L328,262 L334,306 L304,308 Z" fill="#e29860" stroke-width="2.3" />
                  <path d="M300,274 L331,272 L335,306 L304,308 Z" fill="#252c35" stroke-width="2.2" />
                  <path d="M302,284 L332,282 M303,294 L333,292" stroke="${INK}" stroke-width="2" />
                  <g class="rig-hand-fist" transform="translate(319, 316)">
                    <path d="M-15,-9 L15,-10 L17,12 C17,20 7,23 -4,22 C-14,21 -17,13 -15,-9 Z" fill="#eda66e" stroke-width="2.2" />
                    <path d="M-14,-2 C-4,-6 8,-4 10,3 C9,8 1,9 -9,7 Z" fill="#f5b482" stroke-width="1.9" />
                  </g>
                  <!-- Realistic 3-Layer 5-Finger Closed-Fist Key Grip ("Agili Pahen Mita Molola Key Eka Allan") -->
                  <g class="rig-hand-key-grip" style="display:none" transform="translate(318, 314)">
                    <!-- LAYER 1: Palm & Wrist Heel BEHIND the Golden Chaos Cave Key -->
                    <path d="M-15,-10 L14,-11 L16,12 C15,18 6,21 -5,20 C-14,19 -17,12 -15,-10 Z" fill="#d98f58" stroke="${INK}" stroke-width="2.0" />
                    <!-- LAYER 2: Ornate Golden Chaos Cave Key Held Firmly INSIDE the Fist (+X points UP when arm extends!) -->
                    <g class="rig-gripped-key">
                      <circle cx="28" cy="4" r="24" fill="#ffe082" opacity="0.28" stroke="none" />
                      <!-- Key Shaft running cleanly through the fist + Twin Golden Key Teeth sticking out below (-X) -->
                      <path d="M22,4 L-38,4 M-24,4 L-24,-10 M-34,4 L-34,-8" fill="none" stroke="#5c340e" stroke-width="8.5" stroke-linecap="round" />
                      <path d="M22,4 L-38,4 M-24,4 L-24,-10 M-34,4 L-34,-8" fill="none" stroke="#f7c852" stroke-width="5.2" stroke-linecap="round" />
                      <path d="M20,2.6 L-36,2.6" fill="none" stroke="#fff6cc" stroke-width="1.6" stroke-linecap="round" />
                      <!-- Ornate Key Ring Bow & Crimson Gem protruding proudly above the fist (+X) -->
                      <circle cx="34" cy="4" r="13.5" fill="none" stroke="#5c340e" stroke-width="7.8" />
                      <circle cx="34" cy="4" r="13.5" fill="none" stroke="#f7c852" stroke-width="4.8" />
                      <circle cx="34" cy="4" r="4.8" fill="#d42a40" stroke="#fff2b2" stroke-width="1.6" />
                    </g>
                    <!-- LAYER 3: 4 Sculpted Curled Fingers + Locking Thumb Wrapping IN FRONT of the Key Shaft! -->
                    <g stroke="${INK}" stroke-width="1.85" stroke-linejoin="round">
                      <!-- 4 Curled Fingers (Pinky -> Ring -> Middle -> Index) gripping tightly over the shaft -->
                      <rect x="-15" y="-2" width="7.2" height="19" rx="3.4" fill="#e59a62" />
                      <rect x="-7.8" y="-3" width="7.5" height="21" rx="3.5" fill="#eda66e" />
                      <rect x="-0.2" y="-3.2" width="7.8" height="21.5" rx="3.6" fill="#f2ad77" />
                      <rect x="7.6" y="-2.5" width="7.6" height="20" rx="3.5" fill="#f6b582" />
                      <!-- Knuckle creases -->
                      <path d="M-13,7 L-10,7 M-5.5,7.5 L-2,7.5 M2,7.5 L5.5,7.5 M9.5,7 L13,7" fill="none" stroke="#b56c3d" stroke-width="1.3" />
                      <!-- 5th Finger: Locking Thumb wrapping firmly across the index & middle fingers over the key! -->
                      <path d="M13,-9 C18,-2 15,7 5,9 C-2,10 -5,6 -2,2 C3,0 9,-2 10,-9 Z" fill="#f7bc8c" />
                    </g>
                  </g>
                </g>
              </g>

              <!-- Undershirt + Tattered Dark-Navy Heavy Vest + Iron Pauldron -->
              <path d="M202,198 L302,198 L308,350 L196,350 Z" fill="#bfb093" stroke-width="2.4" />
              <path d="M236,198 L280,198 L262,246 Z" fill="#e89e68" stroke-width="2" />
              <path d="M196,196 L242,196 L258,280 L272,196 L308,196 L320,358 L296,348 L280,362 L260,348 L240,362 L220,348 L188,358 Z" fill="#253244" stroke-width="2.6" />
              <path d="M196,196 L226,196 L216,350 L188,358 Z" fill="#1a2433" stroke="none" />
              <!-- Riveted iron shoulder armor plate -->
              <path d="M188,200 Q210,186 238,202 L228,228 Q202,226 186,218 Z" fill="#46505c" stroke-width="2.3" />
              <circle cx="204" cy="208" r="3" fill="#9fb0c2" stroke-width="1.2" />
              <circle cx="220" cy="212" r="3" fill="#9fb0c2" stroke-width="1.2" />
              <!-- Thick Twisted Rope Belt & Pouch -->
              <path d="M196,304 Q254,316 310,304 L312,324 Q254,336 194,324 Z" fill="#b59b76" stroke-width="2.4" />
              <path d="M210,307 L224,324 M236,310 L250,327 M268,310 L282,326 M290,307 L304,323" stroke="#755f42" stroke-width="2.2" />
              <circle cx="256" cy="318" r="10" fill="#c7ad87" stroke-width="2.2" />

              <!-- TRUE 2D SIDE-PROFILE BRUTE HEAD (Fierce Profile Jaw, Scar, Glaring Eye, Snarling Teeth!) -->
              <g class="rig-head">
                <g class="rig-tail">
                  <path d="M210,140 Q182,144 166,166 L180,172 Q194,158 214,152 Z" fill="#1e242c" stroke-width="2" />
                </g>
                <path d="M234,178 L272,178 L274,206 Q254,210 232,204 Z" fill="#d48952" stroke-width="2.2" />
                <!-- Heavy Square Side-Profile Face Contour -->
                <path d="M218,136 L284,136 C290,144 291,154 299,165 C302,170 296,174 291,176 L293,186 C292,198 280,205 260,205 C234,205 218,194 216,176 Z" fill="#f0a870" stroke-width="2.4" />
                <!-- Jaw shadow & cheek scar -->
                <path d="M222,188 C236,198 264,202 288,194 C276,204 242,205 222,188 Z" fill="#d68c56" stroke="none" />
                <path d="M262,158 L270,175 M261,165 L271,168" stroke="#a64838" stroke-width="2" />
                <!-- Single Back-Side Ear -->
                <ellipse cx="216" cy="166" rx="8.5" ry="11" fill="#e0965e" stroke-width="2" />
                <path d="M214,162 Q219,166 215,170" fill="none" stroke="#9e6238" stroke-width="1.6" />
                <!-- Dark Skullcap Bandana -->
                <path d="M212,148 C212,114 234,104 258,104 C280,104 292,116 292,146 Z" fill="#2b333d" stroke-width="2.4" />
                <path d="M210,136 Q254,128 293,138 L292,150 Q254,140 210,148 Z" fill="#1e242c" stroke-width="2" />
                <!-- Side-Profile Glaring Eye + Thick Angry Brow -->
                <path d="M258,158 Q272,155 284,159 Q276,166 260,165 Z" fill="#ffffff" stroke="none" />
                <circle cx="275" cy="160.5" r="3.6" fill="#181b21" stroke="none" />
                <circle cx="276.5" cy="159.3" r="1.2" fill="#ffffff" stroke="none" />
                <path d="M255,157 Q272,154 286,159" fill="none" stroke="${INK}" stroke-width="3.2" />
                <path d="M252,150 L288,156" fill="none" stroke="${INK}" stroke-width="5.2" />
                <!-- Snarling Side-Profile Mouth (Closed Clenched Teeth vs Animated Shouting Mouth!) -->
                <g class="rig-mouth-closed">
                  <path d="M262,184 Q278,180 291,184 Q289,193 274,193 Q263,193 262,184 Z" fill="#f7f2eb" stroke-width="2" />
                  <line x1="264" y1="187.5" x2="289" y2="187.5" stroke="${INK}" stroke-width="1.6" />
                  <line x1="274" y1="183" x2="274" y2="192" stroke="#9aa0a6" stroke-width="1.2" />
                </g>
                <g class="rig-mouth-open" style="display:none" transform="translate(278, 183)">
                  <path d="M-16,0 Q0,-3 14,1 C14,11 8,17 -4,17 C-14,17 -17,9 -16,0 Z" fill="#4a1118" stroke-width="2.1" />
                  <path d="M-11,11 Q-1,7 9,12 C6,16 -6,16 -11,11 Z" fill="#a8303c" stroke="none" />
                  <path d="M-14,0 Q0,-2 13,1 L12,4.5 Q0,3 -14,4 Z" fill="#f7f2eb" stroke-width="1.2" />
                  <path d="M-12,13 Q-1,11 10,13 L8,16 Q-2,17 -10,15.5 Z" fill="#f2ece3" stroke-width="1.1" />
                </g>
              </g>

              <!-- Front Arm (2-Joint Shoulder + Elbow + Massive Iron-Studded Kanabo War Club!) -->
              <g class="rig-arm-front">
                <path d="M214,206 C192,208 178,224 178,246 L180,270 L208,268 L216,240 Z" fill="#f0a870" stroke-width="2.4" />
                <g class="rig-elbow-front">
                  <path d="M180,258 L208,258 L206,296 L178,296 Z" fill="#f0a870" stroke-width="2.3" />
                  <path d="M178,268 L208,268 L206,296 L176,296 Z" fill="#272e36" stroke-width="2.2" />
                  <circle cx="192" cy="304" r="14" fill="#d98e57" stroke-width="2" />
                  <!-- Massive Iron-Studded Kanabo War Club -->
                  <g class="rig-weapon" transform="translate(196, 304) rotate(-52)">
                    <circle cx="-54" cy="0" r="8" fill="none" stroke="#3c4652" stroke-width="4" />
                    <rect x="-46" y="-8.5" width="66" height="17" rx="5" fill="#2d343d" stroke-width="2.2" />
                    <path d="M18,-12 L166,-25 C178,-25 184,-13 184,0 C184,13 178,25 166,25 L18,12 Z" fill="#4f5863" stroke-width="2.6" />
                    <path d="M18,-12 L166,-25 C174,-25 180,-15 182,-4 L18,-2 Z" fill="#6d7a8a" stroke="none" />
                    <path d="M36,-6 L142,-14 M42,6 L148,12" stroke="#2d343d" stroke-width="1.8" opacity="0.7" />
                    <g stroke-width="1.6">
                      <circle cx="48" cy="-12" r="5" fill="#222830" /><circle cx="46.5" cy="-13.5" r="1.5" fill="#a8b9cc" stroke="none" />
                      <circle cx="82" cy="-14" r="5.5" fill="#222830" /><circle cx="80.5" cy="-15.5" r="1.6" fill="#a8b9cc" stroke="none" />
                      <circle cx="116" cy="-16" r="6" fill="#222830" /><circle cx="114.5" cy="-17.5" r="1.8" fill="#a8b9cc" stroke="none" />
                      <circle cx="150" cy="-17" r="6" fill="#222830" /><circle cx="148.5" cy="-18.5" r="1.8" fill="#a8b9cc" stroke="none" />
                      <circle cx="66" cy="9" r="5" fill="#222830" /><circle cx="102" cy="11" r="5.5" fill="#222830" /><circle cx="138" cy="13" r="6" fill="#222830" />
                    </g>
                  </g>
                  <!-- Knuckles gripping handle in front -->
                  <g transform="translate(196, 304) rotate(-52)">
                    <rect x="-15" y="-11" width="8" height="22" rx="4" fill="#f0a870" stroke-width="2" />
                    <rect x="-7" y="-11.5" width="8" height="23" rx="4" fill="#f0a870" stroke-width="2" />
                    <rect x="1" y="-11" width="8" height="22" rx="4" fill="#f0a870" stroke-width="2" />
                    <path d="M-16,-12 C-5,-15 8,-12 10,-4 C9,2 1,4 -11,1 Z" fill="#f7ba88" stroke-width="2" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        `;
      }
    },

    shuriken: {
      name: 'Agile Bandit',
      scale: 0.286,
      w: 36,
      h: 96,
      maxHp: 78,
      speed: 272,
      pivots: {
        legB: [272, 348], kneeB: [288, 400],
        legF: [232, 348], kneeF: [228, 400],
        torso: [252, 346],
        head: [258, 218], tail: [216, 170],
        armB: [278, 238], elbowB: [302, 224],
        armF: [232, 240], elbowF: [218, 282]
      },
      buildInnerSvg() {
        return `
          <g class="rig-root" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
            <!-- Agile Crouched Back Leg (Hip + Knee) -->
            <g class="rig-leg-back">
              <path d="M258,344 L292,344 L306,400 L274,404 Z" fill="#1d232a" stroke-width="2.2" />
              <g class="rig-knee-back">
                <path d="M278,398 L304,396 L312,446 L288,448 Z" fill="#293039" stroke-width="2" />
                <path d="M286,444 L312,444 L334,454 C336,458 328,460 318,460 L284,460 Z" fill="#13171d" stroke-width="2.2" />
              </g>
            </g>

            <!-- Agile Front Leg with Stitched Patch (Hip + Knee) -->
            <g class="rig-leg-front">
              <path d="M216,344 L252,344 L244,402 L212,400 Z" fill="#293038" stroke-width="2.2" />
              <rect x="218" y="372" width="20" height="17" rx="3" fill="#634f3f" stroke-width="1.8" />
              <g class="rig-knee-front">
                <path d="M216,398 L242,400 L236,446 L212,446 Z" fill="#323a44" stroke-width="2" />
                <path d="M210,444 L236,444 L256,454 C258,458 250,460 240,460 L208,460 Z" fill="#181d23" stroke-width="2.2" />
              </g>
            </g>

            <g class="rig-torso">
              <!-- Stitched Burlap Loot Sack on Back -->
              <g class="rig-back-gear">
                <path d="M204,234 C170,238 156,284 176,314 C194,336 226,326 230,296 Z" fill="#917657" stroke-width="2.4" />
                <path d="M178,268 L198,262 L202,284 L182,290 Z" fill="#735c42" stroke-width="1.8" />
              </g>

              <!-- Back Arm (2-Joint Shoulder + Elbow + Raised 4-Point Steel Shuriken!) -->
              <g class="rig-arm-back">
                <path d="M272,232 L306,242 L314,220 L282,212 Z" fill="#e69e67" stroke-width="2.1" />
                <g class="rig-elbow-back">
                  <path d="M298,224 L318,232 L334,198 L314,190 Z" fill="#734b30" stroke-width="2" />
                  <g class="rig-shuriken-held" transform="translate(338, 178) rotate(16)">
                    <path d="M0,-24 L6,-6 L24,0 L6,6 L0,24 L-6,6 L-24,0 L-6,-6 Z" fill="#b8c4cc" stroke-width="2" />
                    <path d="M0,-24 L6,-6 L24,0 L0,0 Z" fill="#e8f0f5" stroke="none" />
                    <circle cx="0" cy="0" r="4.2" fill="#313b44" stroke-width="1.6" />
                  </g>
                  <path d="M320,192 L338,184 L340,194 L322,202 Z" fill="#f2ae78" stroke-width="1.8" />
                </g>
              </g>

              <!-- Ragged Dark-Gray Agile Tunic + Leather Sash -->
              <path d="M222,226 L288,226 L296,354 L278,344 L264,360 L250,344 L232,358 L214,348 Z" fill="#3d454e" stroke-width="2.4" />
              <path d="M222,226 L246,226 L236,348 L214,348 Z" fill="#2f363f" stroke="none" />
              <path d="M226,228 L290,310 L280,318 L218,236 Z" fill="#634b37" stroke-width="2" />
              <rect x="218" y="306" width="74" height="14" rx="4" fill="#21272e" stroke-width="2" />

              <!-- TRUE 2D SIDE-PROFILE AGILE ROGUE HEAD (Mask, Sharp Focused Eye, Messy Brown Hair!) -->
              <g class="rig-head">
                <g class="rig-tail">
                  <path d="M220,168 Q188,170 170,190 L184,195 Q198,182 222,178 Z" fill="#1a1f26" stroke-width="2" />
                </g>
                <path d="M244,202 L266,202 L268,226 Q256,230 242,224 Z" fill="#de945e" stroke-width="2" />
                <path d="M214,166 L196,154 L216,144 L210,126 L238,128 L254,108 L272,124 L296,120 L292,140 L306,150 L290,164 L222,184 Z" fill="#38271e" stroke-width="2.2" />
                <!-- 2D Side-Profile Face -->
                <path d="M230,152 L284,152 C290,160 292,170 297,178 C300,183 295,188 290,190 C288,206 276,216 258,216 C238,216 226,202 226,182 Z" fill="#f2ae78" stroke-width="2.2" />
                <ellipse cx="228" cy="180" rx="7" ry="9.5" fill="#e69e67" stroke-width="2" />
                <path d="M220,158 Q260,150 292,158 L291,170 Q258,162 221,170 Z" fill="#1a1f26" stroke-width="2.1" />
                <!-- Sharp Side-Profile Eye -->
                <path d="M262,176 Q274,172 286,177 Q276,184 262,182 Z" fill="#ffffff" stroke="none" />
                <circle cx="277" cy="178.5" r="3.6" fill="#1a1d24" stroke="none" />
                <circle cx="278.5" cy="177.2" r="1.1" fill="#ffffff" stroke="none" />
                <path d="M259,175 Q274,171 288,177" fill="none" stroke="${INK}" stroke-width="3" />
                <path d="M258,169 L288,173" fill="none" stroke="${INK}" stroke-width="4" />
                <!-- High Side-Profile Shinobi Mask -->
                <path d="M232,188 Q268,182 297,184 C296,206 280,218 258,218 C240,218 230,206 232,188 Z" fill="#1e242c" stroke-width="2.2" />
                <path d="M240,200 Q268,203 292,196" fill="none" stroke="#343d47" stroke-width="1.8" />
                <path d="M228,150 L294,152 L286,164 L274,157 L260,166 L246,156 L234,166 Z" fill="#38271e" stroke-width="1.8" />
              </g>

              <!-- Front Arm (2-Joint Shoulder + Elbow + Curved Bandit Short Sword!) -->
              <g class="rig-arm-front">
                <path d="M232,232 C216,236 208,250 208,268 L212,286 L232,282 L236,258 Z" fill="#f2ae78" stroke-width="2.1" />
                <g class="rig-elbow-front">
                  <path d="M210,278 L232,276 L242,312 L220,316 Z" fill="#734b30" stroke-width="2" />
                  <circle cx="234" cy="316" r="11" fill="#d9905b" stroke-width="1.9" />
                  <g class="rig-weapon" transform="translate(238, 316) rotate(4)">
                    <rect x="-14" y="-5.5" width="28" height="11" rx="2.5" fill="#232930" stroke-width="1.9" />
                    <rect x="12" y="-12" width="5.5" height="24" rx="2" fill="#9c7742" stroke-width="1.8" />
                    <path d="M18,-6 Q78,-13 132,-2 L120,7 Q72,4 18,6 Z" fill="#c6d2dc" stroke-width="2.1" />
                    <path d="M18,-6 Q78,-13 132,-2 L126,1 Q76,-5 18,-1 Z" fill="#f2f8fc" stroke="none" />
                  </g>
                  <g transform="translate(238, 316) rotate(4)">
                    <rect x="-10" y="-7.5" width="5.5" height="15" rx="2.7" fill="#f2ae78" stroke-width="1.7" />
                    <rect x="-4.5" y="-8" width="5.5" height="16" rx="2.7" fill="#f2ae78" stroke-width="1.7" />
                    <rect x="1" y="-7.5" width="5.5" height="15" rx="2.7" fill="#f2ae78" stroke-width="1.7" />
                    <path d="M-10,-9 C-2,-11 6,-8 8,-2 C6,2 -2,2 -10,-1 Z" fill="#f7ba88" stroke-width="1.7" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        `;
      }
    },

    archer: {
      name: 'Forest Bowman',
      scale: 0.292,
      w: 36,
      h: 100,
      maxHp: 66,
      speed: 192,
      pivots: {
        legB: [266, 344], kneeB: [274, 396],
        legF: [232, 344], kneeF: [230, 396],
        torso: [248, 342],
        head: [252, 202], tail: [212, 152],
        armB: [276, 226], elbowB: [308, 244],
        armF: [228, 226], elbowF: [212, 260]
      },
      buildInnerSvg() {
        return `
          <g class="rig-root" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
            <!-- Back Leg + Waraji Straw Sandal (Hip + Knee) -->
            <g class="rig-leg-back">
              <path d="M254,340 L288,340 L292,398 L258,398 Z" fill="#282e26" stroke-width="2.2" />
              <g class="rig-knee-back">
                <path d="M262,394 L286,394 L284,444 L264,444 Z" fill="#4f5448" stroke-width="2" />
                <path d="M262,442 L288,442 L306,454 C308,458 300,460 292,460 L262,460 Z" fill="#bfa77c" stroke-width="2" />
                <path d="M266,447 L294,452" stroke="#523e2a" stroke-width="2.6" />
              </g>
            </g>

            <!-- Front Leg + Waraji Sandal (Hip + Knee) -->
            <g class="rig-leg-front">
              <path d="M216,340 L252,340 L248,398 L214,398 Z" fill="#343b31" stroke-width="2.2" />
              <rect x="220" y="362" width="22" height="19" rx="3" fill="#6e5a44" stroke-width="1.8" />
              <g class="rig-knee-front">
                <path d="M220,394 L244,394 L242,444 L222,444 Z" fill="#5f6556" stroke-width="2" />
                <path d="M218,442 L244,442 L262,454 C264,458 256,460 248,460 L218,460 Z" fill="#cfb78c" stroke-width="2" />
                <path d="M222,447 L250,452" stroke="#523e2a" stroke-width="2.6" />
              </g>
            </g>

            <g class="rig-torso">
              <!-- Wooden Quiver Filled with Feathered Arrows -->
              <g class="rig-back-gear">
                <g transform="translate(212, 218) rotate(-24)">
                  <line x1="-10" y1="-34" x2="-6" y2="-4" stroke="#8f6d4a" stroke-width="3" />
                  <line x1="0" y1="-38" x2="0" y2="-4" stroke="#8f6d4a" stroke-width="3" />
                  <line x1="10" y1="-32" x2="6" y2="-4" stroke="#8f6d4a" stroke-width="3" />
                  <path d="M-15,-26 L-10,-36 L-5,-24 Z M-5,-30 L0,-40 L5,-28 Z M5,-24 L10,-34 L15,-22 Z" fill="#f0ebe1" stroke-width="1.4" />
                  <path d="M-13,-24 L-10,-28 L-7,-23 Z M-3,-28 L0,-32 L3,-27 Z M7,-22 L10,-26 L13,-21 Z" fill="#b83b32" stroke="none" />
                  <rect x="-15" y="-8" width="30" height="74" rx="5" fill="#6e4d33" stroke-width="2.2" />
                  <rect x="-15" y="4" width="30" height="9" fill="#47301f" stroke-width="1.8" />
                </g>
              </g>

              <!-- Olive Forest Jacket + Cross-Straps -->
              <path d="M216,212 L286,212 L294,350 L210,350 Z" fill="#4f5740" stroke-width="2.4" />
              <path d="M216,212 L244,212 L234,350 L210,350 Z" fill="#3f4632" stroke="none" />
              <rect x="256" y="278" width="24" height="20" rx="2" fill="#694c38" stroke-width="1.8" />
              <path d="M222,214 L288,300 L278,308 L214,222 Z" fill="#5e4834" stroke-width="2" />
              <path d="M278,214 L216,300 L226,308 L288,222 Z" fill="#4f3b2a" stroke-width="2" />
              <rect x="210" y="302" width="84" height="14" rx="3" fill="#3a2c20" stroke-width="2.2" />

              <!-- TRUE 2D SIDE-PROFILE BOWMAN HEAD (Topknot, Sharp Nose, Focused Aiming Eye, Jaw Stubble!) -->
              <g class="rig-head">
                <g class="rig-tail">
                  <path d="M212,150 Q184,154 168,172 L182,177 Q194,164 214,160 Z" fill="#232930" stroke-width="2" />
                </g>
                <circle cx="226" cy="108" r="15" fill="#231e1c" stroke-width="2.2" />
                <path d="M218,118 L236,112" stroke="#473e3a" stroke-width="3" />
                <path d="M238,188 L262,188 L264,214 Q250,218 236,212 Z" fill="#de945e" stroke-width="2" />
                <path d="M210,152 C210,120 236,106 266,110 C290,114 294,136 288,162 L218,174 Z" fill="#292320" stroke-width="2.2" />
                <!-- 2D Side-Profile Face Contour -->
                <path d="M224,140 L278,140 C284,148 286,158 294,168 C297,173 291,177 286,178 L288,186 C286,196 274,202 256,202 C234,202 222,190 220,170 Z" fill="#f2ae78" stroke-width="2.2" />
                <ellipse cx="222" cy="166" rx="7.5" ry="9.5" fill="#e69e67" stroke-width="2" />
                <path d="M214,144 Q254,136 286,144 L285,156 Q252,148 215,156 Z" fill="#2a3138" stroke-width="2.1" />
                <!-- Focused Aiming Side-Profile Eye -->
                <path d="M258,162 Q270,159 282,163 Q272,169 258,168 Z" fill="#ffffff" stroke="none" />
                <circle cx="273" cy="164.5" r="3.4" fill="#1a1d24" stroke="none" />
                <circle cx="274.2" cy="163.4" r="1.1" fill="#ffffff" stroke="none" />
                <path d="M255,161 Q270,158 284,163" fill="none" stroke="${INK}" stroke-width="3" />
                <path d="M254,155 L284,159" fill="none" stroke="${INK}" stroke-width="4" />
                <!-- Serious Set Mouth (Closed Line vs Animated Shouting Mouth!) + Chin Stubble -->
                <g class="rig-mouth-closed">
                  <path d="M268,185 Q278,184 287,185" fill="none" stroke="#6e3c24" stroke-width="2.5" />
                </g>
                <g class="rig-mouth-open" style="display:none" transform="translate(278, 184)">
                  <path d="M-11,0 Q0,-2 10,0 C10,8 6,12 -3,12 C-10,12 -12,6 -11,0 Z" fill="#4e121a" stroke-width="1.9" />
                  <path d="M-7,8 Q0,5 7,8 C4,11 -4,11 -7,8 Z" fill="#ab323e" stroke="none" />
                  <path d="M-9,0 Q0,-1.5 9,0 L8,3.2 Q0,2.4 -9,3 Z" fill="#f7f2eb" stroke-width="1" />
                </g>
                <g fill="#5e4432" stroke="none" opacity="0.72">
                  <circle cx="262" cy="192" r="1.2" /><circle cx="270" cy="195" r="1.2" /><circle cx="278" cy="194" r="1.2" />
                  <circle cx="255" cy="190" r="1.2" /><circle cx="266" cy="197" r="1.2" /><circle cx="282" cy="190" r="1.2" />
                </g>
              </g>

              <!-- Extended Bow Arm Holding Curved Wooden Longbow -->
              <g class="rig-arm-back">
                <path d="M276,222 L338,248 L330,268 L270,242 Z" fill="#4f5740" stroke-width="2.2" />
                <g class="rig-elbow-back">
                  <path d="M330,250 L346,250 L348,270 L330,270 Z" fill="#d9905b" stroke-width="1.9" />
                  <g class="rig-bow" transform="translate(342, 260)">
                    <path d="M-8,-80 Q36,0 -8,80" fill="none" stroke="#785032" stroke-width="9.5" />
                    <path d="M-8,-80 Q30,0 -8,80" fill="none" stroke="#9e6d47" stroke-width="3" />
                    <rect x="6" y="-14" width="11" height="28" rx="3" fill="#422c1d" stroke-width="1.8" />
                    <line class="rig-bowstring-top" x1="-8" y1="-78" x2="-14" y2="0" stroke="#e0d7c8" stroke-width="2" />
                    <line class="rig-bowstring-bot" x1="-14" y1="0" x2="-8" y2="78" stroke="#e0d7c8" stroke-width="2" />
                    <g class="rig-arrow">
                      <line x1="-56" y1="0" x2="54" y2="0" stroke="#8f6c47" stroke-width="3.6" />
                      <path d="M48,-7 L68,0 L48,7 L52,0 Z" fill="#c2ccd4" stroke-width="1.8" />
                      <path d="M-58,-7 L-42,-1 L-54,0 L-42,1 L-58,7 L-52,0 Z" fill="#f2ede4" stroke-width="1.4" />
                      <path d="M-54,-5 L-46,-1 L-54,5 Z" fill="#b83b32" stroke="none" />
                    </g>
                  </g>
                  <g transform="translate(350, 260)">
                    <rect x="-4" y="-10" width="11" height="5.5" rx="2.7" fill="#f2ae78" stroke-width="1.7" />
                    <rect x="-4" y="-4.5" width="11.5" height="5.5" rx="2.7" fill="#f2ae78" stroke-width="1.7" />
                    <rect x="-4" y="1" width="11" height="5.5" rx="2.7" fill="#f2ae78" stroke-width="1.7" />
                  </g>
                </g>
              </g>

              <!-- Drawing Arm (2-Joint Shoulder + Elbow pulling bowstring cleanly to cheek!) -->
              <g class="rig-arm-front">
                <path d="M224,220 L198,256 L218,268 L242,234 Z" fill="#4f5740" stroke-width="2.2" />
                <g class="rig-elbow-front">
                  <path d="M206,252 L278,250 L278,268 L206,270 Z" fill="#3f4632" stroke-width="2.2" />
                  <g transform="translate(284, 259)">
                    <path d="M-8,-10 L6,-10 L8,10 L-8,10 Z" fill="#f2ae78" stroke-width="1.9" />
                    <rect x="2" y="-9" width="12" height="5.5" rx="2.7" fill="#f7ba88" stroke-width="1.7" />
                    <rect x="2" y="-3" width="12" height="5.5" rx="2.7" fill="#f7ba88" stroke-width="1.7" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        `;
      }
    }
  };

  // =========================================================================
  // 2. SPACED-OUT BANDIT AMBUSH ROSTER (Staggered across Bridge & Far Shore!)
  //    3x Dagger Thief | 1x Kanabo Brute | 2x Agile Bandit | 2x Forest Bowman
  // =========================================================================
  const AMBUSH_SPAWNS = [
    // Wave 1: Bridge Scouts (well-spaced so they never clump!)
    { type: 'dagger',   x: 18180, slotSide: 1,  slotDist: 64  },
    { type: 'dagger',   x: 18540, slotSide: -1, slotDist: 68  },
    { type: 'shuriken', x: 18820, slotSide: 1,  slotDist: 175 },
    // Wave 2: Far Shore Vanguard (Kanabo Brute + Flankers + Archers)
    { type: 'kanabo',   x: 19160, slotSide: 1,  slotDist: 92  },
    { type: 'archer',   x: 19480, slotSide: 1,  slotDist: 360 },
    { type: 'dagger',   x: 19740, slotSide: -1, slotDist: 70  },
    { type: 'shuriken', x: 20040, slotSide: 1,  slotDist: 190 },
    { type: 'archer',   x: 20380, slotSide: 1,  slotDist: 420 }
  ];

  // Short spoken battle words mapped 1-to-1 to custom soldier voice MP3 clips in audios/
  const BANDIT_SHOUTS = {
    aggro:      ['Halt!', 'Get him!', 'Attack!'],
    dagger:     ['Slash!', 'Die!', 'Get him!'],
    kanabo:     ['Crush!', 'Smash!', 'Die!'],
    shuriken:   ['Slash!', 'Attack!', 'Die!'],
    throw:      ['Fire!', 'Hold still!'],
    archer:     ['Fire!', 'Hold still!'],
    tired:      ['Huff... huff...'],
    death:      ['Argh!'],
    waterDeath: ['No!']
  };

  // =========================================================================
  // 3. MAIN BANDIT SYSTEM CLASS (Anti-Clump Tactical AI, 2-Joint Rigging & FX)
  // =========================================================================
  class SakuraBanditSystem {
    constructor(ground, bastion) {
      this.ground = ground;
      this.bastion = bastion;
      this.svgHost = typeof document !== 'undefined' ? document.getElementById('bandits-svg-layer') : null;
      this.ambushTriggered = false;
      this.enemies = [];
      this.projectiles = [];
      this.slashes = [];
      this.floatNums = [];
      this.sparks = [];
      this.bloodParticles = [];
      this.waterSplashes = [];
      this.waterRipples = [];
      this.waterPlumes = [];
      this.knockTrails = [];
      this.playerHitCooldown = 0;
      this.globalShoutCooldown = 0;
      this.ambushToast = '';
      this.ambushToastTimer = 0;
      this.damageFlashTimer = 0;

      this._initBandits();
    }

    _initBandits() {
      for (let i = 0; i < AMBUSH_SPAWNS.length; i++) {
        const sp = AMBUSH_SPAWNS[i];
        const tpl = RIG_TEMPLATES[sp.type];
        const surfY = this._getGroundY(sp.x, -760);
        const enemy = {
          id: `bandit-${sp.type}-${i}`,
          type: sp.type,
          name: tpl.name,
          x: sp.x,
          y: surfY - tpl.h,
          w: tpl.w,
          h: tpl.h,
          vx: 0,
          vy: 0,
          facing: -1,
          onGround: true,
          hp: tpl.maxHp,
          maxHp: tpl.maxHp,
          speed: tpl.speed,
          scale: tpl.scale,
          pivots: tpl.pivots,
          slotSide: sp.slotSide,
          slotDist: sp.slotDist,
          state: 'idle', // 'idle' | 'chase' | 'retreat' | 'circle' | 'attack' | 'tired' | 'hurt' | 'dead'
          attackType: null,
          attackElapsed: 0,
          attackDuration: 0.5,
          attackHitDone: false,
          attackIndex: i % 2,
          attackCooldown: 0.18 + (i % 3) * 0.16,
          comboStep: 0,
          hurtStreak: 0,
          tiredTimer: 0,
          hurtTimer: 0,
          hurtDuration: 0.30,
          hurtStyle: 'gut',
          deadTimer: 0,
          fallingIntoWater: false,
          waterPhase: null,
          sinkTimer: 0,
          fallRot: 0,
          fallRotSpeed: 0,
          isActuallyMoving: false,
          shoutText: '',
          shoutTimer: 0,
          shoutMaxTimer: 1.1,
          shoutStyle: 'battle',
          shoutCooldown: 0.4 + (i % 4) * 0.65,
          animTime: i * 1.13,
          walkPhase: 0,
          sweatTimer: 0,
          hitFlash: 0,
          // Smoothed 2-joint skeletal pose (prevents ANY snappy/stiff jumps!)
          pose: {
            bobY: 0, offX: 0, torso: 0, head: 0, tail: 0,
            legF: 0, kneeF: 4, legB: 0, kneeB: 4,
            armF: 0, elbowF: 0, armB: 0, elbowB: 0
          },
          dom: null,
          _tf: Object.create(null)
        };
        if (this.svgHost) this._mountEnemySvg(enemy, tpl);
        this.enemies.push(enemy);
      }
    }

    resetAll() {
      this.ambushTriggered = false;
      this.ambushToast = '';
      this.ambushToastTimer = 0;
      this.damageFlashTimer = 0;
      this.projectiles.length = 0;
      this.slashes.length = 0;
      this.sparks.length = 0;
      this.bloodParticles.length = 0;
      this.waterSplashes.length = 0;
      this.waterRipples.length = 0;
      this.waterPlumes.length = 0;
      this.knockTrails.length = 0;
      this.floatNums.length = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        const sp = AMBUSH_SPAWNS[i];
        const tpl = RIG_TEMPLATES[sp.type];
        const surfY = this._getGroundY(sp.x, -760);
        e.x = sp.x;
        e.y = surfY - tpl.h;
        e.vx = 0; e.vy = 0;
        e.facing = -1;
        e.onGround = true;
        e.hp = tpl.maxHp;
        e.state = 'idle';
        e.attackType = null;
        e.attackElapsed = 0;
        e.attackHitDone = false;
        e.attackCooldown = 0.18 + (i % 3) * 0.16;
        e.comboStep = 0;
        e.hurtStreak = 0;
        e.hurtTimer = 0;
        e.tiredTimer = 0;
        e.deadTimer = 0;
        e.fallingIntoWater = false;
        e.waterPhase = null;
        e.sinkTimer = 0;
        e.fallRot = 0;
        e.hitFlash = 0;
        e.shoutTimer = 0;
        e._op = '';
        if (e.dom && e.dom.root) e.dom.root.setAttribute('opacity', '1');
        if (e.dom && e.dom.wrap) { e.dom.wrap.style.display = 'none'; e._vis = false; }
      }
    }

    _mountEnemySvg(e, tpl) {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('id', e.id);
      g.setAttribute('style', 'display:none');
      g.innerHTML = `<g class="rig-scale" transform="scale(${tpl.scale}, ${tpl.scale}) translate(-256, -456)">${tpl.buildInnerSvg()}</g>`;
      this.svgHost.appendChild(g);
      e.dom = {
        wrap: g,
        root: g.querySelector('.rig-root'),
        torso: g.querySelector('.rig-torso'),
        head: g.querySelector('.rig-head'),
        tail: g.querySelector('.rig-tail'),
        legF: g.querySelector('.rig-leg-front'),
        kneeF: g.querySelector('.rig-knee-front'),
        legB: g.querySelector('.rig-leg-back'),
        kneeB: g.querySelector('.rig-knee-back'),
        armF: g.querySelector('.rig-arm-front'),
        elbowF: g.querySelector('.rig-elbow-front'),
        armB: g.querySelector('.rig-arm-back'),
        elbowB: g.querySelector('.rig-elbow-back'),
        bowTop: g.querySelector('.rig-bowstring-top'),
        bowBot: g.querySelector('.rig-bowstring-bot'),
        bowArrow: g.querySelector('.rig-arrow'),
        heldShuriken: g.querySelector('.rig-shuriken-held'),
        mouthClosed: g.querySelector('.rig-mouth-closed'),
        mouthOpen: g.querySelector('.rig-mouth-open'),
        handFist: g.querySelector('.rig-hand-fist'),
        handKeyGrip: g.querySelector('.rig-hand-key-grip'),
        grippedKey: g.querySelector('.rig-gripped-key')
      };
    }

    _getGroundY(x, feetY) {
      if (this.bastion) {
        const by = this.bastion.getBridgeY(x);
        if (by !== null) return by;
        return this.bastion.getUpperPlateauY(x);
      }
      return this.ground.getSurfaceY(x, feetY);
    }

    getAliveCount() {
      let c = 0;
      for (let i = 0; i < this.enemies.length; i++) if (this.enemies[i].hp > 0) c++;
      return c;
    }

    /**
     * Directional melee reach-box hit detection (used across the entire active strike window of Kael's attacks!).
     * Guarantees unarmed punches, kicks, rising kicks & sword slashes connect 100% reliably without double-hitting.
     */
    _spawnBloodBurst(wx, wy, dir, hasSwords, isHeavy, isKill) {
      const f = dir || 1;
      const count = hasSwords
        ? (isKill ? 30 : (isHeavy ? 24 : 18))
        : (isKill ? 14 : (isHeavy ? 10 : 6));
      for (let i = 0; i < count; i++) {
        // Directional arterial spray fan aligned with Kael's strike direction!
        const spread = hasSwords ? 1.15 : 1.45;
        const baseAng = f > 0 ? -0.28 : (Math.PI + 0.28);
        const ang = baseAng + (Math.random() - 0.5) * spread;
        const spd = hasSwords
          ? (150 + Math.random() * (isHeavy || isKill ? 290 : 220))
          : (85 + Math.random() * 145);
        const roll = Math.random();
        const color = roll < 0.36 ? '#6b0710' : (roll < 0.80 ? '#c81220' : '#f23042');
        this.bloodParticles.push({
          x: wx + (Math.random() - 0.5) * 10,
          y: wy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd + f * (hasSwords ? 65 : 25),
          vy: Math.sin(ang) * spd - (hasSwords ? 65 : 35),
          r: hasSwords ? (2.1 + Math.random() * 2.6) : (1.6 + Math.random() * 1.7),
          color,
          streak: hasSwords && roll > 0.25,
          stuck: false,
          life: 0,
          maxLife: hasSwords ? (0.52 + Math.random() * 0.45) : (0.36 + Math.random() * 0.28)
        });
      }
      // Hard particle cap prevents GC / frame spikes during intense multi-enemy Dual Sword combos!
      if (this.bloodParticles.length > 72) {
        this.bloodParticles.splice(0, this.bloodParticles.length - 72);
      }
      // Fine crimson impact mist puff on sword slashes!
      if (hasSwords && this.waterRipples.length < 18) {
        this.waterRipples.push({
          x: wx + f * 6,
          y: wy,
          r: 6,
          maxR: isHeavy || isKill ? 34 : 24,
          ryScale: 0.82,
          color: 'rgba(185, 16, 28, ',
          life: 0,
          maxLife: 0.24
        });
      }
    }

    _triggerBanditShout(e, category, force) {
      if (!force && (e.shoutCooldown > 0 || this.globalShoutCooldown > 0)) return;
      const list = BANDIT_SHOUTS[category] || BANDIT_SHOUTS.aggro;
      const word = list[Math.floor(Math.random() * list.length)];
      const isDeath = category === 'death' || category === 'waterDeath';
      const isTired = category === 'tired';

      let played = false;
      if (window.sakuraAudio) {
        if (isDeath) {
          played = !!window.sakuraAudio.playEnemyDeathCry(e.type, category === 'waterDeath');
        } else if (!isTired) {
          played = !!window.sakuraAudio.playEnemyBattleShout(e.type, e.type === 'kanabo', word);
        }
      }

      // Trigger expressive mouth talking animation synced to actual spoken audio (or death / heavy panting)!
      if (played || isDeath || isTired) {
        e.shoutText = word;
        e.shoutMaxTimer = isDeath ? 1.40 : (isTired ? 2.60 : 1.05);
        e.shoutTimer = e.shoutMaxTimer;
        e.shoutStyle = isDeath ? 'death' : (isTired ? 'tired' : 'battle');
        e.shoutCooldown = 2.4 + Math.random() * 1.8;
        if (!isDeath && !isTired) this.globalShoutCooldown = 1.15;
      }
    }

    _spawnLakeSplash(wx, waterY, isHeavyBody, entryVx, entryVy, splashStyle) {
      if (window.sakuraAudio) window.sakuraAudio.playWaterSplash(splashStyle !== 'light');
      const style = splashStyle || 'normal';
      const vxIn = entryVx || 0;
      const vyIn = Math.abs(entryVy || 500);

      // Style-specific splash geometry (light stumble vs flat back-flop vs towering geyser vs skim vs crater!)
      const styleMul = style === 'light'
        ? { scale: 0.64, hMul: 0.62, wMul: 0.78, countMul: 0.58, tiltMul: 0.75, rings: 3, doublePlume: false }
        : style === 'flat-flop'
        ? { scale: 1.06, hMul: 0.78, wMul: 1.52, countMul: 1.15, tiltMul: 0.82, rings: 4, doublePlume: false }
        : style === 'geyser'
        ? { scale: 1.18, hMul: 1.52, wMul: 0.84, countMul: 1.22, tiltMul: 0.42, rings: 4, doublePlume: false }
        : style === 'skim'
        ? { scale: 1.12, hMul: 0.96, wMul: 1.24, countMul: 1.18, tiltMul: 1.48, rings: 4, doublePlume: false }
        : style === 'crater'
        ? { scale: 1.32, hMul: 1.42, wMul: 1.44, countMul: 1.38, tiltMul: 0.65, rings: 5, doublePlume: true }
        : { scale: 1.00, hMul: 1.00, wMul: 1.00, countMul: 1.00, tiltMul: 1.00, rings: 4, doublePlume: false };

      const impactScale = clamp(Math.hypot(vxIn * 0.52, vyIn) / 520, 0.72, 1.48) * (isHeavyBody ? 1.16 : 1.0) * styleMul.scale;
      const tilt = clamp((vxIn / 390) * styleMul.tiltMul, -0.82, 0.82);

      // 1. Sculpted central anime water-crown geyser plume (shape & lean driven by the killing shot!)
      this.waterPlumes.push({
        x: wx,
        y: waterY + 3,
        tilt: tilt,
        maxH: (60 + Math.random() * 14) * impactScale * styleMul.hMul,
        baseW: (34 + Math.random() * 8) * impactScale * styleMul.wMul,
        life: 0,
        maxLife: (style === 'light' ? 0.36 : 0.48) + (isHeavyBody ? 0.08 : 0)
      });
      if (styleMul.doublePlume) {
        // Crater slam erupts a secondary wide flanking crown wave!
        this.waterPlumes.push({
          x: wx - Math.sign(vxIn || 1) * 18,
          y: waterY + 4,
          tilt: -tilt * 0.6,
          maxH: (42 + Math.random() * 10) * impactScale,
          baseW: (48 + Math.random() * 8) * impactScale,
          life: 0,
          maxLife: 0.42
        });
      }

      // 2. High-energy directional water spray droplets & mist streaks arcing outward
      const count = Math.round((isHeavyBody ? 44 : 34) * clamp(styleMul.countMul * (0.65 + impactScale * 0.35), 0.45, 1.55));
      for (let i = 0; i < count; i++) {
        const u = (i / Math.max(1, count - 1)) * 2 - 1;
        const isCoreJet = Math.abs(u) < (style === 'geyser' ? 0.48 : 0.32);
        const spread = style === 'geyser' ? 0.66 : (style === 'flat-flop' ? 1.18 : 0.96);
        const ang = -Math.PI * 0.5 + u * spread + tilt * 0.38 + (Math.random() - 0.5) * 0.22;
        const spd = ((isCoreJet ? 315 : 190) + Math.random() * 205) * impactScale * (style === 'geyser' && isCoreJet ? 1.18 : 1.0);
        this.waterSplashes.push({
          x: wx + u * 22 * impactScale * styleMul.wMul + (Math.random() - 0.5) * 8,
          y: waterY + 2,
          vx: Math.cos(ang) * spd + vxIn * (style === 'skim' ? 0.52 : 0.30),
          vy: Math.sin(ang) * spd,
          r: (isCoreJet ? 3.2 : 2.0) + Math.random() * 2.6,
          color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#d4f7ff' : '#6fd8f2'),
          bubble: false,
          streak: true,
          life: 0,
          maxLife: (isCoreJet ? 0.56 : 0.42) + Math.random() * 0.32
        });
      }

      // 3. Expanding concentric white-foam & aqua shockwave ripple rings!
      const ringCols = [
        'rgba(255, 255, 255, ',
        'rgba(196, 248, 255, ',
        'rgba(116, 224, 248, ',
        'rgba(205, 32, 48, ',
        'rgba(255, 255, 255, '
      ];
      for (let r = 0; r < styleMul.rings; r++) {
        this.waterRipples.push({
          x: wx + tilt * r * 6,
          y: waterY + 3,
          r: 8 + r * 6,
          maxR: ((isHeavyBody ? 90 : 72) + r * 18) * clamp(impactScale * styleMul.wMul, 0.65, 1.55),
          ryScale: 0.23,
          color: ringCols[r % ringCols.length],
          life: 0,
          maxLife: (style === 'light' ? 0.44 : 0.56) + r * 0.16
        });
      }
    }

    _killBandit(e, knockDir, hasSwords, isHeavy, hitType) {
      const ex = e.x + e.w * 0.5;
      const f = knockDir || 1;
      const heavyHit = !!isHeavy || !!hasSwords;
      const shot = hitType || (isHeavy ? 'HEAVY_CROSS' : 'SNAP_JAB');
      e.hp = 0;
      e.state = 'dead';
      e.deadTimer = 0;
      e.attackType = null;
      e.onGround = false;

      // Dramatic final crimson blood burst on lethal blow!
      this._spawnBloodBurst(ex - f * 6, e.y + e.h * 0.42, f, hasSwords, true, true);
      if (window.sakuraAudio) window.sakuraAudio.playHitEnemy(hasSwords, true, true);

      // Shot-dependent launch profiles so EVERY attack sends enemies into the water differently!
      const SHOT_PROFILES = {
        MACAW_PECK:        { vx: 105, vy: -120, initRot: -8,  rotSpd: 135, minVx: 72,  pose: 'stumble',    splash: 'light',     airDrag: 0.55 },
        SNAP_JAB:          { vx: 168, vy: -175, initRot: -14, rotSpd: 185, minVx: 105, pose: 'topple',     splash: 'light',     airDrag: 0.45 },
        AIR_PUNCH:         { vx: 280, vy: -255, initRot: -20, rotSpd: 355, minVx: 145, pose: 'flail',      splash: 'normal',    airDrag: 0.35 },
        FRONT_THRUST_KICK: { vx: 415, vy: -210, initRot: -42, rotSpd: 145, minVx: 185, pose: 'gut-blast',  splash: 'flat-flop', airDrag: 0.28 },
        HEAVY_CROSS:       { vx: 455, vy: -265, initRot: -30, rotSpd: 560, minVx: 195, pose: 'flail',      splash: 'skim',      airDrag: 0.25 },
        HIGH_RISING_KICK:  { vx: 190, vy: -575, initRot: -24, rotSpd: 495, minVx: 115, pose: 'sky-pop',    splash: 'geyser',    airDrag: 0.32 },
        FLYING_JUMP_KICK:  { vx: 475, vy: -350, initRot: -34, rotSpd: 625, minVx: 205, pose: 'flail',      splash: 'skim',      airDrag: 0.24 },
        CYCLONE_SPIN:      { vx: 370, vy: -380, initRot: -28, rotSpd: 720, minVx: 175, pose: 'sky-pop',    splash: 'geyser',    airDrag: 0.28 },
        CYCLONE_SLAM:      { vx: 235, vy: 285,  initRot: 56,  rotSpd: 215, minVx: 135, pose: 'spike-dive', splash: 'crater',    airDrag: 0.20 },
        SUPER_METEOR:      { vx: 260, vy: 340,  initRot: 62,  rotSpd: 240, minVx: 150, pose: 'spike-dive', splash: 'crater',    airDrag: 0.18 },
        SUPER_CROSS:       { vx: 440, vy: -310, initRot: -32, rotSpd: 580, minVx: 190, pose: 'flail',      splash: 'skim',      airDrag: 0.25 },
        SUPER_WAVE:        { vx: 515, vy: -360, initRot: -36, rotSpd: 590, minVx: 215, pose: 'gut-blast',  splash: 'crater',    airDrag: 0.22 }
      };
      const prof = SHOT_PROFILES[shot] || SHOT_PROFILES.SNAP_JAB;

      const isBrute = e.type === 'kanabo';
      const bruteMul = isBrute ? 0.82 : 1.0;
      const swordMul = hasSwords && shot !== 'MACAW_PECK' ? 1.08 : 1.0;
      const jitterX = 0.91 + Math.random() * 0.18;
      const jitterY = 0.92 + Math.random() * 0.16;

      const rawVx = f * prof.vx * bruteMul * swordMul * jitterX;
      const rawVy = prof.vy * (prof.vy < 0 ? (bruteMul * jitterY) : jitterY);

      // Estimate time to reach Alpine Lake surface (-742) accurately for both upward launches & downward meteor slams!
      const estAirTime = rawVy < 0
        ? ((Math.abs(rawVy) * 2) / GRAVITY + 0.16)
        : 0.24;
      const estLandX = ex + rawVx * estAirTime;
      const overLakeZone = (ex >= 17865 && ex <= 18935) ||
                           (ex >= 17710 && ex <= 19060 && estLandX >= 17935 && estLandX <= 18865);

      if (overLakeZone) {
        e.fallingIntoWater = true;
        e.waterPhase = 'falling';
        e.sinkTimer = 0;
        e.secondaryRippleDone = false;
        e.waterShotType = shot;
        e.waterPoseStyle = prof.pose;
        e.waterSplashStyle = prof.splash;
        e.waterAirDrag = prof.airDrag;
        e.fallRot = f * prof.initRot;
        e.fallRotSpeed = f * prof.rotSpd * (isBrute ? 0.80 : 1.0) * (0.90 + Math.random() * 0.20);

        // Keep horizontal fling landing cleanly inside open lake water (17980..18820) without clipping stone banks!
        const minWaterX = 17980;
        const maxWaterX = 18820;
        let launchVx = rawVx;
        const projectedX = ex + launchVx * estAirTime;
        if (projectedX < minWaterX) {
          launchVx = (minWaterX - ex) / Math.max(0.24, estAirTime);
        } else if (projectedX > maxWaterX) {
          launchVx = (maxWaterX - ex) / Math.max(0.24, estAirTime);
        }
        // Respect each shot's authentic minimum knockback (stumbles stay gentle; heavy kicks soar far!)
        if (Math.abs(launchVx) < prof.minVx * 0.72) {
          const towardCenter = ex < 18400 ? 1 : -1;
          launchVx = towardCenter * prof.minVx * (0.92 + Math.random() * 0.18);
          e.fallRotSpeed = towardCenter * Math.abs(e.fallRotSpeed);
        }
        e.vx = launchVx;
        e.vy = rawVy;
        e.flingDir = launchVx >= 0 ? 1 : -1;
        this._triggerBanditShout(e, 'waterDeath', true);
      } else {
        e.fallingIntoWater = false;
        e.waterPhase = null;
        e.vx = f * Math.min(340, Math.abs(rawVx) * 0.82);
        e.vy = rawVy < 0 ? Math.max(-390, rawVy * 0.82) : -140;
        this._triggerBanditShout(e, 'death', true);
      }

      if (this.getAliveCount() === 0) {
        this.ambushToast = 'All Bandits Defeated! Go rescue Mira at the Giant Sakura Tree!';
        this.ambushToastTimer = 4.2;
        if (window.sakuraAudio) window.sakuraAudio.playVictoryChime();
      }
    }

    _applyBanditHurt(e, knockDir, hasSwords, isHeavy) {
      const ex = e.x + e.w * 0.5;
      const f = knockDir || 1;
      this._spawnBloodBurst(ex - f * 8, e.y + e.h * 0.42, f, hasSwords, isHeavy, false);
      if (window.sakuraAudio) window.sakuraAudio.playHitEnemy(hasSwords, isHeavy, false);

      // Kanabo super-armor mid-swing against light hits; plus anti-stunlock counter-snap after 3 rapid hits!
      const armored = (e.type === 'kanabo' && e.state === 'attack' && !isHeavy);
      if (!armored) {
        e.hurtStreak = (e.hurtStreak || 0) + 1;
        const counterBreak = e.hurtStreak >= 3;
        e.state = 'hurt';
        const baseDur = isHeavy ? 0.36 : (hasSwords ? 0.28 : 0.22);
        e.hurtDuration = counterBreak ? baseDur * 0.48 : baseDur;
        e.hurtTimer = e.hurtDuration;
        e.hurtStyle = isHeavy ? 'heavy' : (hasSwords ? 'slash' : 'gut');
        e.attackType = null;
        e.comboStep = 0;
        e.vx = f * (e.type === 'kanabo' ? 110 : (hasSwords ? 190 : 140));
        e.vy = isHeavy ? -185 : -95;
        e.onGround = false;
        if (counterBreak) {
          e.hurtStreak = 0;
          e.attackCooldown = 0.04; // Immediately counter-fires instead of getting infinitely stunlocked!
        }
      }
    }

    /**
     * Low-damage aerial companion swoop-peck from Kael's Red Macaw!
     * Chips away gently (4-6 DMG), spawns crisp small sparks + floating damage number,
     * and distracts the bandit briefly without overpowering Kael's own combat!
     */
    applyCompanionPeck(e, dmg, hitDir) {
      if (!e || e.hp <= 0 || e.state === 'dead') return false;
      const amt = Math.max(1, Math.round(dmg || 5));
      const f = hitDir || 1;
      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.28;

      e.hp = Math.max(0, e.hp - amt);
      e.hitFlash = 0.22;

      this.floatNums.push({
        x: ex + (Math.random() - 0.5) * 12,
        y: e.y - 12,
        vy: -68,
        text: `-${amt}`,
        color: '#ff966b',
        big: false,
        life: 0,
        maxLife: 0.65
      });

      for (let s = 0; s < 4; s++) {
        if (this.sparks.length >= 48) break;
        const ang = (s / 4) * Math.PI * 2 + Math.random() * 0.6;
        const spd = 110 + Math.random() * 65;
        this.sparks.push({
          x: ex,
          y: ey,
          vx: Math.cos(ang) * spd + f * 35,
          vy: Math.sin(ang) * spd - 25,
          color: s % 2 === 0 ? '#ffd88a' : '#ff6b78',
          life: 0,
          maxLife: 0.20
        });
      }

      if (e.hp <= 0) {
        this._killBandit(e, f, false, false, 'MACAW_PECK');
      } else {
        if (window.sakuraAudio && typeof window.sakuraAudio.playHitEnemy === 'function') {
          window.sakuraAudio.playHitEnemy(false, false, false);
        }
        // Subtle brief distraction knockback if bandit isn't mid-heavy-attack
        if (e.state !== 'attack' && e.state !== 'hurt') {
          e.state = 'hurt';
          e.hurtDuration = 0.16;
          e.hurtTimer = 0.16;
          e.hurtStyle = 'gut';
          e.vx = f * 72;
        }
      }
      return true;
    }

    applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo) {
      let bossHits = 0;
      if (this.bossRef && this.bossRef.isBossActive()) {
        bossHits = this.bossRef.applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo);
      }
      if (this.shinobiRef && this.shinobiRef.isActive()) {
        bossHits += this.shinobiRef.applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo);
      }
      if (this.miniBossRef && this.miniBossRef.isActive()) {
        bossHits += this.miniBossRef.applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo);
      }
      if (!this.ambushTriggered) return bossHits;
      const hasSwords = player && player.weapon === 'dual-swords';
      const dmg = Math.round(hasSwords ? swordDmg : unarmedDmg);
      const px = player.x + player.w * 0.5;
      const pTop = player.y - 18;
      const pBot = player.y + player.h + 26;
      const f = player.facing || 1;
      let hits = bossHits;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead') continue;
        if (hitSet && hitSet.has(e.id)) continue;

        const ex = e.x + e.w * 0.5;
        const forwardDx = (ex - px) * f;
        const overlapY = (e.y + e.h >= pTop) && (e.y <= pBot);
        if (forwardDx >= -22 && forwardDx <= reachX + e.w * 0.5 && overlapY) {
          if (hitSet) hitSet.add(e.id);
          hits++;
          e.hp = Math.max(0, e.hp - dmg);
          e.hitFlash = 0.24;

          this.floatNums.push({
            x: ex + (Math.random() - 0.5) * 14,
            y: e.y - 10,
            vy: -72,
            text: hasSwords ? `-${dmg}!` : `-${dmg}`,
            color: hasSwords ? '#ffe26a' : '#dce6f0',
            big: hasSwords || !!isHeavy,
            life: 0,
            maxLife: 0.74
          });

          const sparkCount = hasSwords ? 8 : 5;
          for (let s = 0; s < sparkCount; s++) {
            const ang = (s / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
            const spd = (hasSwords ? 200 : 135) + Math.random() * 75;
            this.sparks.push({
              x: ex - f * 8, y: e.y + e.h * 0.44,
              vx: Math.cos(ang) * spd + f * 55,
              vy: Math.sin(ang) * spd - 35,
              color: hasSwords ? '#fff1a8' : '#ffffff',
              life: 0, maxLife: 0.22
            });
          }

          if (e.hp <= 0) {
            this._killBandit(e, f, hasSwords, isHeavy, hitType);
          } else {
            this._applyBanditHurt(e, f, hasSwords, isHeavy);
          }
        }
      }
      return hits;
    }

    applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy, hitType) {
      let bossHits = 0;
      if (this.bossRef && this.bossRef.isBossActive()) {
        bossHits = this.bossRef.applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy, hitType);
      }
      if (this.shinobiRef && this.shinobiRef.isActive()) {
        bossHits += this.shinobiRef.applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy, hitType);
      }
      if (this.miniBossRef && this.miniBossRef.isActive()) {
        bossHits += this.miniBossRef.applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy, hitType);
      }
      if (!this.ambushTriggered) return bossHits;
      const hasSwords = player && player.weapon === 'dual-swords';
      const dmg = Math.round(hasSwords ? swordDmg : unarmedDmg);
      let hits = bossHits;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead') continue;
        const ex = e.x + e.w * 0.5;
        const ey = e.y + e.h * 0.52;
        const dx = ex - hitX;
        const dy = ey - hitY;
        const hitR = radius + e.w * 0.52;
        if (dx * dx + dy * dy <= hitR * hitR) {
          hits++;
          e.hp = Math.max(0, e.hp - dmg);
          e.hitFlash = 0.22;

          this.floatNums.push({
            x: ex + (Math.random() - 0.5) * 14,
            y: e.y - 10,
            vy: -68,
            text: hasSwords ? `-${dmg}!` : `-${dmg}`,
            color: hasSwords ? '#ffe26a' : '#dce6f0',
            big: hasSwords || !!isHeavy,
            life: 0,
            maxLife: 0.72
          });

          const sparkCount = hasSwords ? 7 : 4;
          for (let s = 0; s < sparkCount; s++) {
            const ang = (s / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
            const spd = (hasSwords ? 190 : 120) + Math.random() * 75;
            this.sparks.push({
              x: ex, y: ey - 8,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 35,
              color: hasSwords ? '#fff1a8' : '#ffffff',
              life: 0, maxLife: 0.22
            });
          }

          const dir = knockDir || (ex >= (player.x + player.w * 0.5) ? 1 : -1);
          if (e.hp <= 0) {
            this._killBandit(e, dir, hasSwords, isHeavy, hitType);
          } else {
            this._applyBanditHurt(e, dir, hasSwords, isHeavy);
          }
        }
      }
      return hits;
    }

    _damagePlayer(player, dmg, knockDir, msg, strikeZone, strikeY) {
      // 1. Kung-Fu Acrobatic Flip Dodge (Full Invincibility Frames!)
      if (player.isDodging) {
        if (this.playerHitCooldown <= 0) {
          this.playerHitCooldown = 0.25;
          this.floatNums.push({
            x: player.x + player.w * 0.5, y: player.y - 14, vy: -70,
            text: 'DODGE!', color: '#7ff2ff', big: true, life: 0, maxLife: 0.65
          });
        }
        return;
      }

      // 2. Active Guard Block (Hold E -> Blocks 100% of Enemy Damage!)
      if (player.isGuarding) {
        if (this.playerHitCooldown <= 0) {
          this.playerHitCooldown = 0.16;
          if (typeof player._onGuardBlock === 'function') player._onGuardBlock(knockDir, strikeZone, strikeY);
          const isSword = player.weapon === 'dual-swords';
          this.floatNums.push({
            x: player.x + player.w * 0.5, y: player.y - 16, vy: -68,
            text: isSword ? 'PARRY!' : 'BLOCKED!', color: isSword ? '#dfefff' : '#8ceeff', big: true, life: 0, maxLife: 0.68
          });
          this.ambushToast = isSword ? 'Blade Guard! Blocked 100% Damage (+1 EN)' : 'Guarded! Blocked 100% Damage (+1 EN)';
          this.ambushToastTimer = 1.25;
        }
        return;
      }

      if (this.playerHitCooldown > 0) return;
      this.playerHitCooldown = 0.56;
      this.damageFlashTimer = 0.42;
      if (typeof player.maxHp !== 'number') player.maxHp = 200;
      if (typeof player.hp !== 'number') player.hp = player.maxHp;
      player.hp = Math.max(0, player.hp - dmg);
      player.vx = (knockDir || -1) * (dmg >= 15 ? 290 : 185);
      player.vy = dmg >= 15 ? -360 : -240;
      player.onGround = false;
      player.angryTimer = 3.0;
      if (window.sakuraAudio) window.sakuraAudio.playPlayerHurt(dmg >= 15);

      this.floatNums.push({
        x: player.x + player.w * 0.5,
        y: player.y - 12,
        vy: -65,
        text: `-${dmg}`,
        color: '#ff6370',
        big: dmg >= 15,
        life: 0,
        maxLife: 0.78
      });

      if (player.isDead) return;
      if (player.hp <= 0) {
        this.playerHitCooldown = 2.5;
        this.projectiles.length = 0;
        this.ambushToast = 'Kael has fallen!';
        this.ambushToastTimer = 1.8;
        const doRespawn = () => {
          // Clean, predictable respawn right before the Bandit Bridge entrance with 2.2s spawn invulnerability!
          player.x = 17740;
          player.y = this._getGroundY(17740, -760) - player.h;
          player.vx = 0;
          player.vy = 0;
          player.onGround = true;
          player.facing = 1;
          player.hp = player.maxHp;
          player.spinAngle = 0;
          player.yawAngle = 0;
          this.playerHitCooldown = 2.2;
          this.projectiles.length = 0; // clear mid-air arrows/shurikens so Kael isn't instantly re-hit on respawn!
          this.ambushToast = 'Defeated! Respawned at Bandit Bridge Entrance (Full HP).';
          this.ambushToastTimer = 2.8;
        };
        if (typeof player.triggerDeath === 'function') {
          player.triggerDeath(doRespawn, { knockDir: knockDir || -1, duration: 1.75 });
        } else {
          doRespawn();
        }
      } else if (msg) {
        this.ambushToast = `${msg} (-${dmg} HP)`;
        this.ambushToastTimer = 1.6;
      }
    }

    // =========================================================================
    // 4. ANTI-CLUMP TACTICAL AI, ATTACK STATE MACHINE & HARD BODY SEPARATION
    // =========================================================================
    update(dt, player, time) {
      if (this.playerHitCooldown > 0) this.playerHitCooldown = Math.max(0, this.playerHitCooldown - dt);
      if (this.globalShoutCooldown > 0) this.globalShoutCooldown = Math.max(0, this.globalShoutCooldown - dt);
      if (this.ambushToastTimer > 0) this.ambushToastTimer = Math.max(0, this.ambushToastTimer - dt);
      if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);

      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;
      const pFeetY = player.y + player.h;

      if (!this.ambushTriggered && px >= 17620 && pFeetY < -520) {
        this.ambushTriggered = true;
        this.ambushToast = 'BANDIT AMBUSH! Equip Twin Swords (Q) for Higher Damage!';
        this.ambushToastTimer = 3.4;
        if (this.enemies[0] && this.enemies[0].hp > 0) {
          this._triggerBanditShout(this.enemies[0], 'aggro', true);
        }
      }

      if (!this.ambushTriggered) return;

      // Count how many enemies are actively melee-swinging right now (prevents chaotic overlap!)
      let activeAttackers = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].hp > 0 && this.enemies[i].state === 'attack') activeAttackers++;
      }

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        e.animTime += dt;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (e.shoutTimer > 0) e.shoutTimer = Math.max(0, e.shoutTimer - dt);
        if (e.shoutCooldown > 0) e.shoutCooldown = Math.max(0, e.shoutCooldown - dt);

        if (e.state === 'dead') {
          e.deadTimer += dt;
          if (e.fallingIntoWater) {
            const LAKE_WATER_Y = -742;
            if (e.waterPhase === 'falling') {
              // Shot-dependent parabolic/spike ragdoll trajectory with wind-streak trails on fast flings!
              e.vy += GRAVITY * dt;
              if (e.vy > 980) e.vy = 980;
              e.vx *= Math.exp(-dt * (e.waterAirDrag || 0.35));
              e.x = clamp(e.x + e.vx * dt, 17960, 18840);
              e.y += e.vy * dt;
              e.fallRot += e.fallRotSpeed * dt;

              if (Math.hypot(e.vx, e.vy) > 265 && Math.random() < dt * 22 && this.knockTrails.length < 28) {
                this.knockTrails.push({
                  x: e.x + e.w * 0.5 + (Math.random() - 0.5) * 18,
                  y: e.y + e.h * 0.45 + (Math.random() - 0.5) * 20,
                  vx: e.vx,
                  vy: e.vy,
                  life: 0,
                  maxLife: 0.16
                });
              }

              // High-velocity impact with Alpine Lake water surface -> shot-matched splash plume & underwater entry!
              if (e.y + e.h * 0.68 >= LAKE_WATER_Y && e.vy > 0) {
                const entryVx = e.vx;
                const entryVy = e.vy;
                const spStyle = e.waterSplashStyle || 'normal';
                e.waterPhase = 'sinking';
                e.sinkTimer = 0;
                // Realistic water plunge momentum shaped by entry style (skim slides further, crater/geyser plunges deeper!)
                const vyKeep = (spStyle === 'geyser' || spStyle === 'crater') ? 0.32 : (spStyle === 'flat-flop' ? 0.16 : 0.24);
                const vxKeep = spStyle === 'skim' ? 0.52 : (spStyle === 'flat-flop' ? 0.28 : 0.34);
                e.vy = clamp(entryVy * vyKeep, spStyle === 'light' ? 58 : 88, 215);
                e.vx = entryVx * vxKeep;
                e.fallRotSpeed *= 0.24;
                this._spawnLakeSplash(e.x + e.w * 0.5, LAKE_WATER_Y, e.type === 'kanabo', entryVx, entryVy, spStyle);
              }
            } else {
              // Realistic underwater hydrodynamic drag, buoyancy braking & gentle settling onto lakebed for 15s!
              const LAKE_BED_REST_Y = -636;
              e.sinkTimer += dt;
              e.vx *= Math.exp(-dt * 4.4);
              e.x = clamp(e.x + e.vx * dt, 17960, 18840);

              // Secondary cavity-collapse surface ripple 0.14s after entry!
              if (!e.secondaryRippleDone && e.sinkTimer >= 0.14) {
                e.secondaryRippleDone = true;
                this.waterRipples.push({
                  x: e.x + e.w * 0.5,
                  y: LAKE_WATER_Y + 3,
                  r: 10,
                  maxR: 62,
                  ryScale: 0.22,
                  color: 'rgba(235, 252, 255, ',
                  life: 0,
                  maxLife: 0.62
                });
              }

              if (e.y + e.h * 0.65 < LAKE_BED_REST_Y) {
                // Strong initial plunge decelerates smoothly into buoyant drifting sink
                e.vy = lerp(e.vy, 28, Math.min(1, dt * 5.2));
                e.y = Math.min(LAKE_BED_REST_Y - e.h * 0.65, e.y + e.vy * dt);
                e.fallRotSpeed *= Math.exp(-dt * 2.2);
                e.fallRot += e.fallRotSpeed * dt;
              } else {
                e.vy = 0;
                e.fallRotSpeed *= Math.exp(-dt * 6.5);
                e.fallRot += e.fallRotSpeed * dt;
              }
              if (e.sinkTimer < 2.2 && Math.random() < dt * (e.sinkTimer < 0.6 ? 22 : 9)) {
                this.waterSplashes.push({
                  x: e.x + e.w * 0.5 + (Math.random() - 0.5) * 30,
                  y: Math.max(LAKE_WATER_Y + 4, e.y + e.h * 0.38),
                  vx: (Math.random() - 0.5) * 28 + e.vx * 0.18,
                  vy: -48 - Math.random() * 40,
                  r: 1.6 + Math.random() * 2.5,
                  color: 'rgba(238, 253, 255, 0.88)',
                  bubble: true,
                  life: 0,
                  maxLife: 0.68
                });
              }
            }
          } else {
            e.vy += GRAVITY * dt;
            e.vx *= Math.exp(-dt * 4.5);
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            const sy = this._getGroundY(e.x + e.w * 0.5, e.y + e.h);
            if (e.y + e.h >= sy) { e.y = sy - e.h; e.vy = 0; e.onGround = true; }
          }
          continue;
        }

        const prevX = e.x;
        const ex = e.x + e.w * 0.5;
        const dx = px - ex;
        const absDx = Math.abs(dx);
        const dirToPlayer = dx >= 0 ? 1 : -1;

        if (e.state === 'hurt') {
          e.hurtTimer -= dt;
          e.vx *= Math.exp(-dt * 7);
          if (e.hurtTimer <= 0) e.state = e.tiredTimer > 0 ? 'tired' : 'idle';
        } else if (e.state === 'tired') {
          // Kanabo Brute 3.0-second exhausted recovery!
          e.tiredTimer -= dt;
          e.vx *= Math.exp(-dt * 10);
          e.sweatTimer += dt;
          if (e.sweatTimer >= 0.40) {
            e.sweatTimer = 0;
            this.sparks.push({
              x: ex + e.facing * 12, y: e.y + 20,
              vx: e.facing * (35 + Math.random() * 25),
              vy: -55 - Math.random() * 20,
              color: '#8ce6ff', life: 0, maxLife: 0.45
            });
          }
          if (e.tiredTimer <= 0) {
            e.tiredTimer = 0;
            e.state = 'idle';
            e.attackCooldown = 0.28;
            e.comboStep = 0;
          }
        } else if (e.state === 'attack') {
          this._stepEnemyAttack(e, dt, player, ex, px, py);
        } else {
          // Alert tactical aggro radius (640px melee, 760px archer) so bandits actively pressure Kael!
          const aggroDist = e.type === 'archer' ? 760 : 640;
          if (absDx < aggroDist && pFeetY < -500) {
            e.facing = dirToPlayer;
            const prevState = e.state;
            this._stepEnemyAI(e, dt, ex, px, absDx, dirToPlayer, i, activeAttackers);
            if (prevState !== 'chase' && e.state === 'chase' && absDx < 480) {
              this._triggerBanditShout(e, 'aggro', false);
            }
            if (e.state === 'attack') activeAttackers++;
          } else {
            e.state = 'idle';
            e.vx *= Math.exp(-dt * 8);
          }
        }

        // Check if an ally is directly blocking our forward path -> slow down & step smoothly instead of jamming!
        if (e.state === 'chase' || e.state === 'retreat') {
          const moveSign = Math.sign(e.vx);
          if (moveSign !== 0) {
            for (let j = 0; j < this.enemies.length; j++) {
              if (i === j || this.enemies[j].hp <= 0) continue;
              const other = this.enemies[j];
              const gap = (other.x + other.w * 0.5) - (e.x + e.w * 0.5);
              const minGap = (e.type === 'kanabo' || other.type === 'kanabo') ? 76 : 62;
              if (Math.sign(gap) === moveSign && Math.abs(gap) < minGap) {
                // Agile/Dagger flanker can leap cleanly OVER a blocking ally instead of jamming!
                if ((e.type === 'dagger' || e.type === 'shuriken') && e.onGround && absDx > 95 && Math.abs(gap) < 48) {
                  e.vy = -440;
                  e.onGround = false;
                } else {
                  e.vx *= 0.25;
                  if (Math.abs(e.vx) < 18) e.state = 'idle';
                }
                break;
              }
            }
          }
        }

        // Physics integration + smooth bridge/plateau grounding
        // Stop cleanly at bridge western edge (17860) / eastern edge (21120) so bandits NEVER walk in place!
        if ((e.x <= 17864 && e.vx < 0) || (e.x >= 21116 && e.vx > 0)) {
          e.vx = 0;
          if (e.state === 'chase' || e.state === 'retreat') e.state = 'idle';
        }

        e.vy += GRAVITY * dt;
        if (e.vy > 900) e.vy = 900;
        e.x = clamp(e.x + e.vx * dt, 17860, 21120);
        e.y += e.vy * dt;

        const surfY = this._getGroundY(e.x + e.w * 0.5, e.y + e.h);
        if (e.y + e.h >= surfY && e.vy >= 0) {
          e.y = surfY - e.h;
          e.vy = 0;
          e.onGround = true;
        } else {
          e.onGround = false;
        }

        // Advance walk animation ONLY when the bandit actually displaced horizontally (zero treadmill walking in place!)
        const actualSpeed = Math.abs(e.x - prevX) / Math.max(dt, 0.001);
        e.isActuallyMoving = e.onGround && actualSpeed > 18 && (e.state === 'chase' || e.state === 'retreat');
        if (e.isActuallyMoving) {
          e.walkPhase += dt * (e.type === 'kanabo' ? 5.6 : e.type === 'shuriken' ? 11.4 : 9.0);
        } else if (e.state === 'chase' || e.state === 'retreat') {
          if (actualSpeed <= 18 && Math.abs(e.vx) < 25) e.state = 'idle';
        }
      }

      // HARD ALL-TYPE NON-OVERLAPPING CROWD RESOLUTION (ZERO clumping or sticking together!)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.enemies.length; i++) {
          const a = this.enemies[i];
          if (a.hp <= 0) continue;
          for (let j = i + 1; j < this.enemies.length; j++) {
            const b = this.enemies[j];
            if (b.hp <= 0) continue;
            // Skip vertical overlap while one bandit is leaping over another!
            if (Math.abs(a.y - b.y) > 54) continue;
            const ax = a.x + a.w * 0.5;
            const bx = b.x + b.w * 0.5;
            let dist = bx - ax;
            const minSep = (a.type === 'kanabo' || b.type === 'kanabo') ? 68 : 56;
            if (Math.abs(dist) < minSep) {
              if (Math.abs(dist) < 0.5) dist = (i % 2 === 0 ? 1 : -1);
              const overlap = (minSep - Math.abs(dist)) * 0.52;
              const sign = dist >= 0 ? 1 : -1;
              a.x = clamp(a.x - sign * overlap, 17860, 21120);
              b.x = clamp(b.x + sign * overlap, 17860, 21120);
            }
          }
        }
      }

      this._updateProjectilesAndFX(dt, player);
    }

    _stepEnemyAI(e, dt, ex, px, absDx, dirToPlayer, idx, activeAttackers) {
      if (e.type === 'dagger') {
        // Dagger Thief: aggressive fast blade rusher with snappy 2-hit knife combos!
        const strikeRange = 80;
        const desiredDist = activeAttackers >= 3 ? 116 : (strikeRange - 8);
        if (absDx <= strikeRange && e.attackCooldown <= 0 && activeAttackers < 3) {
          const move = (e.attackIndex++ % 2 === 0) ? 'knife_lunge_stab' : 'knife_rising_ripper';
          this._startAttack(e, move, move === 'knife_lunge_stab' ? 0.36 : 0.40);
        } else if (absDx > desiredDist + 10) {
          e.state = 'chase';
          e.vx = lerp(e.vx, dirToPlayer * e.speed, Math.min(1, dt * 13));
        } else if (absDx < desiredDist - 24 && activeAttackers >= 3) {
          e.state = 'retreat';
          e.vx = lerp(e.vx, -dirToPlayer * e.speed * 0.72, Math.min(1, dt * 9));
        } else {
          e.state = 'idle';
          e.vx *= Math.exp(-dt * 12);
        }
      } else if (e.type === 'kanabo') {
        // Kanabo Brute: relentless 2-swing heavy club combo -> shorter 1.85s tired recovery!
        const strikeRange = 108;
        if (absDx <= strikeRange && e.attackCooldown <= 0) {
          const move = (e.attackIndex++ % 2 === 0) ? 'kanabo_overhead_smash' : 'kanabo_heavy_sweep';
          this._startAttack(e, move, move === 'kanabo_overhead_smash' ? 0.72 : 0.62);
        } else if (absDx > strikeRange - 14) {
          e.state = 'chase';
          e.vx = lerp(e.vx, dirToPlayer * e.speed, Math.min(1, dt * 8));
        } else {
          e.state = 'idle';
          e.vx *= Math.exp(-dt * 10);
        }
      } else if (e.type === 'shuriken') {
        // Agile Bandit: rapid 2-hit sword combos up close + active mid-range spinning shuriken barrage!
        const meleeRange = 88;
        if (absDx <= meleeRange && e.attackCooldown <= 0 && activeAttackers < 3) {
          const move = (e.attackIndex++ % 2 === 0) ? 'sword_crescent_cut' : 'sword_cross_fang';
          this._startAttack(e, move, move === 'sword_crescent_cut' ? 0.36 : 0.42);
        } else if (absDx >= 122 && absDx <= 475 && e.attackCooldown <= 0) {
          this._startAttack(e, 'shuriken_throw', 0.35);
        } else if (absDx > meleeRange + 6 && activeAttackers < 3) {
          e.state = 'chase';
          e.vx = lerp(e.vx, dirToPlayer * e.speed, Math.min(1, dt * 13));
        } else {
          e.state = 'idle';
          e.vx *= Math.exp(-dt * 12);
        }
      } else if (e.type === 'archer') {
        // Forest Bowman: quick-draw active marksman! Snaps rapid shots whenever ready; only kites while reloading!
        if (absDx >= 105 && absDx <= 660 && e.attackCooldown <= 0) {
          this._startAttack(e, 'bow_shot', 0.64);
        } else if (absDx < 200 && e.x < 21040) {
          e.state = 'retreat';
          e.vx = lerp(e.vx, -dirToPlayer * e.speed * 1.12, Math.min(1, dt * 11));
        } else if (absDx > 500) {
          e.state = 'chase';
          e.vx = lerp(e.vx, dirToPlayer * e.speed, Math.min(1, dt * 9));
        } else {
          e.state = 'idle';
          e.vx *= Math.exp(-dt * 10);
        }
      }
    }

    _startAttack(e, moveType, duration) {
      e.state = 'attack';
      e.attackType = moveType;
      e.attackElapsed = 0;
      e.attackDuration = duration;
      e.attackHitDone = false;
      e.hurtStreak = 0;
      e.vx = 0;
      const cat = moveType === 'shuriken_throw' ? 'throw' : e.type;
      this._triggerBanditShout(e, cat, false);
    }

    _stepEnemyAttack(e, dt, player, ex, px, py) {
      e.attackElapsed += dt;
      const p = clamp(e.attackElapsed / e.attackDuration, 0, 1);
      // Track Kael's side during early windup so enemies don't whiff empty air when Kael dashes past!
      if (p < 0.24) {
        e.facing = px >= ex ? 1 : -1;
      }
      const f = e.facing;
      const m = e.attackType;

      const prevHitDone = e.attackHitDone;
      if (m === 'knife_lunge_stab') {
        if (p > 0.24 && p < 0.56 && Math.abs(px - ex) > 38) e.vx = f * 340;
        else e.vx *= Math.exp(-dt * 14);
        if (!e.attackHitDone && p >= 0.42) {
          e.attackHitDone = true;
          const hx = ex + f * 52;
          const hy = e.y + 52;
          this.slashes.push({ type: 'stab', x: hx, y: hy, dir: f, life: 0, maxLife: 0.16, color: '#e6f0f8' });
          if (Math.abs(px - hx) < 42 && Math.abs(py - hy) < 48) {
            this._damagePlayer(player, 8, f, 'Dagger Lunge Stab!', 'thrust', hy);
          }
        }
      } else if (m === 'knife_rising_ripper') {
        if (p > 0.22 && p < 0.52 && Math.abs(px - ex) > 38) e.vx = f * 250;
        else e.vx *= Math.exp(-dt * 14);
        if (!e.attackHitDone && p >= 0.44) {
          e.attackHitDone = true;
          const hx = ex + f * 44;
          const hy = e.y + 40;
          this.slashes.push({ type: 'rising', x: hx, y: hy, dir: f, life: 0, maxLife: 0.18, color: '#d8ecff' });
          if (Math.abs(px - hx) < 46 && Math.abs(py - hy) < 58) {
            this._damagePlayer(player, 9, f, 'Dagger Ripper Slash!', 'low', hy);
          }
        }
      } else if (m === 'kanabo_overhead_smash') {
        if (p > 0.42 && p < 0.64) e.vx = f * 185;
        else e.vx *= Math.exp(-dt * 11);
        if (!e.attackHitDone && p >= 0.58) {
          e.attackHitDone = true;
          const hx = ex + f * 74;
          const hy = e.y + e.h - 14;
          this.slashes.push({ type: 'smash', x: hx, y: hy, dir: f, life: 0, maxLife: 0.36, color: '#f5cfa0' });
          if (Math.abs(px - hx) < 76 && Math.abs((player.y + player.h) - (e.y + e.h)) < 68) {
            this._damagePlayer(player, 18, f, 'Kanabo Crushing Smash!', 'high', e.y + 18);
          }
        }
      } else if (m === 'kanabo_heavy_sweep') {
        if (p > 0.34 && p < 0.60) e.vx = f * 230;
        else e.vx *= Math.exp(-dt * 11);
        if (!e.attackHitDone && p >= 0.52) {
          e.attackHitDone = true;
          const hx = ex + f * 76;
          const hy = e.y + 56;
          this.slashes.push({ type: 'heavy_sweep', x: hx, y: hy, dir: f, life: 0, maxLife: 0.25, color: '#ffe1b5' });
          if (Math.abs(px - hx) < 72 && Math.abs(py - hy) < 56) {
            this._damagePlayer(player, 15, f, 'Kanabo Heavy Sweep!', 'mid', hy);
          }
        }
      } else if (m === 'sword_crescent_cut') {
        if (p > 0.18 && p < 0.48 && Math.abs(px - ex) > 40) {
          e.vx = f * 325;
          if (e.onGround && p < 0.26) { e.vy = -220; e.onGround = false; }
        } else e.vx *= Math.exp(-dt * 12);
        if (!e.attackHitDone && p >= 0.40) {
          e.attackHitDone = true;
          const hx = ex + f * 58;
          const hy = e.y + 46;
          this.slashes.push({ type: 'sword_arc', x: hx, y: hy, dir: f, life: 0, maxLife: 0.20, color: '#ffe8b8' });
          if (Math.abs(px - hx) < 54 && Math.abs(py - hy) < 52) {
            this._damagePlayer(player, 10, f, 'Agile Sword Crescent!', 'high', hy);
          }
        }
      } else if (m === 'sword_cross_fang') {
        if (p > 0.20 && p < 0.48 && Math.abs(px - ex) > 40) e.vx = f * 310;
        else if (p > 0.64 && p < 0.92) e.vx = -f * 235;
        else e.vx *= Math.exp(-dt * 12);
        if (!e.attackHitDone && p >= 0.42) {
          e.attackHitDone = true;
          const hx = ex + f * 58;
          const hy = e.y + 56;
          this.slashes.push({ type: 'cross_slash', x: hx, y: hy, dir: f, life: 0, maxLife: 0.20, color: '#ffffff' });
          if (Math.abs(px - hx) < 54 && Math.abs(py - hy) < 50) {
            this._damagePlayer(player, 11, f, 'Agile Cross-Fang Cut!', 'low', hy);
          }
        }
      } else if (m === 'shuriken_throw') {
        e.vx *= Math.exp(-dt * 14);
        if (!e.attackHitDone && p >= 0.44) {
          e.attackHitDone = true;
          const sx = ex + f * 24;
          const sy = e.y + 24;
          const leadX = px + (player.vx || 0) * 0.10;
          const aimX = leadX - sx;
          const aimY = (py - 16) - sy;
          const len = Math.max(1, Math.hypot(aimX, aimY));
          this.projectiles.push({
            kind: 'shuriken',
            owner: e,
            x: sx, y: sy,
            vx: (aimX / len) * 590,
            vy: clamp((aimY / len) * 590, -165, 165),
            rot: 0,
            dmg: 5,
            life: 2.0
          });
        }
      } else if (m === 'bow_shot') {
        e.vx *= Math.exp(-dt * 14);
        if (!e.attackHitDone && p >= 0.68) {
          e.attackHitDone = true;
          const ax = ex + f * 30;
          const ay = e.y + 34;
          const spd = 640;
          const rawDistX = px - ax;
          const estT = clamp(Math.abs(rawDistX) / spd, 0.12, 1.0);
          const leadDistX = (px + (player.vx || 0) * estT * 0.22) - ax;
          const distY = (py - 18) - ay;
          const flightT = clamp(Math.abs(leadDistX) / spd, 0.12, 1.15);
          const arrowG = 320;
          const vy = clamp((distY - 0.5 * arrowG * flightT * flightT) / flightT, -260, 180);
          this.projectiles.push({
            kind: 'arrow',
            owner: e,
            x: ax, y: ay,
            vx: (leadDistX >= 0 ? 1 : -1) * spd,
            vy,
            g: arrowG,
            dmg: 10,
            life: 2.6
          });
        }
      }

      if (!prevHitDone && e.attackHitDone && window.sakuraAudio) {
        window.sakuraAudio.playEnemyAttack(m);
      }

      if (p >= 1) {
        const absDxNow = Math.abs(px - ex);
        // Active 2-Hit Combo Follow-ups so enemies fight dynamically instead of waiting after 1 hit!
        if (e.type === 'dagger' && e.comboStep === 0 && absDxNow <= 108) {
          e.comboStep = 1;
          const nextMove = m === 'knife_lunge_stab' ? 'knife_rising_ripper' : 'knife_lunge_stab';
          this._startAttack(e, nextMove, nextMove === 'knife_lunge_stab' ? 0.35 : 0.38);
          return;
        }
        if (e.type === 'shuriken' && e.comboStep === 0 && m !== 'shuriken_throw' && absDxNow <= 116) {
          e.comboStep = 1;
          const nextMove = m === 'sword_crescent_cut' ? 'sword_cross_fang' : 'sword_crescent_cut';
          this._startAttack(e, nextMove, nextMove === 'sword_crescent_cut' ? 0.35 : 0.40);
          return;
        }
        if (e.type === 'kanabo' && e.comboStep === 0 && absDxNow <= 130) {
          // Kanabo Brute throws an active 2-hit heavy combo before catching his breath!
          e.comboStep = 1;
          const nextMove = m === 'kanabo_overhead_smash' ? 'kanabo_heavy_sweep' : 'kanabo_overhead_smash';
          this._startAttack(e, nextMove, nextMove === 'kanabo_overhead_smash' ? 0.70 : 0.60);
          return;
        }

        e.attackType = null;
        e.comboStep = 0;
        if (e.type === 'kanabo') {
          e.state = 'tired';
          e.tiredTimer = 1.85;
          e.sweatTimer = 0;
          this._triggerBanditShout(e, 'tired', true);
        } else {
          e.state = 'idle';
          if (e.type === 'archer') {
            e.attackCooldown = 0.68 + Math.random() * 0.20;
          } else if (e.type === 'shuriken') {
            e.attackCooldown = m === 'shuriken_throw' ? (0.48 + Math.random() * 0.16) : (0.38 + Math.random() * 0.14);
          } else {
            e.attackCooldown = 0.36 + Math.random() * 0.14;
          }
        }
      }
    }

    /**
     * Solid horizontal pushbox collision between Kael and a living bandit on the same ground plane.
     * Prevents enemies & Kael from ever ghosting/passing through each other (jumping OVER still works cleanly!).
     */
    _resolveSinglePlayerCollision(e, player) {
      if (!player || e.hp <= 0 || player.isDodging) return;
      // Allow clean jump-overs whenever either fighter is high above the other!
      const pFeet = player.y + player.h;
      const eFeet = e.y + e.h;
      if (Math.abs(pFeet - eFeet) > 58) return;

      const px = player.x + player.w * 0.5;
      const ex = e.x + e.w * 0.5;
      let dx = ex - px;
      const minDist = e.type === 'kanabo' ? 60 : 50;
      if (Math.abs(dx) >= minDist) return;

      // Determine true side cleanly (prefer enemy's existing side relative to Kael's facing so nobody teleports behind!)
      const sign = Math.abs(dx) > 0.5 ? (dx > 0 ? 1 : -1) : (player.facing || 1);
      const overlap = minDist - Math.abs(dx);
      const playerWeight = e.type === 'kanabo' ? 0.55 : 0.30;
      const enemyWeight = 1 - playerWeight;

      // Cap per-frame push so surrounding crowds NEVER violently ping-pong or teleport Kael!
      const playerPush = Math.min(overlap * playerWeight, 10);
      const enemyPush = Math.min(overlap * enemyWeight, 14);
      player.x = clamp(player.x - sign * playerPush, 18, 33360);
      e.x = clamp(e.x + sign * enemyPush, 17860, 21120);

      // Cancel inward velocity component so neither fighter slides through the other during lunges!
      if (player.vx * sign > 0) player.vx = 0;
      if (e.vx * sign < 0) e.vx = 0;
    }

    resolvePlayerBodyCollisions(player) {
      if (!player) return;
      if (this.bossRef && typeof this.bossRef.resolvePlayerBodyCollision === 'function') {
        this.bossRef.resolvePlayerBodyCollision(player);
      }
      if (!this.ambushTriggered) return;
      // Only enforce Bandit Bridge crowd separation while bandits are alive near Bandit Bridge (never lock Kael past Pagoda!)
      if (player.x > 21800 || this.getAliveCount() <= 0) return;
      const startX = player.x;
      for (let i = 0; i < this.enemies.length; i++) {
        this._resolveSinglePlayerCollision(this.enemies[i], player);
      }
      // Cap total cumulative crowd displacement per frame to ±12px so Kael NEVER teleports or ping-pongs!
      player.x = clamp(player.x, Math.max(18, startX - 12), Math.min(33360, startX + 12));
    }

    _updateProjectilesAndFX(dt, player) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        if (pr.g) pr.vy += pr.g * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (pr.kind === 'shuriken') pr.rot += dt * 22 * (pr.vx >= 0 ? 1 : -1);

        const groundY = this._getGroundY(pr.x, pr.y);
        if (pr.life <= 0 || pr.y >= groundY + 4) {
          this.projectiles.splice(i, 1);
          continue;
        }
        // E-Guard Projectile Counter-Leap! Catching an incoming shuriken or arrow with E deflects it & vaults Kael toward the thrower!
        if (player.isGuarding && Math.abs(pr.x - px) < 52 && Math.abs(pr.y - py) < 56) {
          const thrower = pr.owner && pr.owner.hp > 0 ? pr.owner : null;
          const targetX = thrower
            ? (thrower.x + thrower.w * 0.5)
            : (px + (pr.vx >= 0 ? -260 : 260));
          if (typeof player._onProjectileCounterLeap === 'function') {
            player._onProjectileCounterLeap(targetX, pr.x, pr.y);
          }
          // Bright steel deflect spark burst where Kael parried the thrown weapon!
          for (let s = 0; s < 10; s++) {
            const ang = (s / 10) * Math.PI * 2 + Math.random() * 0.3;
            const spd = 150 + Math.random() * 140;
            this.sparks.push({
              x: pr.x, y: pr.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 45,
              color: s % 2 === 0 ? '#ffe578' : '#8ceeff',
              life: 0, maxLife: 0.28
            });
          }
          this.floatNums.push({
            x: px, y: player.y - 18, vy: -76,
            text: 'COUNTER LEAP!', color: '#ffe26a', big: true, life: 0, maxLife: 0.78
          });
          this.ambushToast = pr.kind === 'shuriken'
            ? 'Shuriken Countered! Leaping to Bandit (+12 EN)'
            : 'Arrow Countered! Leaping to Bowman (+12 EN)';
          this.ambushToastTimer = 1.45;
          this.projectiles.splice(i, 1);
          continue;
        }

        // Hit Kael! (If Kael is Crouching with S / Down Arrow, thrown shurikens & arrows fly safely OVER his head!)
        if (Math.abs(pr.x - px) < 22 && Math.abs(pr.y - py) < 42) {
          if (player.isCrouching) {
            if (!pr.duckNotified) {
              pr.duckNotified = true;
              if (window.sakuraAudio) window.sakuraAudio.playDuckWhoosh();
              this.floatNums.push({
                x: px, y: player.y + 18, vy: -58,
                text: 'DUCK!', color: '#9bf2b8', big: false, life: 0, maxLife: 0.55
              });
            }
            continue;
          }
          this._damagePlayer(
            player, pr.dmg, pr.vx >= 0 ? 1 : -1,
            pr.kind === 'shuriken' ? 'Bandit Shuriken!' : 'Forest Bowman Arrow!',
            pr.y < player.y + 42 ? 'high' : 'mid',
            pr.y
          );
          this.projectiles.splice(i, 1);
        }
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life += dt;
        if (this.slashes[i].life >= this.slashes[i].maxLife) this.slashes.splice(i, 1);
      }
      for (let i = this.floatNums.length - 1; i >= 0; i--) {
        const fn = this.floatNums[i];
        fn.life += dt;
        fn.y += fn.vy * dt;
        fn.vy *= Math.exp(-dt * 3.5);
        if (fn.life >= fn.maxLife) this.floatNums.splice(i, 1);
      }
      if (this.sparks.length > 48) this.sparks.splice(0, this.sparks.length - 48);
      if (this.waterSplashes.length > 96) this.waterSplashes.splice(0, this.waterSplashes.length - 96);
      if (this.waterRipples.length > 26) this.waterRipples.splice(0, this.waterRipples.length - 26);
      if (this.waterPlumes.length > 10) this.waterPlumes.splice(0, this.waterPlumes.length - 10);
      if (this.knockTrails.length > 28) this.knockTrails.splice(0, this.knockTrails.length - 28);
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 420 * dt;
        if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
      }

      // Update directional crimson blood droplets (parabolic spray + ground/bridge settle + lake dissolve!)
      for (let i = this.bloodParticles.length - 1; i >= 0; i--) {
        const bp = this.bloodParticles[i];
        bp.life += dt;
        if (bp.life >= bp.maxLife) {
          this.bloodParticles.splice(i, 1);
          continue;
        }
        if (!bp.stuck) {
          bp.vy += 1180 * dt;
          bp.vx *= Math.exp(-dt * 1.4);
          bp.x += bp.vx * dt;
          bp.y += bp.vy * dt;
          const surfY = this._getGroundY(bp.x, bp.y);
          if (bp.y >= surfY + 1 && bp.vy > 0) {
            bp.y = surfY + 1;
            bp.vx = 0;
            bp.vy = 0;
            bp.stuck = true;
            bp.life = Math.max(bp.life, bp.maxLife * 0.45);
          } else if (bp.x >= 17940 && bp.x <= 18860 && bp.y >= -742) {
            this.bloodParticles.splice(i, 1);
          }
        }
      }

      // Update Alpine Lake water splash plumes & rising underwater bubbles!
      for (let i = this.waterSplashes.length - 1; i >= 0; i--) {
        const ws = this.waterSplashes[i];
        ws.life += dt;
        if (ws.life >= ws.maxLife) {
          this.waterSplashes.splice(i, 1);
          continue;
        }
        ws.x += ws.vx * dt;
        ws.y += ws.vy * dt;
        if (ws.bubble) {
          ws.vx += Math.sin(ws.life * 16) * 28 * dt;
          if (ws.y <= -742) { this.waterSplashes.splice(i, 1); continue; }
        } else {
          ws.vy += 980 * dt;
          if (ws.y > -738 && ws.vy > 0) { this.waterSplashes.splice(i, 1); continue; }
        }
      }

      // Update expanding water splash ripples & crimson slash-mist rings!
      for (let i = this.waterRipples.length - 1; i >= 0; i--) {
        const rg = this.waterRipples[i];
        rg.life += dt;
        if (rg.life >= rg.maxLife) {
          this.waterRipples.splice(i, 1);
          continue;
        }
        const u = clamp(rg.life / rg.maxLife, 0, 1);
        rg.r = lerp(6, rg.maxR, 1 - (1 - u) * (1 - u));
      }

      // Update sculpted Alpine Lake water-crown geyser plumes!
      for (let i = this.waterPlumes.length - 1; i >= 0; i--) {
        const pl = this.waterPlumes[i];
        pl.life += dt;
        if (pl.life >= pl.maxLife) this.waterPlumes.splice(i, 1);
      }

      // Update mid-air knockback wind-streak trails!
      for (let i = this.knockTrails.length - 1; i >= 0; i--) {
        const kt = this.knockTrails[i];
        kt.life += dt;
        if (kt.life >= kt.maxLife) this.knockTrails.splice(i, 1);
      }
    }

    // =========================================================================
    // 5. SMOOTH 2-JOINT SKELETAL RIGGING ENGINE (Shoulder+Elbow, Hip+Knee!)
    // =========================================================================
    _setTf(e, key, el, val) {
      if (el && e._tf[key] !== val) {
        e._tf[key] = val;
        el.setAttribute('transform', val);
      }
    }

    syncSVGs(camX, camY, logicalW, logicalH, dt) {
      if (!this.svgHost) return;
      const dt60 = clamp((dt || 0.01667) * 60, 0.05, 3.0);
      const tgt = this._tgtScratch || (this._tgtScratch = {
        bobY: 0, offX: 0, torso: 0, head: 0, tail: 0,
        legF: 0, kneeF: 6, legB: 0, kneeB: 6,
        armF: 0, elbowF: -12, armB: 0, elbowB: -12
      });
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.dom) continue;

        const sx = (e.x + e.w * 0.5) - camX;
        const sy = (e.y + e.h) + 7 - camY;
        const deadVisWindow = e.deadTimer < 15.0;
        const visible = this.ambushTriggered && (e.state !== 'dead' || deadVisWindow) &&
                        sx > -140 && sx < logicalW + 140 && sy > -140 && sy < logicalH + 180;

        if (!visible) {
          if (e._vis !== false) { e._vis = false; e.dom.wrap.style.display = 'none'; }
          continue;
        }
        if (e._vis !== true) { e._vis = true; e.dom.wrap.style.display = 'inline'; }

        const d = e.dom;
        const p = e.pivots;
        tgt.bobY = 0; tgt.offX = 0; tgt.torso = 0; tgt.head = 0; tgt.tail = 0;
        tgt.legF = 0; tgt.kneeF = 6; tgt.legB = 0; tgt.kneeB = 6;
        tgt.armF = 0; tgt.elbowF = -12; tgt.armB = 0; tgt.elbowB = -12;
        let rootRot = 0, opacity = 1, bowPull = 0, showBowArrow = true, showShuriken = true;
        let blendRate = 0.28;

        if (e.state === 'dead') {
          const fadeOut = clamp(1 - Math.max(0, e.deadTimer - 13.8) / 1.2, 0, 1);
          if (e.fallingIntoWater) {
            // Dynamic mid-air flailing ragdoll arc -> weightless underwater drift & settling for 15s!
            rootRot = e.fallRot * (e.facing < 0 ? -1 : 1);
            if (e.waterPhase === 'falling') {
              const pStyle = e.waterPoseStyle || 'flail';
              const flail = Math.sin(e.deadTimer * 22);
              const flail2 = Math.cos(e.deadTimer * 18);
              if (pStyle === 'gut-blast') {
                // Front Thrust Kick / Super Wave: doubled over clutching chest/gut flying backward!
                tgt.torso = 32 + flail * 4;
                tgt.head = 26 + flail2 * 5;
                tgt.armF = 44 + flail * 8;  tgt.elbowF = -84;
                tgt.armB = 38 - flail * 8;  tgt.elbowB = -76;
                tgt.legF = -42 + flail2 * 10; tgt.kneeF = 36;
                tgt.legB = -18 - flail2 * 10; tgt.kneeB = 28;
                tgt.tail = -36;
              } else if (pStyle === 'sky-pop') {
                // High Rising Kick / Cyclone Spin: arched wide skyward somersault!
                tgt.torso = -34 + flail * 6;
                tgt.head = -38 + flail2 * 8;
                tgt.armF = -142 + flail * 22; tgt.elbowF = -10;
                tgt.armB = 112 - flail * 22;  tgt.elbowB = -12;
                tgt.legF = -58 + flail2 * 22; tgt.kneeF = 24;
                tgt.legB = 48 - flail2 * 22;  tgt.kneeB = 34;
                tgt.tail = -46;
              } else if (pStyle === 'spike-dive') {
                // Meteor / Cyclone Slam: nose-first downward meteor spike plunge!
                tgt.torso = 24;
                tgt.head = -18;
                tgt.armF = -148 + flail * 10; tgt.elbowF = -6;
                tgt.armB = -132 - flail * 10; tgt.elbowB = -8;
                tgt.legF = 24 + flail2 * 8;   tgt.kneeF = 18;
                tgt.legB = 38 - flail2 * 8;   tgt.kneeB = 22;
                tgt.tail = -52;
              } else if (pStyle === 'stumble' || pStyle === 'topple') {
                // Snap Jab / Macaw Peck: off-balance arms-waving stumble backward off the log!
                const wave = Math.sin(e.deadTimer * 15);
                tgt.torso = -16 + wave * 6;
                tgt.head = -24 + wave * 6;
                tgt.armF = -92 + wave * 28; tgt.elbowF = -26;
                tgt.armB = -54 - wave * 28; tgt.elbowB = -24;
                tgt.legF = -24 + wave * 14; tgt.kneeF = 44;
                tgt.legB = 18 - wave * 14;  tgt.kneeB = 38;
                tgt.tail = -20;
              } else {
                // Heavy Cross / Flying Jump Kick / Air Punch: fast tumbling mid-air flail!
                tgt.torso = -22 + flail * 8;
                tgt.head = -30 + flail2 * 10;
                tgt.armF = -124 + flail * 34; tgt.elbowF = -18 + flail2 * 14;
                tgt.armB = 86 - flail * 32;   tgt.elbowB = -22 - flail2 * 14;
                tgt.legF = -48 + flail2 * 26; tgt.kneeF = 62 - flail * 18;
                tgt.legB = 38 - flail2 * 26;  tgt.kneeB = 54 + flail * 18;
                tgt.tail = -38 + flail * 14;
              }
              opacity = fadeOut;
              blendRate = 0.48;
            } else {
              const drift = Math.sin(e.sinkTimer * 2.8);
              tgt.torso = -8 + drift * 4;
              tgt.head = -12 - drift * 5;
              tgt.armF = -76 + drift * 12; tgt.elbowF = -12;
              tgt.armB = 52 - drift * 10;  tgt.elbowB = -14;
              tgt.legF = -20 + drift * 8;  tgt.kneeF = 34;
              tgt.legB = 18 - drift * 8;   tgt.kneeB = 28;
              tgt.tail = -18 + drift * 10;
              const waterAlpha = lerp(0.95, 0.72, clamp(e.sinkTimer / 0.85, 0, 1));
              opacity = waterAlpha * fadeOut;
              blendRate = 0.22;
            }
          } else {
            const dp = clamp(e.deadTimer / 0.45, 0, 1);
            rootRot = -90 * smoothstep(dp);
            tgt.bobY = 18 * smoothstep(dp);
            tgt.torso = 14 * smoothstep(dp);
            tgt.head = -18 * smoothstep(dp);
            tgt.armF = 44 * smoothstep(dp); tgt.elbowF = -14;
            tgt.legF = -22 * smoothstep(dp); tgt.kneeF = 46 * smoothstep(dp);
            opacity = fadeOut;
          }
        } else if (e.state === 'hurt') {
          // 2-Phase Realistic Biomechanical Hit-Reaction Rigging:
          // Phase 1 (0..32%): Explosive Impact Whiplash / Gut Crumple -> Phase 2 (32..100%): Weak-Knees Groggy Stagger!
          const u = 1 - clamp(e.hurtTimer / Math.max(0.01, e.hurtDuration || 0.30), 0, 1);
          const vib = Math.sin(e.animTime * 46);
          if (u < 0.32) {
            const snap = smoothstep(u / 0.32);
            if (e.hurtStyle === 'gut') {
              // Unarmed gut/chest strike: doubles over clutching torso, knees buckle inward!
              tgt.bobY = 20 * snap;
              tgt.offX = -10 * snap + vib * 3.5;
              tgt.torso = 30 * snap;
              tgt.head = 26 * snap;
              tgt.armF = 38 * snap; tgt.elbowF = -76 * snap;
              tgt.armB = 32 * snap; tgt.elbowB = -68 * snap;
              tgt.legF = -28 * snap; tgt.kneeF = 58 * snap;
              tgt.legB = 22 * snap;  tgt.kneeB = 52 * snap;
              tgt.tail = -24 * snap;
            } else {
              // Twin Short Swords / Heavy Impact: violent head-back whiplash, weapon arm flings wide open!
              const heavyMul = e.hurtStyle === 'heavy' ? 1.22 : 1.0;
              tgt.bobY = 12 * snap;
              tgt.offX = -15 * snap * heavyMul + vib * 4.2;
              tgt.torso = -28 * snap * heavyMul;
              tgt.head = -34 * snap * heavyMul;
              tgt.armF = 56 * snap;  tgt.elbowF = -16 * snap;
              tgt.armB = -46 * snap; tgt.elbowB = -24 * snap;
              tgt.legF = -32 * snap; tgt.kneeF = 52 * snap;
              tgt.legB = 26 * snap;  tgt.kneeB = 38 * snap;
              tgt.tail = 28 * snap;
            }
          } else {
            // Weak-knees groggy stagger ("adapana wenawa wage"): knees sag low, hunched & swaying shakily!
            const w = clamp((u - 0.32) / 0.68, 0, 1);
            const sag = Math.sin(w * Math.PI);
            const sway = Math.sin(e.animTime * 22) * 3.5 * sag;
            tgt.bobY = 10 + 16 * sag;
            tgt.offX = -8 * (1 - w) + sway;
            tgt.torso = 24 * sag;
            tgt.head = 22 * sag - 4 * (1 - sag);
            tgt.armF = 34 * sag;  tgt.elbowF = 12 * sag - 14 * (1 - sag);
            tgt.armB = 26 * sag;  tgt.elbowB = -20;
            tgt.legF = -24 * sag - 6; tgt.kneeF = 56 * sag + 14;
            tgt.legB = 20 * sag + 6;  tgt.kneeB = 50 * sag + 12;
            tgt.tail = 14 * sag;
          }
          opacity = e.hitFlash > 0 && Math.sin(e.animTime * 48) > 0 ? 0.62 : 1;
          blendRate = 0.52;
        } else if (e.state === 'tired') {
          // Kanabo Brute hunched, knee-bent, chest-heaving exhausted recovery!
          const pant = Math.sin(e.animTime * 5.2);
          tgt.bobY = 10 + pant * 5.5;
          tgt.torso = 22 + pant * 3.8;
          tgt.head = 18 - pant * 3.0;
          tgt.armF = 24 + pant * 4.5;
          tgt.elbowF = 18 + pant * 3.0;
          tgt.armB = 20 + pant * 3.5;
          tgt.elbowB = -24;
          tgt.legF = -16; tgt.kneeF = 28;
          tgt.legB = 14;  tgt.kneeB = 22;
          tgt.tail = 12 + pant * 6;
        } else if (e.state === 'attack') {
          const t = clamp(e.attackElapsed / e.attackDuration, 0, 1);
          const m = e.attackType;
          blendRate = 0.62;

          const prevHitDone = e.attackHitDone;
      if (m === 'knife_lunge_stab') {
            // 1. Deep crouch coil (elbow pulled back by ribs) -> 2. Explosive full-extension knife stab -> 3. Recoil!
            if (t < 0.32) {
              const w = smoothstep(t / 0.32);
              tgt.bobY = 14 * w; tgt.offX = -12 * w; tgt.torso = 14 * w; tgt.head = -8 * w;
              tgt.armF = 28 * w; tgt.elbowF = -78 * w; tgt.armB = -24 * w; tgt.elbowB = -45 * w;
              tgt.legF = -26 * w; tgt.kneeF = 44 * w; tgt.legB = 22 * w; tgt.kneeB = 34 * w;
            } else if (t < 0.62) {
              const s = smoothstep((t - 0.32) / 0.18);
              tgt.bobY = lerp(14, 10, s); tgt.offX = lerp(-12, 32, s); tgt.torso = lerp(14, 24, s); tgt.head = -12;
              tgt.armF = lerp(28, -76, s); tgt.elbowF = lerp(-78, -4, s); // Elbow snaps straight into thrust!
              tgt.armB = lerp(-24, 46, s); tgt.elbowB = -22;
              tgt.legF = lerp(-26, -34, s); tgt.kneeF = 38; tgt.legB = lerp(22, 38, s); tgt.kneeB = 10;
            } else {
              const r = smoothstep((t - 0.62) / 0.38);
              tgt.offX = lerp(32, 0, r); tgt.torso = lerp(24, 4, r);
              tgt.armF = lerp(-76, -8, r); tgt.elbowF = lerp(-4, -22, r);
            }
          } else if (m === 'knife_rising_ripper') {
            // 1. Drop shoulder low -> 2. Vicious upward rising ripper slash -> 3. Smooth guard reset
            if (t < 0.34) {
              const w = smoothstep(t / 0.34);
              tgt.bobY = 16 * w; tgt.torso = 18 * w; tgt.head = -6 * w;
              tgt.armF = 42 * w; tgt.elbowF = -32 * w; tgt.armB = 24 * w;
              tgt.legF = -20 * w; tgt.kneeF = 38 * w; tgt.legB = 20 * w; tgt.kneeB = 34 * w;
            } else if (t < 0.64) {
              const s = smoothstep((t - 0.34) / 0.20);
              tgt.bobY = lerp(16, -10, s); tgt.offX = 18 * s; tgt.torso = lerp(18, -12, s); tgt.head = -10;
              tgt.armF = lerp(42, -122, s); tgt.elbowF = lerp(-32, -8, s);
              tgt.armB = lerp(24, 38, s); tgt.elbowB = -30;
              tgt.legF = lerp(-20, 14, s); tgt.kneeF = 12; tgt.legB = -14; tgt.kneeB = 18;
            } else {
              const r = smoothstep((t - 0.64) / 0.36);
              tgt.offX = lerp(18, 0, r); tgt.torso = lerp(-12, 0, r);
              tgt.armF = lerp(-122, -10, r); tgt.elbowF = -18;
            }
          } else if (m === 'kanabo_overhead_smash') {
            // Heavy wind-up hoisting club behind head -> explosive earth-crushing slam!
            if (t < 0.48) {
              const w = smoothstep(t / 0.48);
              tgt.torso = -22 * w; tgt.head = -14 * w; tgt.bobY = -6 * w;
              tgt.armF = -92 * w; tgt.elbowF = -48 * w; tgt.armB = -34 * w; tgt.elbowB = -42 * w;
              tgt.legF = -14 * w; tgt.kneeF = 18 * w; tgt.legB = 16 * w; tgt.kneeB = 24 * w;
            } else if (t < 0.68) {
              const s = smoothstep((t - 0.48) / 0.16);
              tgt.torso = lerp(-22, 26, s); tgt.head = lerp(-14, 14, s); tgt.bobY = lerp(-6, 16, s); tgt.offX = 22 * s;
              tgt.armF = lerp(-92, 34, s); tgt.elbowF = lerp(-48, 22, s);
              tgt.armB = lerp(-34, 32, s); tgt.elbowB = -24;
              tgt.legF = -26 * s; tgt.kneeF = 40 * s; tgt.legB = 26 * s; tgt.kneeB = 22 * s;
            } else {
              const r = smoothstep((t - 0.68) / 0.32);
              tgt.torso = lerp(26, 22, r); tgt.head = 16; tgt.bobY = lerp(16, 12, r); tgt.offX = lerp(22, 6, r);
              tgt.armF = lerp(34, 24, r); tgt.elbowF = 18;
              tgt.legF = -18; tgt.kneeF = 30; tgt.legB = 16; tgt.kneeB = 22;
            }
          } else if (m === 'kanabo_heavy_sweep') {
            if (t < 0.40) {
              const w = smoothstep(t / 0.40);
              tgt.torso = -16 * w; tgt.offX = -12 * w;
              tgt.armF = 56 * w; tgt.elbowF = -52 * w; tgt.armB = -28 * w;
              tgt.legF = -18 * w; tgt.kneeF = 28 * w; tgt.legB = 18 * w; tgt.kneeB = 24 * w;
            } else if (t < 0.68) {
              const s = smoothstep((t - 0.40) / 0.18);
              tgt.torso = lerp(-16, 24, s); tgt.offX = lerp(-12, 26, s);
              tgt.armF = lerp(56, -78, s); tgt.elbowF = lerp(-52, 8, s);
              tgt.armB = lerp(-28, 36, s);
              tgt.legF = -28; tgt.kneeF = 36; tgt.legB = 28; tgt.kneeB = 16;
            } else {
              const r = smoothstep((t - 0.68) / 0.32);
              tgt.torso = lerp(24, 20, r); tgt.offX = lerp(26, 4, r);
              tgt.armF = lerp(-78, 22, r); tgt.elbowF = 14;
            }
          } else if (m === 'sword_crescent_cut') {
            // Agile leaping overhead-to-low diagonal sword cleave!
            if (t < 0.32) {
              const w = smoothstep(t / 0.32);
              tgt.bobY = -8 * w; tgt.torso = -10 * w;
              tgt.armF = -104 * w; tgt.elbowF = -42 * w; tgt.armB = 26 * w;
              tgt.legF = -28 * w; tgt.kneeF = 54 * w; tgt.legB = 22 * w; tgt.kneeB = 46 * w;
            } else if (t < 0.62) {
              const s = smoothstep((t - 0.32) / 0.20);
              tgt.offX = 24 * s; tgt.torso = lerp(-10, 22, s);
              tgt.armF = lerp(-104, 24, s); tgt.elbowF = lerp(-42, 6, s);
              tgt.armB = lerp(26, -34, s);
              tgt.legF = -24; tgt.kneeF = 32; tgt.legB = 30; tgt.kneeB = 16;
            } else {
              const r = smoothstep((t - 0.62) / 0.38);
              tgt.offX = lerp(24, 0, r); tgt.torso = lerp(22, 2, r);
              tgt.armF = lerp(24, -6, r); tgt.elbowF = -16;
            }
          } else if (m === 'sword_cross_fang') {
            // Low crouching reverse-slash -> nimble evasive back-hop!
            if (t < 0.32) {
              const w = smoothstep(t / 0.32);
              tgt.bobY = 14 * w; tgt.torso = 18 * w;
              tgt.armF = 44 * w; tgt.elbowF = -50 * w;
              tgt.legF = -26 * w; tgt.kneeF = 44 * w; tgt.legB = 24 * w; tgt.kneeB = 36 * w;
            } else if (t < 0.62) {
              const s = smoothstep((t - 0.32) / 0.18);
              tgt.bobY = 10; tgt.offX = 28 * s; tgt.torso = 20;
              tgt.armF = lerp(44, -82, s); tgt.elbowF = lerp(-50, -4, s);
              tgt.armB = 36 * s;
            } else {
              const h = (t - 0.62) / 0.38;
              tgt.bobY = -Math.sin(h * Math.PI) * 20;
              tgt.torso = -8 * Math.sin(h * Math.PI);
              tgt.legF = -24; tgt.kneeF = 58; tgt.legB = 18; tgt.kneeB = 52;
              tgt.armF = -24; tgt.elbowF = -30;
            }
          } else if (m === 'shuriken_throw') {
            // Overhand pitch wind-up -> crisp wrist-whip throw!
            if (t < 0.38) {
              const w = smoothstep(t / 0.38);
              tgt.torso = -14 * w; tgt.offX = -8 * w;
              tgt.armB = -56 * w; tgt.elbowB = -58 * w; tgt.armF = 18 * w;
              tgt.legF = -18 * w; tgt.kneeF = 24 * w; tgt.legB = 20 * w; tgt.kneeB = 26 * w;
            } else if (t < 0.66) {
              const s = smoothstep((t - 0.38) / 0.16);
              tgt.torso = lerp(-14, 18, s); tgt.offX = lerp(-8, 18, s);
              tgt.armB = lerp(-56, 72, s); tgt.elbowB = lerp(-58, 10, s);
              tgt.armF = lerp(18, -28, s);
              showShuriken = t < 0.48;
            } else {
              const r = smoothstep((t - 0.66) / 0.34);
              tgt.torso = lerp(18, 0, r); tgt.offX = lerp(18, 0, r);
              tgt.armB = lerp(72, 0, r); tgt.elbowB = -12;
              showShuriken = false;
            }
          } else if (m === 'bow_shot') {
            // Smooth archery draw -> cheek anchor aim -> crisp string release!
            if (t < 0.52) {
              bowPull = smoothstep(t / 0.52);
              tgt.torso = -7 * bowPull; tgt.head = 4 * bowPull;
              tgt.armF = -22 * bowPull; tgt.elbowF = -34 * bowPull;
              tgt.armB = -6 * bowPull; tgt.elbowB = 0;
              tgt.legF = -14 * bowPull; tgt.kneeF = 18 * bowPull; tgt.legB = 14 * bowPull; tgt.kneeB = 18 * bowPull;
            } else if (t < 0.72) {
              bowPull = 1.0;
              tgt.torso = -7; tgt.head = 4;
              tgt.armF = -22; tgt.elbowF = -34; tgt.armB = -6;
              tgt.legF = -14; tgt.kneeF = 18; tgt.legB = 14; tgt.kneeB = 18;
            } else {
              const rel = smoothstep((t - 0.72) / 0.28);
              bowPull = 1 - rel;
              showBowArrow = false;
              tgt.torso = -7 * (1 - rel);
              tgt.armF = lerp(-28, 0, rel); tgt.elbowF = lerp(-42, -12, rel);
              tgt.armB = lerp(-10, 0, rel);
            }
          }
          tgt.tail = -tgt.torso * 0.9;
        } else if (!e.onGround) {
          // Agile leap-over-ally jump pose!
          tgt.torso = 12; tgt.legF = -32; tgt.kneeF = 62; tgt.legB = 22; tgt.kneeB = 54;
          tgt.armF = -26; tgt.elbowF = -36; tgt.armB = 24; tgt.elbowB = -28; tgt.tail = -24;
        } else if (e.state === 'cutscene_handover') {
          // Realistic respectful forward-leaning arm extension handing the Chaos Cave Key to Commander!
          const hp = clamp(e.handoverProg || 0, 0, 1);
          const s = Math.sin(e.animTime * 2.6);
          tgt.bobY = 3 * hp + s * 1.6;
          tgt.torso = lerp(3, 14, hp) + s * 0.8;
          tgt.head = lerp(-2, 7, hp);
          tgt.tail = Math.sin(e.animTime * 3.4) * 5;
          tgt.legF = -8; tgt.kneeF = 16;
          tgt.legB = 10; tgt.kneeB = 14;
          tgt.armF = lerp(-4, 18, hp) + s * 1.5; tgt.elbowF = -14;
          tgt.armB = lerp(6, -84, hp);           tgt.elbowB = lerp(-16, -6, hp);
          blendRate = 0.42;
        } else if (e.state === 'cutscene_taunt') {
          // Menacing Kanabo Bandit Leader laugh & iron club hoist!
          const s = Math.sin(e.animTime * 4.8);
          const laugh = Math.sin(e.animTime * 11.0);
          tgt.bobY = 4 + Math.abs(laugh) * 2.4;
          tgt.torso = -7 + s * 3.5;
          tgt.head = -10 - Math.abs(laugh) * 4.5;
          tgt.tail = -10 + s * 8;
          tgt.legF = -14; tgt.kneeF = 24;
          tgt.legB = 16;  tgt.kneeB = 18;
          tgt.armF = -68 + s * 10; tgt.elbowF = -28 + laugh * 4;
          tgt.armB = 22 - s * 8;   tgt.elbowB = -32;
          blendRate = 0.34;
        } else if (e.state === 'cutscene_ready') {
          // Combat-ready ambush formation: Forest Bowmen draw arrows taut, melee bandits crouch to strike!
          const s = Math.sin(e.animTime * 3.8);
          if (e.type === 'archer') {
            bowPull = 0.86 + Math.sin(e.animTime * 2.4) * 0.06;
            showBowArrow = true;
            tgt.torso = -8; tgt.head = 4;
            tgt.legF = -18; tgt.kneeF = 28; tgt.legB = 20; tgt.kneeB = 20;
            tgt.armF = -26; tgt.elbowF = -42; tgt.armB = -10; tgt.elbowB = -24;
          } else {
            tgt.bobY = 8 + s * 2.2;
            tgt.torso = 14 + s * 2.0;
            tgt.head = -8;
            tgt.tail = -16 + s * 6;
            tgt.legF = -22; tgt.kneeF = 38; tgt.legB = 24; tgt.kneeB = 26;
            tgt.armF = -24 + s * 5; tgt.elbowF = -34;
            tgt.armB = 18 - s * 4;  tgt.elbowB = -28;
          }
          blendRate = 0.32;
        } else if (e.isActuallyMoving) {
          const w = Math.sin(e.walkPhase);
          const c = Math.cos(e.walkPhase);
          tgt.bobY = -Math.abs(w) * 7.0;
          tgt.torso = (e.state === 'retreat' ? -5 : 9) + w * 2.5;
          tgt.head = -4 - w * 1.6;
          tgt.tail = -12 + Math.sin(e.walkPhase * 1.3) * 10;
          tgt.legF = -w * 30;
          tgt.kneeF = Math.max(0, c) * 44 + 8;
          tgt.legB = w * 30;
          tgt.kneeB = Math.max(0, -c) * 44 + 8;
          tgt.armF = w * 22;  tgt.elbowF = -26 - Math.max(0, -w) * 14;
          tgt.armB = -w * 20; tgt.elbowB = -22 - Math.max(0, w) * 14;
        } else {
          // Alert breathing combat stance (or wounded hunched breathing when below 35% HP!)
          const wounded = (e.hp / e.maxHp) < 0.35;
          const s = Math.sin(e.animTime * (wounded ? 4.4 : 2.8));
          tgt.bobY = (wounded ? 7.5 : 0) + s * (wounded ? 3.8 : 2.6);
          tgt.torso = (wounded ? 12 : 3) + s * (wounded ? 2.4 : 1.4);
          tgt.head = (wounded ? 8 : -2) - s * 1.6;
          tgt.tail = Math.sin(e.animTime * 3.8) * 6;
          tgt.legF = wounded ? -12 : -6; tgt.kneeF = wounded ? 24 : 12;
          tgt.legB = wounded ? 12 : 6;   tgt.kneeB = wounded ? 20 : 10;
          tgt.armF = (wounded ? 12 : -4) + s * 3.0; tgt.elbowF = wounded ? -10 : -18;
          tgt.armB = (wounded ? 10 : 4) - s * 2.5;  tgt.elbowB = -16;
        }

        // Animated Mouth Lip-Sync & Jaw Movement for Exposed-Mouth Enemies (Kanabo Brute & Forest Bowman)!
        let mouthOpenAmt = 0;
        if (e.state === 'tired') {
          // Heavy exhausted panting open/close
          mouthOpenAmt = 0.25 + 0.58 * (0.5 + 0.5 * Math.sin(e.animTime * 6.5));
        } else if (e.cutsceneTalk) {
          // Expressive talking jaw lip-sync during pre-fight cutscene dialogue!
          const syl = 0.52 + 0.48 * Math.sin(e.animTime * 22) * Math.cos(e.animTime * 7.5);
          mouthOpenAmt = clamp(syl, 0.08, 1.0);
          tgt.head -= mouthOpenAmt * 2.2;
        } else if (e.shoutTimer > 0) {
          const elapsed = Math.max(0, (e.shoutMaxTimer || 1) - e.shoutTimer);
          const u = clamp(elapsed / Math.max(0.01, e.shoutMaxTimer || 1), 0, 1);
          const env = (u < 0.08 ? u / 0.08 : 1) * (u > 0.78 ? clamp((1 - u) / 0.22, 0, 1) : 1);
          if (e.shoutStyle === 'death') {
            // Wide dramatic roaring scream ("ARGH!" / "NO!") with slight jaw tremor!
            mouthOpenAmt = (1.02 + Math.sin(elapsed * 34) * 0.16) * env;
          } else {
            // Crisp multi-syllable angry soldier talking / barking jaw movement!
            const syl = 0.56 + 0.44 * Math.sin(elapsed * 26) * Math.cos(elapsed * 8.5);
            mouthOpenAmt = clamp(syl, 0.12, 1.08) * env;
          }
          // Subtle expressive head-tilt emphasis while shouting!
          tgt.head -= mouthOpenAmt * 3.2;
        }

        // Smoothly interpolate all 13 joint channels (framerate-independent 60/100/120fps, skip settled corpses!)
        const corpseStatic = (e.state === 'dead' && !e.fallingIntoWater && e.deadTimer > 0.72 && e.deadTimer < 13.75);
        const ps = e.pose;
        if (!corpseStatic) {
          const fb = 1 - Math.pow(1 - blendRate, dt60);
          for (const k in ps) ps[k] = lerp(ps[k], tgt[k], fb);
        }

        // Toggle realistic 5-finger closed-fist key grip ("mita molola key eka allan") during cutscene handover!
        if (d.handFist && d.handKeyGrip) {
          const useGrip = e.state === 'cutscene_handover';
          const showKey = !!(useGrip && e.holdingKey);
          const handKey = useGrip ? (showKey ? 'grip-key' : 'grip-empty') : 'fist';
          if (e._handMode !== handKey) {
            e._handMode = handKey;
            d.handFist.style.display = useGrip ? 'none' : 'inline';
            d.handKeyGrip.style.display = useGrip ? 'inline' : 'none';
            if (d.grippedKey) d.grippedKey.style.display = showKey ? 'inline' : 'none';
          }
        }

        const flipX = e.facing < 0 ? -1 : 1;
        this._setTf(e, 'wrap', d.wrap, `translate(${Math.round(sx)}, ${Math.round(sy)}) scale(${flipX}, 1)`);
        if (d.root && e._op !== opacity.toFixed(2)) {
          e._op = opacity.toFixed(2);
          d.root.setAttribute('opacity', e._op);
        }
        if (corpseStatic) continue;

        this._setTf(e, 'root', d.root, `translate(${Math.round(ps.offX)}, ${Math.round(ps.bobY)})${Math.abs(rootRot) > 0.2 ? ` rotate(${Math.round(rootRot)}, 256, 440)` : ''}`);
        this._setTf(e, 'torso', d.torso, `rotate(${Math.round(ps.torso)}, ${p.torso[0]}, ${p.torso[1]})`);
        this._setTf(e, 'head', d.head, `rotate(${Math.round(ps.head)}, ${p.head[0]}, ${p.head[1]})`);
        this._setTf(e, 'tail', d.tail, `rotate(${Math.round(ps.tail)}, ${p.tail[0]}, ${p.tail[1]})`);
        this._setTf(e, 'legF', d.legF, `rotate(${Math.round(ps.legF)}, ${p.legF[0]}, ${p.legF[1]})`);
        this._setTf(e, 'kneeF', d.kneeF, `rotate(${Math.round(ps.kneeF)}, ${p.kneeF[0]}, ${p.kneeF[1]})`);
        this._setTf(e, 'legB', d.legB, `rotate(${Math.round(ps.legB)}, ${p.legB[0]}, ${p.legB[1]})`);
        this._setTf(e, 'kneeB', d.kneeB, `rotate(${Math.round(ps.kneeB)}, ${p.kneeB[0]}, ${p.kneeB[1]})`);
        this._setTf(e, 'armF', d.armF, `rotate(${Math.round(ps.armF)}, ${p.armF[0]}, ${p.armF[1]})`);
        this._setTf(e, 'elbowF', d.elbowF, `rotate(${Math.round(ps.elbowF)}, ${p.elbowF[0]}, ${p.elbowF[1]})`);
        this._setTf(e, 'armB', d.armB, `rotate(${Math.round(ps.armB)}, ${p.armB[0]}, ${p.armB[1]})`);
        this._setTf(e, 'elbowB', d.elbowB, `rotate(${Math.round(ps.elbowB)}, ${p.elbowB[0]}, ${p.elbowB[1]})`);

        if (e.type === 'archer' && d.bowTop && d.bowBot && d.bowArrow) {
          const pullInt = Math.round(-14 - bowPull * 46);
          if (e._bowPull !== pullInt) {
            e._bowPull = pullInt;
            const pullStr = String(pullInt);
            d.bowTop.setAttribute('x2', pullStr);
            d.bowBot.setAttribute('x1', pullStr);
            d.bowArrow.setAttribute('transform', `translate(${pullInt + 54}, 0)`);
          }
          if (e._showBowArrow !== showBowArrow) {
            e._showBowArrow = showBowArrow;
            d.bowArrow.style.display = showBowArrow ? 'inline' : 'none';
          }
        }
        if (e.type === 'shuriken' && d.heldShuriken && e._showShuriken !== showShuriken) {
          e._showShuriken = showShuriken;
          d.heldShuriken.style.display = showShuriken ? 'inline' : 'none';
        }
        if (d.mouthOpen && d.mouthClosed) {
          const isOpen = mouthOpenAmt > 0.18;
          if (e._mouthOpen !== isOpen) {
            e._mouthOpen = isOpen;
            d.mouthOpen.style.display = isOpen ? 'inline' : 'none';
            d.mouthClosed.style.display = isOpen ? 'none' : 'inline';
          }
          if (isOpen) {
            const anchorY = e.type === 'kanabo' ? 183 : 184;
            const syMouth = clamp(mouthOpenAmt, 0.22, 1.25).toFixed(2);
            this._setTf(e, 'mouthOpen', d.mouthOpen, `translate(278, ${anchorY}) scale(1, ${syMouth})`);
          }
        }
      }
    }

    // =========================================================================
    // 6. SHADOWS, SLASH FX, PROJECTILES, HP BARS & AMBUSH HUD
    // =========================================================================
    renderShadows(ctx, camX) {
      if (!this.ambushTriggered) return;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.state === 'dead' && (e.fallingIntoWater || e.deadTimer >= 15.0)) continue;
        const sx = (e.x + e.w * 0.5) - camX;
        const surfY = this._getGroundY(e.x + e.w * 0.5, e.y + e.h);
        const hFac = clamp(1 - (surfY - (e.y + e.h)) / 200, 0.4, 1);
        const isFallen = e.state === 'dead';
        const deadFade = isFallen ? clamp(1 - Math.max(0, e.deadTimer - 13.8) / 1.2, 0, 1) : 1;
        const rx = (isFallen ? (e.type === 'kanabo' ? 44 : 34) : (e.type === 'kanabo' ? 30 : 21)) * hFac;
        ctx.fillStyle = `rgba(14, 22, 12, ${(0.38 * hFac * deadFade).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(sx, surfY + 7, rx, 5.2 * hFac, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    renderWorldFX(fgCtx, camX, logicalW) {
      if (!this.ambushTriggered) return;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead') continue;
        const sx = (e.x + e.w * 0.5) - camX;
        if (sx < -80 || sx > logicalW + 80) continue;
        const barW = e.type === 'kanabo' ? 64 : 44;
        const barY = e.y - 18;
        const pct = clamp(e.hp / e.maxHp, 0, 1);

        fgCtx.fillStyle = 'rgba(12, 17, 24, 0.82)';
        fgCtx.beginPath(); fgCtx.roundRect(sx - barW * 0.5 - 1, barY - 1, barW + 2, 7, 3.5); fgCtx.fill();
        fgCtx.fillStyle = e.type === 'kanabo' ? '#f08238' : '#e64852';
        fgCtx.beginPath(); fgCtx.roundRect(sx - barW * 0.5, barY, barW * pct, 5, 2.5); fgCtx.fill();

        if (e.state === 'tired') {
          fgCtx.save();
          fgCtx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center';
          fgCtx.fillStyle = 'rgba(14, 22, 32, 0.84)';
          fgCtx.beginPath(); fgCtx.roundRect(sx - 34, barY - 20, 68, 16, 8); fgCtx.fill();
          fgCtx.fillStyle = '#8ce6ff';
          fgCtx.fillText(`TIRED ${e.tiredTimer.toFixed(1)}s`, sx, barY - 9);
          fgCtx.restore();
        }
      }

      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const t = sl.life / sl.maxLife;
        const alpha = (1 - t) * 0.85;
        const sx = sl.x - camX;
        const sy = sl.y;
        fgCtx.save();
        fgCtx.globalAlpha = alpha;
        if (sl.type === 'stab') {
          fgCtx.strokeStyle = sl.color;
          fgCtx.lineWidth = 4.2 * (1 - t * 0.5);
          fgCtx.beginPath();
          fgCtx.moveTo(sx - sl.dir * 38, sy);
          fgCtx.lineTo(sx + sl.dir * 26, sy - 2);
          fgCtx.stroke();
        } else if (sl.type === 'rising') {
          fgCtx.strokeStyle = sl.color;
          fgCtx.lineWidth = 4.5 * (1 - t * 0.4);
          fgCtx.beginPath();
          fgCtx.arc(sx - sl.dir * 16, sy + 14, 38, sl.dir > 0 ? 0.5 : Math.PI - 0.5, sl.dir > 0 ? -1.1 : Math.PI + 1.1, sl.dir > 0);
          fgCtx.stroke();
        } else if (sl.type === 'smash') {
          const r = 14 + t * 62;
          fgCtx.strokeStyle = '#f5cfa0';
          fgCtx.lineWidth = 5 * (1 - t);
          fgCtx.beginPath(); fgCtx.ellipse(sx, sy + 8, r, r * 0.28, 0, 0, Math.PI * 2); fgCtx.stroke();
          fgCtx.fillStyle = 'rgba(218, 190, 152, 0.35)';
          fgCtx.beginPath(); fgCtx.ellipse(sx, sy + 4, r * 0.8, 12 * (1 - t * 0.5), 0, 0, Math.PI * 2); fgCtx.fill();
        } else if (sl.type === 'heavy_sweep' || sl.type === 'sword_arc' || sl.type === 'cross_slash') {
          fgCtx.strokeStyle = sl.color;
          fgCtx.lineWidth = sl.type === 'heavy_sweep' ? 7 * (1 - t * 0.4) : 4.2 * (1 - t * 0.4);
          fgCtx.beginPath();
          fgCtx.arc(sx - sl.dir * 20, sy, sl.type === 'heavy_sweep' ? 52 : 42, sl.dir > 0 ? -0.9 : Math.PI - 0.9, sl.dir > 0 ? 0.9 : Math.PI + 0.9);
          fgCtx.stroke();
        }
        fgCtx.restore();
      }

      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        const sx = pr.x - camX;
        if (sx < -60 || sx > logicalW + 60) continue;
        fgCtx.save();
        fgCtx.translate(sx, pr.y);
        if (pr.kind === 'shuriken') {
          fgCtx.rotate(pr.rot);
          fgCtx.fillStyle = '#dce6ee';
          fgCtx.strokeStyle = '#1a1d24';
          fgCtx.lineWidth = 1.5;
          fgCtx.beginPath();
          fgCtx.moveTo(0, -10); fgCtx.lineTo(2.8, -2.8); fgCtx.lineTo(10, 0); fgCtx.lineTo(2.8, 2.8);
          fgCtx.lineTo(0, 10); fgCtx.lineTo(-2.8, 2.8); fgCtx.lineTo(-10, 0); fgCtx.lineTo(-2.8, -2.8);
          fgCtx.closePath();
          fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#252e38';
          fgCtx.beginPath(); fgCtx.arc(0, 0, 2.2, 0, Math.PI * 2); fgCtx.fill();
        } else {
          fgCtx.rotate(Math.atan2(pr.vy, pr.vx));
          fgCtx.strokeStyle = '#8f6c47';
          fgCtx.lineWidth = 2.6;
          fgCtx.beginPath(); fgCtx.moveTo(-18, 0); fgCtx.lineTo(14, 0); fgCtx.stroke();
          fgCtx.fillStyle = '#d4dee6';
          fgCtx.strokeStyle = '#1a1d24';
          fgCtx.lineWidth = 1.2;
          fgCtx.beginPath(); fgCtx.moveTo(12, -4); fgCtx.lineTo(21, 0); fgCtx.lineTo(12, 4); fgCtx.closePath(); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#f2ede4';
          fgCtx.beginPath(); fgCtx.moveTo(-19, -4); fgCtx.lineTo(-11, 0); fgCtx.lineTo(-19, 4); fgCtx.closePath(); fgCtx.fill();
          fgCtx.fillStyle = '#b83b32';
          fgCtx.fillRect(-17, -2, 4, 4);
        }
        fgCtx.restore();
      }

      for (let i = 0; i < this.sparks.length; i++) {
        const sp = this.sparks[i];
        const a = 1 - sp.life / sp.maxLife;
        fgCtx.fillStyle = sp.color;
        fgCtx.globalAlpha = a;
        fgCtx.beginPath(); fgCtx.arc(sp.x - camX, sp.y, 2.6, 0, Math.PI * 2); fgCtx.fill();
      }

      // Crimson Blood Spray & Directional Katana Arterial Streaks!
      for (let i = 0; i < this.bloodParticles.length; i++) {
        const bp = this.bloodParticles[i];
        const bx = bp.x - camX;
        if (bx < -40 || bx > logicalW + 40) continue;
        const a = clamp(1 - (bp.life / bp.maxLife) * 0.92, 0, 1);
        fgCtx.globalAlpha = a;
        if (bp.stuck) {
          fgCtx.fillStyle = '#5e060d';
          fgCtx.beginPath();
          fgCtx.ellipse(bx, bp.y, bp.r * 1.65, bp.r * 0.45, 0, 0, Math.PI * 2);
          fgCtx.fill();
        } else if (bp.streak) {
          const ang = Math.atan2(bp.vy, bp.vx);
          const len = clamp(Math.hypot(bp.vx, bp.vy) * 0.032, 4, 15);
          fgCtx.strokeStyle = bp.color;
          fgCtx.lineWidth = bp.r * 0.95;
          fgCtx.lineCap = 'round';
          fgCtx.beginPath();
          fgCtx.moveTo(bx, bp.y);
          fgCtx.lineTo(bx - Math.cos(ang) * len, bp.y - Math.sin(ang) * len);
          fgCtx.stroke();
        } else {
          fgCtx.fillStyle = bp.color;
          fgCtx.beginPath();
          fgCtx.arc(bx, bp.y, bp.r, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }

      // Mid-air knockback wind-streak trails behind flung enemies!
      if (this.knockTrails.length > 0) {
        fgCtx.lineCap = 'round';
        for (let i = 0; i < this.knockTrails.length; i++) {
          const kt = this.knockTrails[i];
          const kx = kt.x - camX;
          if (kx < -60 || kx > logicalW + 60) continue;
          const a = clamp(1 - kt.life / kt.maxLife, 0, 1);
          fgCtx.strokeStyle = `rgba(255, 248, 240, ${(a * 0.42).toFixed(2)})`;
          fgCtx.lineWidth = Math.max(1.0, 2.4 * a);
          fgCtx.beginPath();
          fgCtx.moveTo(kx, kt.y);
          fgCtx.lineTo(kx - kt.vx * 0.048, kt.y - kt.vy * 0.048);
          fgCtx.stroke();
        }
      }

      // Sculpted Alpine Lake Water-Crown Geyser Plumes (erupting & curling naturally with entry velocity!)
      for (let i = 0; i < this.waterPlumes.length; i++) {
        const pl = this.waterPlumes[i];
        const px = pl.x - camX;
        if (px < -110 || px > logicalW + 110) continue;
        const u = clamp(pl.life / pl.maxLife, 0, 1);
        // Fast rise (0..26%), frothy hang, then gravity collapse!
        const rise = u < 0.26 ? Math.sin((u / 0.26) * Math.PI * 0.5) : Math.cos(((u - 0.26) / 0.74) * Math.PI * 0.5);
        const h = Math.max(4, pl.maxH * rise);
        const w = pl.baseW * (0.72 + u * 0.78);
        const lean = pl.tilt * h * 0.65;
        const alpha = clamp((1 - u * 0.88) * 0.84, 0, 0.84);

        fgCtx.save();
        fgCtx.globalAlpha = alpha;
        // Outer aqua-cyan splash crown skirt
        fgCtx.fillStyle = 'rgba(136, 232, 250, 0.74)';
        fgCtx.beginPath();
        fgCtx.moveTo(px - w * 0.62, pl.y);
        fgCtx.quadraticCurveTo(px - w * 0.42 + lean * 0.5, pl.y - h * 0.72, px - w * 0.28 + lean * 0.9, pl.y - h * 0.86);
        fgCtx.quadraticCurveTo(px + lean * 0.85, pl.y - h * 0.55, px + lean, pl.y - h);
        fgCtx.quadraticCurveTo(px + w * 0.22 + lean * 0.9, pl.y - h * 0.62, px + w * 0.34 + lean * 1.05, pl.y - h * 0.82);
        fgCtx.quadraticCurveTo(px + w * 0.52 + lean * 0.5, pl.y - h * 0.54, px + w * 0.68, pl.y);
        fgCtx.closePath();
        fgCtx.fill();

        // Bright white foaming crest core
        fgCtx.fillStyle = 'rgba(255, 255, 255, 0.90)';
        fgCtx.beginPath();
        fgCtx.moveTo(px - w * 0.36, pl.y);
        fgCtx.quadraticCurveTo(px - w * 0.14 + lean * 0.65, pl.y - h * 0.76, px + lean * 0.95, pl.y - h * 0.92);
        fgCtx.quadraticCurveTo(px + w * 0.22 + lean * 0.65, pl.y - h * 0.68, px + w * 0.38, pl.y);
        fgCtx.closePath();
        fgCtx.fill();
        fgCtx.restore();
      }

      // Expanding Alpine Lake Splash Ripples & Crimson Impact Mist Rings!
      for (let i = 0; i < this.waterRipples.length; i++) {
        const rg = this.waterRipples[i];
        const rx = rg.x - camX;
        if (rx < -110 || rx > logicalW + 110) continue;
        const a = clamp(1 - rg.life / rg.maxLife, 0, 1);
        fgCtx.strokeStyle = `${rg.color}${(a * 0.84).toFixed(2)})`;
        fgCtx.lineWidth = Math.max(1.2, 3.4 * a);
        fgCtx.beginPath();
        fgCtx.ellipse(rx, rg.y, rg.r, rg.r * rg.ryScale, 0, 0, Math.PI * 2);
        fgCtx.stroke();
      }

      // Foaming Alpine Lake Water Splash Droplets (velocity-stretched teardrops!) & Rising Underwater Bubbles!
      for (let i = 0; i < this.waterSplashes.length; i++) {
        const ws = this.waterSplashes[i];
        const wx = ws.x - camX;
        if (wx < -40 || wx > logicalW + 40) continue;
        const a = clamp(1 - ws.life / ws.maxLife, 0, 1);
        fgCtx.globalAlpha = a;
        if (ws.bubble) {
          fgCtx.strokeStyle = ws.color;
          fgCtx.lineWidth = 1.25;
          fgCtx.beginPath();
          fgCtx.arc(wx, ws.y, ws.r, 0, Math.PI * 2);
          fgCtx.stroke();
          fgCtx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          fgCtx.beginPath();
          fgCtx.arc(wx - ws.r * 0.32, ws.y - ws.r * 0.32, Math.max(0.6, ws.r * 0.28), 0, Math.PI * 2);
          fgCtx.fill();
        } else if (ws.streak) {
          const ang = Math.atan2(ws.vy, ws.vx);
          const stretch = clamp(Math.hypot(ws.vx, ws.vy) / 210, 1.0, 2.6);
          fgCtx.save();
          fgCtx.translate(wx, ws.y);
          fgCtx.rotate(ang);
          fgCtx.fillStyle = ws.color;
          fgCtx.beginPath();
          fgCtx.ellipse(0, 0, ws.r * stretch, ws.r * 0.72, 0, 0, Math.PI * 2);
          fgCtx.fill();
          fgCtx.restore();
        } else {
          fgCtx.fillStyle = ws.color;
          fgCtx.beginPath();
          fgCtx.arc(wx, ws.y, ws.r, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }
      fgCtx.globalAlpha = 1;

      for (let i = 0; i < this.floatNums.length; i++) {
        const fn = this.floatNums[i];
        const a = clamp(1 - (fn.life / fn.maxLife) * 0.9, 0, 1);
        fgCtx.save();
        fgCtx.globalAlpha = a;
        fgCtx.font = fn.big ? '900 17px -apple-system, BlinkMacSystemFont, sans-serif' : '800 13px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.strokeStyle = 'rgba(10, 14, 20, 0.88)';
        fgCtx.lineWidth = 3.2;
        fgCtx.strokeText(fn.text, fn.x - camX, fn.y);
        fgCtx.fillStyle = fn.color;
        fgCtx.fillText(fn.text, fn.x - camX, fn.y);
        fgCtx.restore();
      }
    }

    renderScreenHUD(fgCtx, logicalW) {
      if (!this.ambushTriggered) return;
      const alive = this.getAliveCount();
      if (alive <= 0) return;
      const total = Math.max(1, this.enemies.length);
      const pct = alive / total;

      fgCtx.save();
      const panelW = 304;
      const panelH = 44;
      const px = (logicalW - panelW) * 0.5 + 24;
      const py = 126;
      const bx = px + 16;
      const barW = panelW - 32;
      const barY = py + 27;
      const barH = 8;

      const panelGrad = fgCtx.createLinearGradient(px, py, px, py + panelH);
      panelGrad.addColorStop(0, 'rgba(22, 26, 44, 0.54)');
      panelGrad.addColorStop(1, 'rgba(14, 18, 32, 0.44)');
      fgCtx.fillStyle = panelGrad;
      fgCtx.strokeStyle = 'rgba(255, 206, 178, 0.34)';
      fgCtx.lineWidth = 1.2;
      fgCtx.beginPath(); fgCtx.roundRect(px, py, panelW, panelH, 14); fgCtx.fill(); fgCtx.stroke();

      fgCtx.font = '700 11px "Cinzel", Georgia, serif';
      fgCtx.textAlign = 'left';
      fgCtx.textBaseline = 'alphabetic';
      fgCtx.fillStyle = '#fff1e6';
      fgCtx.fillText('BANDIT AMBUSH', bx, py + 19);

      fgCtx.font = '700 11px "Outfit", system-ui, sans-serif';
      fgCtx.textAlign = 'right';
      fgCtx.fillStyle = '#ffd5c2';
      fgCtx.fillText(`${alive} / ${total} REMAINING`, bx + barW, py + 19);

      // Sleek 3D pill progress bar
      fgCtx.fillStyle = 'rgba(6, 10, 20, 0.68)';
      fgCtx.beginPath(); fgCtx.roundRect(bx, barY, barW, barH, 99); fgCtx.fill();
      const barGrad = fgCtx.createLinearGradient(0, barY, 0, barY + barH);
      barGrad.addColorStop(0, '#ffae91');
      barGrad.addColorStop(0.5, '#e85a3c');
      barGrad.addColorStop(1, '#9e2616');
      fgCtx.fillStyle = barGrad;
      fgCtx.beginPath(); fgCtx.roundRect(bx + 1, barY + 1, Math.max(8, (barW - 2) * pct), barH - 2, 99); fgCtx.fill();
      fgCtx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      fgCtx.beginPath(); fgCtx.roundRect(bx + 4, barY + 1.8, Math.max(4, (barW - 8) * pct), 2.2, 99); fgCtx.fill();
      fgCtx.restore();
    }
  }

  window.SAKURA_ARCHER_RIG = RIG_TEMPLATES.archer;
  window.SakuraBanditSystem = SakuraBanditSystem;
})();
