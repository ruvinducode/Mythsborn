/**
 * Deterministic ordered loader for domain game modules.
 * Preserves the exact initialization sequence required by prototype extensions
 * (e.g. Bastion modules extending SakuraTimberBastion) and prefab registries.
 *
 * As individual modules are migrated from `.js` to strict `.ts`, they can be
 * imported directly in `createWorldSystems.ts` and removed from here one by one.
 */

// 1. Procedural Prefabs (Trees, Flowers, Foliage)
import '../prefabs/trees.js';
import '../prefabs/ultra_sakura_trees.js';
import '../prefabs/sakura_flowers.js';
import '../prefabs/ground-foliage.js';

// 2. Core Lower-World Terrain, Rivers, Obstacles & Vines
import '../world/SakuraGroundFoundation.js';
import '../world/SakuraRiverSystem.js';
import '../world/SakuraObstacleSystem.js';
import '../world/SakuraVineSystem.js';

// 3. Sky Timber Bastion & Highland Modules (order matters: sprites -> core -> extensions)
import '../world/bastion/SakuraBastionSprites.js';
import '../world/bastion/SakuraTimberBastion.js';
import '../world/bastion/SakuraBastionCrimsonPond.js';
import '../world/bastion/SakuraBastionHighlandTerrain.js';
import '../world/bastion/SakuraBastionStructures.js';
import '../world/bastion/SakuraBastionAttalaya.js';

// 4. Pagoda Citadel & Final Boss
import '../world/pagoda/SakuraPagodaCitadel.js';
import '../enemies/SakuraBossFight.js';

// 5. Enemies & Articulated Rigs
import '../enemies/SakuraBanditSystem.js';
import '../enemies/rigs/SakuraShinobiRig.js';
import '../enemies/SakuraCrimsonShinobi.js';
import '../enemies/rigs/SakuraShadowLieutenantRig.js';
import '../enemies/SakuraShadowLieutenant.js';

// 6. Story & Guides
import '../story/SakuraElaraRescue.js';
import '../story/SakuraPigeonGuide.js';

// 7. Audio & Player Combat Systems
import '../audio/SakuraSoundSystem.js';
import '../player/KaelCombatSystem.js';
import '../player/KaelAerialCombo.js';

// 8. Forest Atmosphere & Evening Sky Cloud Prefabs
import '../world/SakuraForestAtmosphere.js';
import '../prefabs/skies-clouds.js';
