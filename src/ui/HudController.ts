import { IS_DEV_MODE, IS_PLAYER_MODE } from '@config/runtimeMode';
import { AREAS, WORLD_WIDTH } from '@config/worldConfig';
import { audioManager } from '@core/AudioManager';
import type { PlayerController } from '@player/PlayerController';
import type { WorldSystems } from '@systems/createWorldSystems';
import type { WeaponMode } from '@/types/game';
import { PlayerHud } from '@ui/PlayerHud';
import { clamp } from '@utils/math';

export interface HudCallbacks {
  onTeleportArea: (areaIndex: number) => void;
  onToggleGpuWater: () => boolean;
  isGpuWaterEnabled: () => boolean;
  onResetFightGuides?: () => void;
  onOpenWeaponWheel?: () => void;
}

export class HudController {
  private readonly elArea = document.getElementById('area-label');
  private readonly elPos = document.getElementById('pos-readout');
  private readonly elState = document.getElementById('action-state');
  private readonly elFps = document.getElementById('fps-readout');
  private readonly elHpFill = document.getElementById('hp-fill');
  private readonly elHpText = document.getElementById('hp-text');
  private readonly elEnFill = document.getElementById('en-fill');
  private readonly elEnText = document.getElementById('en-text');
  private readonly elComboBadge = document.getElementById('combo-badge');
  private readonly elComboCount = document.getElementById('combo-count');
  private readonly elComboLabel = document.getElementById('combo-label');
  private readonly elWeaponHud = document.getElementById('weapon-hud');
  private readonly weaponSlotBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.weapon-slot[data-weapon]'),
  );
  private readonly elSwordL = document.getElementById('kael-sword-left');
  private readonly elSwordR = document.getElementById('kael-sword-right');
  private readonly elHazard = document.getElementById('hazard-toast');
  private readonly elBanner = document.getElementById('area-banner');
  private readonly elBannerTitle = document.getElementById('area-banner-title');
  private readonly elBannerSub = document.getElementById('area-banner-sub');
  private readonly elSoundBtn = document.getElementById('sound-toggle-btn');
  private readonly elGpuWaterBtn = document.getElementById('gpu-water-toggle-btn');
  private readonly journeyNodes = Array.from(
    document.querySelectorAll<HTMLElement>('.journey-node[data-area]'),
  );

  private weaponHudTimer: ReturnType<typeof setTimeout> | null = null;
  private bannerTimer: ReturnType<typeof setTimeout> | null = null;
  private hazardToastShown = false;
  private currentAreaIdx = -1;
  private lastPosStr = '';
  private lastStateStr = '';

  private lastHpRendered = -1;
  private lastEnRendered = -1;
  private lastEnBarRendered = -1;
  private prevPlayerHp: number;
  private hpRegenDelay = 0;
  private hpRegenAccum = 0;
  private lastRegenUi = false;
  private prevPlayerEn: number;
  private enRegenDelay = 0;
  private enDepleted = false;
  private lastEnRechargingUi = false;

  private fpsFrames = 0;
  private fpsWorkMsSum = 0;
  private fpsLastSample = performance.now();

  private readonly player: PlayerController;
  private readonly systems: WorldSystems;
  private readonly callbacks: HudCallbacks;
  private playerHud: PlayerHud | null = null;

  constructor(player: PlayerController, systems: WorldSystems, callbacks: HudCallbacks) {
    this.player = player;
    this.systems = systems;
    this.callbacks = callbacks;
    this.prevPlayerHp = player.hp;
    this.prevPlayerEn = player.energy;
  }

  public mount(): void {
    if (IS_PLAYER_MODE) {
      this.playerHud = new PlayerHud({
        onToggleWeapon: () => {
          if (this.callbacks.onOpenWeaponWheel) {
            this.callbacks.onOpenWeaponWheel();
          } else {
            this.equipWeapon(this.player.weapon === 'dual-swords' ? 'unarmed' : 'dual-swords', true);
          }
        },
        onToggleSound: () => this.toggleSound(),
        onToggleGpuWater: () => this.toggleGpuWater(),
        onResetFightGuides: () => this.callbacks.onResetFightGuides?.(),
      });
      this.playerHud.mount();
      this.playerHud.syncWeapon(this.player.weapon);
    }

    this.syncSoundButton();
    this.syncGpuWaterButton();
    this.syncHealthHud();

    if (this.elSoundBtn) {
      this.elSoundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.elSoundBtn?.blur();
        this.toggleSound();
      });
    }

    if (this.elGpuWaterBtn) {
      this.elGpuWaterBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.elGpuWaterBtn?.blur();
        this.toggleGpuWater();
      });
    }

    for (const btn of this.weaponSlotBtns) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        btn.blur();
        const mode: WeaponMode = btn.dataset.weapon === 'dual-swords' ? 'dual-swords' : 'unarmed';
        this.equipWeapon(mode, true);
      });
    }

    // Fast-travel Journey Teleport Bar is strictly Developer Mode only!
    if (IS_DEV_MODE) {
      for (const node of this.journeyNodes) {
        node.title = 'Click to travel directly to this Area';
        node.addEventListener('click', (e) => {
          e.stopPropagation();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          const { combat, aerialCombo } = this.systems;
          if (combat.isAttacking() || aerialCombo.isActive() || combat.isDodging()) return;
          const idx = Number(node.dataset.area);
          this.callbacks.onTeleportArea(idx);
        });
      }
    }
  }

  public toggleControlsGuide(): void {
    this.playerHud?.toggleControlsModal();
  }

  public toggleSound(): void {
    audioManager.toggleMute();
    this.syncSoundButton();
  }

  public toggleGpuWater(): void {
    this.callbacks.onToggleGpuWater();
    this.syncGpuWaterButton();
    audioManager.playUiClick(true);
  }

  public syncGpuWaterButton(): void {
    const on = this.callbacks.isGpuWaterEnabled();
    this.playerHud?.syncGpuWater(on);
    if (!this.elGpuWaterBtn) return;
    this.elGpuWaterBtn.textContent = on ? '✨ GPU Water (V)' : '💧 2D Water (V)';
    this.elGpuWaterBtn.style.opacity = on ? '1' : '0.68';
    this.elGpuWaterBtn.style.borderColor = on
      ? 'rgba(114,228,245,0.48)'
      : 'rgba(255,255,255,0.22)';
    this.elGpuWaterBtn.style.background = on
      ? 'rgba(72,229,245,0.16)'
      : 'rgba(255,255,255,0.06)';
  }

  public syncSoundButton(): void {
    const muted = audioManager.isMuted();
    this.playerHud?.syncSound(muted);
    if (!this.elSoundBtn || !audioManager.instance) return;
    this.elSoundBtn.textContent = muted ? '🔇 Muted (M)' : '🔊 SFX (M)';
    this.elSoundBtn.style.opacity = muted ? '0.62' : '1';
  }

  public equipWeapon(mode: WeaponMode, showDrawer: boolean): void {
    const nextMode: WeaponMode = mode === 'dual-swords' ? 'dual-swords' : 'unarmed';
    const changed = this.player.weapon !== nextMode;
    this.player.weapon = nextMode;
    const hasSwords = this.player.weapon === 'dual-swords';

    if (this.elSwordL) this.elSwordL.style.display = hasSwords ? 'inline' : 'none';
    if (this.elSwordR) this.elSwordR.style.display = hasSwords ? 'inline' : 'none';

    for (const btn of this.weaponSlotBtns) {
      btn.classList.toggle('active', btn.dataset.weapon === this.player.weapon);
    }
    this.playerHud?.syncWeapon(this.player.weapon);

    if (changed && showDrawer) {
      audioManager.playWeaponSwitch(hasSwords);
    }

    if (showDrawer && this.elWeaponHud) {
      this.elWeaponHud.classList.add('open');
      if (this.weaponHudTimer) clearTimeout(this.weaponHudTimer);
      this.weaponHudTimer = setTimeout(() => this.elWeaponHud?.classList.remove('open'), 2800);
    }
  }

  public sampleFps(ts: number, workMs = 0): void {
    this.fpsFrames++;
    this.fpsWorkMsSum += workMs;
    if (ts - this.fpsLastSample >= 450) {
      const fps = Math.round((this.fpsFrames * 1000) / Math.max(1, ts - this.fpsLastSample));
      const avgWork = this.fpsWorkMsSum / Math.max(1, this.fpsFrames);
      this.fpsFrames = 0;
      this.fpsWorkMsSum = 0;
      this.fpsLastSample = ts;
      if (this.elFps) {
        const isPowerCap = fps >= 27 && fps <= 33 && avgWork > 0 && avgWork < 8.0;
        this.elFps.textContent = isPowerCap
          ? `${fps} FPS · ${avgWork.toFixed(1)}ms (BATTERY CAP)`
          : `${fps} FPS`;
        this.elFps.title = isPowerCap
          ? 'Game renders in < 8ms, but Chrome Energy Saver / macOS Low Power Mode is capping requestAnimationFrame to 30Hz.'
          : `Avg frame render: ${avgWork.toFixed(1)}ms`;
        this.elFps.style.color = fps >= 55 ? '#7ff0a8' : isPowerCap || fps >= 38 ? '#ffd25a' : '#ff7b86';
      }
    }
  }

  public updateEnergyRegen(dt: number): void {
    const { aerialCombo } = this.systems;
    if (this.player.energy < this.prevPlayerEn) {
      if (this.player.energy <= 0.5) {
        this.enDepleted = true;
        this.enRegenDelay = 3.5;
      } else if (this.player.energy < aerialCombo.energyCost) {
        this.enRegenDelay = 2.0;
      }
    } else if (this.player.energy > this.prevPlayerEn + 20) {
      this.enDepleted = false;
      this.enRegenDelay = 0;
    }

    if (this.player.energy >= aerialCombo.energyCost && this.enDepleted) {
      this.enDepleted = false;
    }
    this.prevPlayerEn = this.player.energy;

    let isRecharging = false;
    if (!aerialCombo.isActive() && this.player.energy < this.player.maxEnergy) {
      if (this.enRegenDelay > 0) {
        this.enRegenDelay = Math.max(0, this.enRegenDelay - dt);
      } else {
        isRecharging = true;
        const rechargeRate =
          this.enDepleted || this.player.energy < this.player.maxEnergy * 0.5 ? 0.35 : 0.55;
        this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + rechargeRate * dt);
        this.prevPlayerEn = this.player.energy;
      }
    }

    if (isRecharging !== this.lastEnRechargingUi) {
      this.lastEnRechargingUi = isRecharging;
      this.elEnFill?.classList.toggle('recharging', isRecharging);
    }
  }

  public updateHealthRegen(dt: number, inBattle: boolean): void {
    const { combat } = this.systems;
    if (this.player.hp < this.prevPlayerHp) {
      this.hpRegenDelay = 0.9;
      this.hpRegenAccum = 0;
      if (!this.player.isDead && typeof combat.triggerHurtRecoil === 'function') {
        combat.triggerHurtRecoil(this.player, -(this.player.facing || 1));
      }
    }
    this.prevPlayerHp = this.player.hp;

    let isRegen = false;
    if (!inBattle && this.player.hp > 0 && this.player.hp < this.player.maxHp) {
      if (this.hpRegenDelay > 0) {
        this.hpRegenDelay = Math.max(0, this.hpRegenDelay - dt);
      } else {
        isRegen = true;
        this.hpRegenAccum += 36.0 * dt;
        if (this.hpRegenAccum >= 1) {
          const inc = Math.floor(this.hpRegenAccum);
          this.hpRegenAccum -= inc;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + inc);
          this.prevPlayerHp = this.player.hp;
        }
      }
    } else {
      this.hpRegenAccum = 0;
    }

    if (isRegen !== this.lastRegenUi) {
      this.lastRegenUi = isRegen;
      this.elHpFill?.classList.toggle('regenerating', isRegen);
    }
  }

  public syncHealthHud(): void {
    const { aerialCombo } = this.systems;
    this.playerHud?.syncHealthAndEnergy(
      this.player.hp,
      this.player.maxHp,
      this.player.energy,
      this.player.maxEnergy,
      aerialCombo.energyCost,
      this.lastRegenUi,
    );

    if (this.player.hp !== this.lastHpRendered) {
      this.lastHpRendered = this.player.hp;
      const ratio = clamp(this.player.hp / this.player.maxHp, 0, 1);
      const pct = ratio * 100;
      if (this.elHpFill) {
        this.elHpFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
        if (pct > 60) {
          this.elHpFill.style.background = 'linear-gradient(90deg, #3fd67e 0%, #7bf08f 100%)';
        } else if (pct > 30) {
          this.elHpFill.style.background = 'linear-gradient(90deg, #f0a532 0%, #ffd25a 100%)';
        } else {
          this.elHpFill.style.background = 'linear-gradient(90deg, #d93644 0%, #ff636e 100%)';
        }
      }
      if (this.elHpText) {
        this.elHpText.textContent = `${this.player.hp} / ${this.player.maxHp}`;
      }
    }

    if (
      Math.abs(this.player.energy - this.lastEnBarRendered) >= 0.25 ||
      (this.player.energy >= this.player.maxEnergy &&
        this.lastEnBarRendered !== this.player.maxEnergy)
    ) {
      this.lastEnBarRendered = this.player.energy;
      const eRatio = clamp(this.player.energy / this.player.maxEnergy, 0, 1);
      if (this.elEnFill) {
        this.elEnFill.style.transform = `scaleX(${eRatio.toFixed(3)})`;
      }
    }

    const enInt = Math.floor(this.player.energy);
    if (enInt !== this.lastEnRendered) {
      this.lastEnRendered = enInt;
      if (this.elEnText) {
        this.elEnText.textContent = `${enInt} / ${this.player.maxEnergy}`;
      }
      if (this.elEnFill) {
        this.elEnFill.style.background =
          enInt >= aerialCombo.energyCost
            ? 'linear-gradient(90deg, #27b4f5 0%, #7ff2ff 100%)'
            : 'linear-gradient(90deg, #4b6d88 0%, #7ab4ce 100%)';
      }
    }
  }

  public syncStatusAndToasts(): void {
    const {
      vines,
      pagoda,
      moonlitCliff,
      bastion,
      aerialCombo,
      combat,
      bossFight,
      rivers,
      bandits,
      crimsonShinobi,
      shadowLieutenant,
    } = this.systems;

    const playerMidX = this.player.x + this.player.w * 0.5;
    this.updateAreaHud(playerMidX);

    const posStr = `${Math.round(playerMidX / 10)}m / ${WORLD_WIDTH / 10}m`;
    if (posStr !== this.lastPosStr && this.elPos) {
      this.lastPosStr = posStr;
      this.elPos.textContent = posStr;
    }

    const stStr =
      vines.isSwinging() || pagoda.isSwingingLantern()
        ? 'SWING'
        : bastion.isClimbingRope()
          ? 'CLIMB'
          : aerialCombo.getLabel(this.player) ||
            combat.getLabel(this.player) ||
            this.player.getStateLabel();
    if (stStr !== this.lastStateStr && this.elState) {
      this.lastStateStr = stStr;
      this.elState.textContent = stStr;
    }

    if (combat.comboDirty) {
      combat.comboDirty = false;
      if (this.elComboCount) this.elComboCount.textContent = String(combat.comboHits);
      if (this.elComboLabel) {
        this.elComboLabel.textContent = combat.comboHits === 1 ? 'HIT!' : 'HITS!';
      }
      this.elComboBadge?.classList.toggle('visible', combat.comboHits > 0);
    }

    const hzText =
      bossFight.toastTimer > 0
        ? bossFight.toastText
        : moonlitCliff.toastTimer > 0
          ? moonlitCliff.toastText
          : rivers.hazardMessageTimer > 0
          ? rivers.hazardMessage
          : pagoda.toastTimer > 0
            ? pagoda.toastText
            : bastion.trapMessageTimer > 0
              ? bastion.trapMessage
              : bandits.ambushToastTimer > 0
                ? bandits.ambushToast
                : crimsonShinobi.ambushToastTimer > 0
                  ? crimsonShinobi.ambushToast
                  : shadowLieutenant.toastTimer > 0
                    ? shadowLieutenant.toastText
                    : aerialCombo.noEnergyTimer > 0
                      ? `Energy recharging slowly! Need ${aerialCombo.energyCost} EN — Land hits or wait to recharge.`
                      : '';

    const showHz = hzText.length > 0;
    if (
      this.elHazard &&
      (showHz !== this.hazardToastShown || (showHz && this.elHazard.textContent !== hzText))
    ) {
      this.hazardToastShown = showHz;
      if (showHz) this.elHazard.textContent = hzText;
      this.elHazard.classList.toggle('show', showHz);
    }
  }

  private updateAreaHud(playerX: number): void {
    let idx = 0;
    for (let i = 0; i < AREAS.length; i++) {
      if (playerX >= AREAS[i].x1 && playerX < AREAS[i].x2) {
        idx = i;
        break;
      }
      if (i === AREAS.length - 1 && playerX >= AREAS[i].x1) {
        idx = i;
      }
    }

    if (idx !== this.currentAreaIdx) {
      const isInitial = this.currentAreaIdx === -1;
      this.currentAreaIdx = idx;
      const area = AREAS[idx];
      this.playerHud?.syncArea(area.num, area.name);
      if (this.elArea) {
        this.elArea.textContent = `AREA ${area.num} • ${area.name.toUpperCase()}`;
      }
      this.journeyNodes.forEach((n, i) => n.classList.toggle('active', i === idx));
      if (this.elBannerTitle) this.elBannerTitle.textContent = `AREA ${area.num} • ${area.name}`;
      if (this.elBannerSub) this.elBannerSub.textContent = area.sub;
      this.elBanner?.classList.add('show');
      if (this.bannerTimer) clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => this.elBanner?.classList.remove('show'), 2400);
      if (!isInitial) audioManager.playAreaDiscovery();
    }
  }
}
