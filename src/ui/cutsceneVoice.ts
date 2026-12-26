import { audioManager } from '@core/AudioManager';

export const KAEL_VOICE_DIR = 'kael voices';
export const MIRA_VOICE_DIR = 'Mira voices';
export const BANDIT_LEADER_VOICE_DIR = 'Bandit leader voices';
export const NINJAS_VOICE_DIR = 'ninjas voices';
export const NINJA_LEADER_VOICE_DIR = 'ninja leader voices';
export const COMMANDER_VOICE_DIR = 'Commander voices';
export const STRANGER_VOICE_DIR = 'stranger voices';

export const KAEL_VOICES = {
  banditBridgeMira: 'kael_01_bandit_bridge_mira.mp3',
  banditBridgeReady: 'kael_02_bandit_bridge_ready.mp3',
  miraVow: 'kael_03_mira_vow.mp3',
  crimsonConfront: 'kael_04_crimson_confront.mp3',
  crimsonReady: 'kael_05_crimson_ready.mp3',
  bossDemandKey: 'kael_06_boss_demand_key.mp3',
  bossDrawBlades: 'kael_07_boss_draw_blades.mp3',
  bossCharge: 'kael_08_boss_charge.mp3',
  lieutenantStandAside: 'kael_09_lieutenant_stand_aside.mp3',
  lieutenantDrawBlades: 'kael_10_lieutenant_draw_blades.mp3',
  finaleKeyBurning: 'kael_11_finale_key_burning.mp3',
  finaleSomethingWokeUp: 'kael_12_finale_something_woke_up.mp3',
  escapeBreakAway: 'kael_escape_01_break_away.mp3',
  escapeJumpedRiver: 'kael_escape_02_jumped_river.mp3',
  escapeKeyOurs: 'kael_escape_03_key_ours.mp3',
} as const;

export const MIRA_VOICES = {
  thankYou: 'mira_01_thank_you.mp3',
  flashbackTied: 'mira_02_flashback_tied.mp3',
  flashbackPagoda: 'mira_03_flashback_pagoda.mp3',
  finaleHomeSafe: 'mira_04_finale_home_safe.mp3',
  finaleSkyBeam: 'mira_05_finale_sky_beam.mp3',
} as const;

export const BANDIT_LEADER_VOICES = {
  haltBridge: 'bandit_01_halt_bridge.mp3',
  tooLateLaugh: 'bandit_02_too_late_laugh.mp3',
  archersBlades: 'bandit_03_archers_blades.mp3',
  handoverKey: 'bandit_04_handover_key.mp3',
} as const;

export const NINJA_VOICES = {
  akakageStopBridge: 'akakage_01_stop_bridge.mp3',
} as const;

export const NINJA_LEADER_VOICES = {
  brokeBandits: 'lieutenant_01_broke_bandits.mp3',
  testHisSteel: 'lieutenant_02_test_his_steel.mp3',
  cutDownFive: 'lieutenant_03_cut_down_five.mp3',
  yellowShinobi: 'lieutenant_04_yellow_shinobi.mp3',
} as const;

export const COMMANDER_VOICES = {
  keyIsMine: 'kurogane_01_key_is_mine.mp3',
  impressiveRonin: 'kurogane_02_impressive_ronin.mp3',
  strongestBlade: 'kurogane_03_strongest_blade.mp3',
  finalDuel: 'kurogane_04_final_duel.mp3',
  escapeImpossible: 'kurogane_escape_01_impossible.mp3',
  escapeMeetAgain: 'kurogane_escape_02_meet_again.mp3',
  finaleForgiveMaster: 'kurogane_finale_01_forgive_master.mp3',
} as const;

export const STRANGER_VOICES = {
  sealBroken: 'shadow_master_01_seal_broken.mp3',
} as const;

/**
 * Clean, URL-safe character voice cue player for in-engine anime cutscenes.
 * - Uses encodeURI (matching Vite's decodeURI public static middleware) + clean ASCII filenames.
 * - Automatically stops any currently speaking voice when a new line starts or cutscene skips/ends.
 */
export class CutsceneVoicePlayer {
  private activeAudio: HTMLAudioElement | null = null;
  private pendingTimer: number | null = null;
  private disposed = false;
  private failed = false;

  public play(folder: string, filename: string, delaySec = 0.12, volume = 0.96): void {
    if (this.disposed || audioManager.isMuted()) {
      this.failed = true;
      return;
    }
    this.stopCurrent();
    this.failed = false;

    const url = encodeURI(`./audios/${folder}/${filename}`);
    const launch = (): void => {
      if (this.disposed || audioManager.isMuted()) {
        this.failed = true;
        return;
      }
      try {
        const audio = new Audio(url);
        audio.preload = 'auto';
        audio.volume = Math.max(0, Math.min(1, volume));
        audio.addEventListener('error', () => {
          if (this.activeAudio === audio) this.failed = true;
        });
        this.activeAudio = audio;
        void audio.play().catch(() => {
          if (this.activeAudio === audio) this.failed = true;
        });
      } catch {
        this.failed = true;
      }
    };

    if (delaySec > 0.005) {
      this.pendingTimer = window.setTimeout(() => {
        this.pendingTimer = null;
        launch();
      }, Math.round(delaySec * 1000));
    } else {
      launch();
    }
  }

  /**
   * Real-time lip-sync state locked to the live HTMLAudioElement playback:
   * - `true`:  voice MP3 is actively producing sound RIGHT NOW
   * - `false`: waiting for pre-delay OR voice MP3 has finished cleanly
   * - `null`:  muted or file missing -> caller may use fallback timing window
   */
  public isActivelySpeaking(): boolean | null {
    if (this.disposed || audioManager.isMuted() || this.failed) return null;
    if (this.pendingTimer !== null) return false;
    const a = this.activeAudio;
    if (!a) return null;
    if (a.error) return null;
    if (a.ended) return false;
    if (a.paused) return false;
    if (a.currentTime <= 0.005) return false;
    if (Number.isFinite(a.duration) && a.duration > 0.25 && a.currentTime >= a.duration - 0.12) {
      return false;
    }
    return true;
  }

  public stopCurrent(): void {
    if (this.pendingTimer !== null) {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeAudio = null;
    }
    this.failed = false;
  }

  public dispose(): void {
    this.disposed = true;
    this.stopCurrent();
  }
}
