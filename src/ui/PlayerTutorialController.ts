import { audioManager } from '@core/AudioManager';
import type { PlayerController } from '@player/PlayerController';
import type { WorldSystems } from '@systems/createWorldSystems';

type FightGuideId = 'bandits' | 'shinobi' | 'commander' | 'kurogane';

interface FightGuideMove {
  keysHtml: string;
  textHtml: string;
}

interface FightGuideSlide {
  iconClass: string;
  badge: string;
  title: string;
  desc: string;
  isTrick?: boolean;
  moves: readonly FightGuideMove[];
}

const FIGHT_GUIDES: Record<FightGuideId, readonly FightGuideSlide[]> = {
  bandits: [
    {
      iconClass: 'bi-crosshair',
      badge: 'Combat Guide · Bandit Ambush',
      title: 'How to Fight the Bandits',
      desc: 'Kael has drawn his Twin Short Swords for the ambush! Chain fast blade combos and open your Radial Weapon Wheel anytime with Q.',
      moves: [
        {
          keysHtml: '<span class="p-tut-key">F</span><span class="p-tut-key">LMB</span>',
          textHtml: '<b>Sword Combo:</b> Tap repeatedly to unleash swift twin-blade slashes across multiple bandits.',
        },
        {
          keysHtml: '<span class="p-tut-key">Q</span><span class="p-tut-key">Scroll</span>',
          textHtml: '<b>Weapon Wheel:</b> Press Q and scroll your mouse wheel to switch between Twin Swords and Unarmed Arts anytime.',
        },
      ],
    },
    {
      iconClass: 'bi-shield-shaded',
      badge: 'Combat Guide · Defense & Super',
      title: 'Block, Flip & Unleash Super',
      desc: 'Guard incoming arrows and heavy swings, vault behind attackers with a quick flip, and finish crowds with your Aerial Super.',
      moves: [
        {
          keysHtml: '<span class="p-tut-key">Hold E</span>',
          textHtml: '<b>Guard &amp; Parry:</b> Block bandit swords, heavy clubs, and incoming arrows.',
        },
        {
          keysHtml: '<span class="p-tut-key">Tap A / D</span>',
          textHtml: '<b>Kung-Fu Flip:</b> Quick-tap left or right to vault cleanly behind an enemy’s back.',
        },
        {
          keysHtml: '<span class="p-tut-key">G</span><span class="p-tut-key">RMB</span>',
          textHtml: '<b>Aerial Super (50 EN):</b> Unleash an unstoppable mid-air flurry when Spirit Energy is ready.',
        },
      ],
    },
  ],
  shinobi: [
    {
      iconClass: 'bi-lightning-charge-fill',
      badge: 'Tactical Tip · Masked Shinobi',
      title: 'Countering the Crimson Shinobi',
      desc: 'These elite masked ninjas dash rapidly and strike in pairs. Stay composed and turn their momentum against them.',
      isTrick: true,
      moves: [
        {
          keysHtml: '<span class="p-tut-key">Hold E</span>',
          textHtml: '<b>Deflect Steel Dashes:</b> Hold Guard right as a shinobi lunges to blunt their rush combo.',
        },
        {
          keysHtml: '<span class="p-tut-key">Tap A / D</span>',
          textHtml: '<b>Flip Over Ambush:</b> Avoid getting cornered between two shinobi — flip behind them and counter.',
        },
      ],
    },
  ],
  commander: [
    {
      iconClass: 'bi-exclamation-diamond-fill',
      badge: 'Duel Trick · Shadow Commander',
      title: 'Outsmarting the Shadow Blade Lieutenant',
      desc: 'The Commander reads reckless head-on strikes and punishes button-mashing. Use this tactical counter to break his guard:',
      isTrick: true,
      moves: [
        {
          keysHtml: '<span class="p-tut-key">Tap A / D</span>',
          textHtml: '<b>Bait &amp; Back-Flip Trick:</b> Wait for his heavy sword wind-up, then quick-tap to <b>Kung-Fu Flip behind his back</b> as he swings.',
        },
        {
          keysHtml: '<span class="p-tut-key">Hold E</span>',
          textHtml: '<b>Timed Parry:</b> Hold Guard just before impact to absorb his rapid dash slash cleanly.',
        },
        {
          keysHtml: '<span class="p-tut-key">Q</span><span class="p-tut-key">F</span><span class="p-tut-key">G</span>',
          textHtml: '<b>Punish the Opening:</b> Strike his exposed back with <b>Twin Swords (F)</b> and save <b>Aerial Super (G)</b> when he staggers.',
        },
      ],
    },
  ],
  kurogane: [
    {
      iconClass: 'bi-fire',
      badge: 'Final Duel · Kurogane',
      title: 'Defeating Shadow Ronin Kurogane',
      desc: 'Kurogane awakens Phase 2 at 50% HP and passive healing is disabled on the Pagoda Rooftop. Time every exchange.',
      isTrick: true,
      moves: [
        {
          keysHtml: '<span class="p-tut-key">Hold E</span>',
          textHtml: '<b>Guard the Gale:</b> Respect his multi-hit storm slashes — block first, then counter during recovery.',
        },
        {
          keysHtml: '<span class="p-tut-key">Tap A / D</span>',
          textHtml: '<b>Flip Through Sweeps:</b> Acrobatic Flip behind him during heavy overhead slams for safe back-slashes.',
        },
        {
          keysHtml: '<span class="p-tut-key">G</span><span class="p-tut-key">RMB</span>',
          textHtml: '<b>Save Super for Phase 2:</b> Unleash <b>Aerial Super</b> to break his aggressive Shadow Awakening.',
        },
      ],
    },
  ],
};

const STORAGE_SEEN_GUIDES = 'mythsborn_seen_fight_guides_v1';

/**
 * Combat-Scene-Only Pause Fight Guide (Player Mode Only, 100% Bootstrap Icons, ZERO Emojis).
 */
export class PlayerTutorialController {
  private overlay: HTMLElement | null = null;
  private card: HTMLElement | null = null;
  private elPill: HTMLElement | null = null;
  private elTitle: HTMLElement | null = null;
  private elDesc: HTMLElement | null = null;
  private elMoves: HTMLElement | null = null;
  private elDots: HTMLElement | null = null;
  private elNextBtn: HTMLButtonElement | null = null;

  private activeGuideId: FightGuideId | null = null;
  private slideIdx = 0;
  private seenGuides = new Set<FightGuideId>();
  private onPauseOpened?: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(onPauseOpened?: () => void) {
    this.onPauseOpened = onPauseOpened;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    this.loadSeenGuides();

    const existing = document.getElementById('p-fight-guide-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'p-fight-guide-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div id="p-fg-card" class="p-fg-card">
        <div class="p-fg-top">
          <span id="p-fg-pill" class="p-fg-pill"><i class="bi bi-shield-shaded" aria-hidden="true"></i> Combat Guide</span>
          <span class="p-fg-paused-tag"><i class="bi bi-pause-circle" aria-hidden="true"></i> Paused</span>
        </div>
        <div id="p-fg-title"></div>
        <div id="p-fg-desc"></div>
        <div id="p-fg-moves" class="p-fg-moves"></div>
        <div class="p-fg-footer">
          <div id="p-fg-dots" class="p-fg-dots"></div>
          <div class="p-fg-actions">
            <button type="button" id="p-fg-skip-btn" class="p-fg-btn-skip">Skip</button>
            <button type="button" id="p-fg-next-btn" class="p-fg-btn-next">Next <i class="bi bi-chevron-right" aria-hidden="true"></i></button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.card = overlay.querySelector('#p-fg-card');
    this.elPill = overlay.querySelector('#p-fg-pill');
    this.elTitle = overlay.querySelector('#p-fg-title');
    this.elDesc = overlay.querySelector('#p-fg-desc');
    this.elMoves = overlay.querySelector('#p-fg-moves');
    this.elDots = overlay.querySelector('#p-fg-dots');
    this.elNextBtn = overlay.querySelector('#p-fg-next-btn');

    overlay.querySelector<HTMLButtonElement>('#p-fg-skip-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismissActiveGuide();
    });

    this.elNextBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.advanceSlide();
    });

    window.addEventListener('keydown', this.onKeyDownBound, true);
  }

  public isPaused(): boolean {
    return this.activeGuideId !== null;
  }

  public resetSeenGuides(): void {
    this.seenGuides.clear();
    try {
      localStorage.removeItem(STORAGE_SEEN_GUIDES);
    } catch {
      // Ignore storage restrictions
    }
  }

  public checkTriggers(player: PlayerController, systems: WorldSystems): void {
    if (this.activeGuideId !== null || player.isDead) return;

    if (
      systems.pigeonGuide.isBlockingControls() ||
      systems.elaraRescue.isDialogueActive() ||
      systems.shadowLieutenant.isDialogueActive() ||
      systems.bossFight.isDialogueActive()
    ) {
      return;
    }

    if (
      !this.seenGuides.has('bandits') &&
      systems.bandits.ambushTriggered &&
      systems.bandits.getAliveCount() > 0 &&
      player.x > 17200 &&
      player.y < -520
    ) {
      this.openGuide('bandits');
      return;
    }

    if (!this.seenGuides.has('shinobi') && systems.crimsonShinobi.isActive()) {
      this.openGuide('shinobi');
      return;
    }

    if (!this.seenGuides.has('commander') && systems.shadowLieutenant.isActive()) {
      this.openGuide('commander');
      return;
    }

    if (!this.seenGuides.has('kurogane') && systems.bossFight.isBossActive()) {
      this.openGuide('kurogane');
    }
  }

  private openGuide(id: FightGuideId): void {
    this.activeGuideId = id;
    this.slideIdx = 0;
    this.onPauseOpened?.();
    this.renderSlide();
    this.overlay?.classList.add('open');
    audioManager.playUiClick(false);
  }

  private advanceSlide(): void {
    if (!this.activeGuideId) return;
    const slides = FIGHT_GUIDES[this.activeGuideId];
    if (this.slideIdx < slides.length - 1) {
      this.slideIdx++;
      this.renderSlide();
      audioManager.playUiClick(true);
    } else {
      this.dismissActiveGuide();
    }
  }

  private dismissActiveGuide(): void {
    if (!this.activeGuideId) return;
    this.seenGuides.add(this.activeGuideId);
    this.persistSeenGuides();
    this.activeGuideId = null;
    this.slideIdx = 0;
    this.overlay?.classList.remove('open');
    audioManager.playUiClick(false);
  }

  private renderSlide(): void {
    if (!this.activeGuideId) return;
    const slides = FIGHT_GUIDES[this.activeGuideId];
    const slide = slides[this.slideIdx];
    if (!slide) return;

    this.card?.classList.toggle('trick-theme', !!slide.isTrick);
    if (this.elPill) {
      this.elPill.innerHTML = `<i class="bi ${slide.iconClass}" aria-hidden="true"></i> ${slide.badge}`;
    }
    if (this.elTitle) this.elTitle.textContent = slide.title;
    if (this.elDesc) this.elDesc.textContent = slide.desc;

    if (this.elMoves) {
      this.elMoves.innerHTML = slide.moves
        .map(
          (m) => `
          <div class="p-fg-move-row">
            <div class="p-fg-key-group">${m.keysHtml}</div>
            <div class="p-fg-move-text">${m.textHtml}</div>
          </div>
        `,
        )
        .join('');
    }

    if (this.elDots) {
      this.elDots.innerHTML =
        slides.length > 1
          ? slides
              .map((_, i) => `<span class="p-fg-dot ${i === this.slideIdx ? 'active' : ''}"></span>`)
              .join('')
          : '';
    }

    if (this.elNextBtn) {
      const isLast = this.slideIdx >= slides.length - 1;
      this.elNextBtn.innerHTML = isLast
        ? '<i class="bi bi-play-fill" aria-hidden="true"></i> Continue'
        : 'Next <i class="bi bi-chevron-right" aria-hidden="true"></i>';
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.activeGuideId) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.dismissActiveGuide();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      this.advanceSlide();
    }
  }

  private loadSeenGuides(): void {
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_GUIDES);
      if (!raw) return;
      const arr = JSON.parse(raw) as FightGuideId[];
      if (Array.isArray(arr)) {
        for (const id of arr) this.seenGuides.add(id);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persistSeenGuides(): void {
    try {
      localStorage.setItem(STORAGE_SEEN_GUIDES, JSON.stringify(Array.from(this.seenGuides)));
    } catch {
      // Ignore storage errors
    }
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    this.overlay?.remove();
    this.overlay = null;
  }
}
