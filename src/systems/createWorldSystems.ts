import { BASE_GROUND_Y } from '@config/worldConfig';
import { MoonlitRiverVoyage } from '@world/MoonlitRiverVoyage';
import { MoonlitWinchCliff } from '@world/MoonlitWinchCliff';
import type {
  KaelAerialComboInstance,
  KaelCombatSystemInstance,
  SakuraBanditSystemInstance,
  SakuraBossFightInstance,
  SakuraCrimsonShinobiInstance,
  SakuraElaraRescueInstance,
  SakuraForestAtmosphereInstance,
  SakuraGroundFoundationInstance,
  SakuraObstacleSystemInstance,
  SakuraPagodaCitadelInstance,
  SakuraPigeonGuideCallbacks,
  SakuraPigeonGuideInstance,
  SakuraRiverSystemInstance,
  SakuraShadowLieutenantInstance,
  SakuraTimberBastionInstance,
  SakuraVineSystemInstance,
} from '@/types/globals';

export interface WorldSystems {
  ground: SakuraGroundFoundationInstance;
  rivers: SakuraRiverSystemInstance;
  obstacles: SakuraObstacleSystemInstance;
  bastion: SakuraTimberBastionInstance;
  pagoda: SakuraPagodaCitadelInstance;
  moonlitCliff: MoonlitWinchCliff;
  riverVoyage: MoonlitRiverVoyage;
  vines: SakuraVineSystemInstance;
  combat: KaelCombatSystemInstance;
  aerialCombo: KaelAerialComboInstance;
  bandits: SakuraBanditSystemInstance;
  crimsonShinobi: SakuraCrimsonShinobiInstance;
  shadowLieutenant: SakuraShadowLieutenantInstance;
  bossFight: SakuraBossFightInstance;
  elaraRescue: SakuraElaraRescueInstance;
  forest: SakuraForestAtmosphereInstance;
  pigeonGuide: SakuraPigeonGuideInstance;
}

export function createWorldSystems(pigeonCallbacks: SakuraPigeonGuideCallbacks): WorldSystems {
  const ground = new window.SakuraGroundFoundation(BASE_GROUND_Y);
  const rivers = new window.SakuraRiverSystem();
  ground.attachRiverSystem(rivers);

  const obstacles = new window.SakuraObstacleSystem(ground, rivers);
  ground.attachObstacleSystem(obstacles);

  const bastion = new window.SakuraTimberBastion();
  ground.attachBastionSystem(bastion);

  const pagoda = new window.SakuraPagodaCitadel(bastion);
  bastion.pagodaRef = pagoda;

  const moonlitCliff = new MoonlitWinchCliff();
  bastion.moonlitCliffRef = moonlitCliff;

  const riverVoyage = new MoonlitRiverVoyage();

  const vines = new window.SakuraVineSystem();
  const combat = new window.KaelCombatSystem();
  const aerialCombo = new window.KaelAerialCombo();

  const bandits = new window.SakuraBanditSystem(ground, bastion);
  const crimsonShinobi = new window.SakuraCrimsonShinobi(ground, bastion);
  bandits.shinobiRef = crimsonShinobi;

  const shadowLieutenant = new window.SakuraShadowLieutenant(ground, bastion, crimsonShinobi);
  bandits.miniBossRef = shadowLieutenant;

  const bossFight = new window.SakuraBossFight(pagoda, bandits);
  bandits.bossRef = bossFight;

  const elaraRescue = new window.SakuraElaraRescue(bastion, bandits);
  combat.attachBanditSystem(bandits);
  aerialCombo.attachBanditSystem(bandits);

  const forest = new window.SakuraForestAtmosphere(ground, rivers, 16000);
  bastion.attachForest(forest);
  moonlitCliff.attachForest(forest);
  riverVoyage.attachForest(forest);

  const pigeonGuide = new window.SakuraPigeonGuide(
    ground,
    bastion,
    bandits,
    elaraRescue,
    pigeonCallbacks,
  );
  pigeonGuide.moonlitCliff = moonlitCliff;
  (pigeonGuide as unknown as { riverVoyage?: MoonlitRiverVoyage }).riverVoyage = riverVoyage;

  return {
    ground,
    rivers,
    obstacles,
    bastion,
    pagoda,
    moonlitCliff,
    riverVoyage,
    vines,
    combat,
    aerialCombo,
    bandits,
    crimsonShinobi,
    shadowLieutenant,
    bossFight,
    elaraRescue,
    forest,
    pigeonGuide,
  };
}
