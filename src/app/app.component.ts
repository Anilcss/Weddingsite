import { Component, ElementRef, HostListener, ViewEncapsulation, computed, signal, viewChild } from '@angular/core';
import { INVITE } from './invitation.config';

type Anim = 'envelope' | 'reveal' | 'slide' | 'fade';
interface Petal { css: string; kind: 'red' | 'cream' | 'gold'; }

const DURATION: Record<Anim, number> = { envelope: 2900, reveal: 1500, slide: 1100, fade: 900 };

function rng(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  encapsulation: ViewEncapsulation.None,
})
export class AppComponent {
  readonly cfg = INVITE;
  readonly exportMode = new URLSearchParams(location.search).has('export');

  // ── page flow ───────────────────────────────────────────────
  readonly page = signal(0);
  readonly leaving = signal<number | null>(null);
  readonly anim = signal<Anim | ''>('');
  readonly ox = signal('50%');
  readonly oy = signal('85%');
  private busy = false;

  readonly musicOn = signal(false);
  readonly exporting = signal(false);
  readonly exportError = signal('');
  private readonly audio = viewChild<ElementRef<HTMLAudioElement>>('bg');

  // ── falling petals (page 2) ─────────────────────────────────
  readonly petals: Petal[] = (() => {
    const r = rng(20270313);
    const out: Petal[] = [];
    for (let i = 0; i < 30; i++) {
      const kind: Petal['kind'] = i % 7 === 0 ? 'gold' : i % 3 === 0 ? 'cream' : 'red';
      const s = kind === 'gold' ? 3 + r() * 4 : 9 + r() * 12;
      out.push({
        kind,
        css: `left:${(r() * 100).toFixed(1)}%;--s:${s.toFixed(1)}px;--dur:${(7 + r() * 6).toFixed(1)}s;` +
             `--delay:${(r() * 9).toFixed(1)}s;--dx:${(18 + r() * 50).toFixed(0)}px;--rot:${(r() * 360).toFixed(0)}deg`,
      });
    }
    return out;
  })();

  // golden sparks that burst from the seal when it is tapped
  readonly sparks: string[] = Array.from({ length: 20 }, (_, i) =>
    `--a:${i * 18 + (i % 2) * 6}deg;--d:${(14 + (i % 4) * 7)}svh;animation-delay:${(i % 5) * 0.04}s`);

  // ── gallery (page 4) ────────────────────────────────────────
  private readonly photos = this.cfg.gallery;
  readonly count = this.photos.length;
  readonly canSwipe = this.count > 1;
  private readonly list = this.count > 1 && this.count < 3 ? [...this.photos, ...this.photos] : this.photos;
  readonly gi = signal(0);
  readonly dragX = signal(0);
  readonly animating = signal(false);
  readonly dots = Array.from({ length: this.count }, (_, i) => i);
  readonly dot = computed(() => this.gi() % this.count);
  readonly slides = computed(() => {
    const L = this.list.length, i = this.gi();
    if (L === 1) return [{ idx: 0, pos: 0, src: this.list[0] }];
    return [-1, 0, 1].map(p => { const idx = (i + p + L) % L; return { idx, pos: p, src: this.list[idx] }; });
  });
  private dragging = false;
  private startX = 0;
  private startT = 0;
  private gw = 300;
  private auto: ReturnType<typeof setInterval> | null = null;
  private readonly gal = viewChild<ElementRef<HTMLElement>>('gal');

  constructor() {
    // warm the cache so nothing pops in while swiping
    [...this.photos, 'assets/page2-invite.jpg', 'assets/page3-events.jpg', 'assets/page4-gallery-frame.jpg', 'assets/page5-venue.jpg']
      .forEach(src => { const im = new Image(); im.src = src; });
  }

  // ── template helpers ────────────────────────────────────────
  show(i: number): boolean { return this.page() === i || this.leaving() === i; }
  opening(): boolean { return this.anim() === 'envelope' && this.leaving() === 0; }
  cls(i: number): string {
    if (!this.anim()) return '';
    if (this.page() === i) return 'enter-' + this.anim();
    if (this.leaving() === i) return 'leave-' + this.anim();
    return '';
  }
  z(i: number): number {
    if (this.leaving() === i) return this.anim() === 'envelope' ? 3 : 1;
    return 2;
  }

  // ── navigation ──────────────────────────────────────────────
  private go(to: number, anim: Anim): void {
    if (this.busy) return;
    this.busy = true;
    this.leaving.set(this.page());
    this.anim.set(anim);
    this.page.set(to);
    if (to === 3) this.startAuto(); else this.stopAuto();
    setTimeout(() => { this.leaving.set(null); this.anim.set(''); this.busy = false; }, DURATION[anim]);
  }
  openSeal(): void { this.playMusic(); this.go(1, 'envelope'); }
  next(e?: MouseEvent): void {
    const p = this.page();
    if (e && p === 1) {
      this.ox.set((e.clientX / innerWidth * 100).toFixed(1) + '%');
      this.oy.set((e.clientY / innerHeight * 100).toFixed(1) + '%');
    }
    if (p === 1) this.go(2, 'reveal');
    else if (p === 2) this.go(3, 'slide');
    else if (p === 3) this.go(4, 'slide');
  }
  back(): void { if (this.page() > 0) this.go(this.page() - 1, 'fade'); }

  // ── music ───────────────────────────────────────────────────
  private playMusic(): void {
    const a = this.audio()?.nativeElement;
    if (!a || !this.cfg.music) return;
    a.play().then(() => this.musicOn.set(true)).catch(() => this.musicOn.set(false));
  }
  toggleMusic(): void {
    const a = this.audio()?.nativeElement;
    if (!a) return;
    if (this.musicOn()) { a.pause(); this.musicOn.set(false); } else this.playMusic();
  }

  // ── gallery swipe (touch, mouse drag, arrows, keyboard) ─────
  onDown(e: PointerEvent): void {
    if (!this.canSwipe || this.animating()) return;
    const el = e.currentTarget as HTMLElement;
    this.gw = el.clientWidth;
    el.setPointerCapture(e.pointerId);
    this.dragging = true; this.startX = e.clientX; this.startT = Date.now();
    this.stopAuto();
  }
  onMove(e: PointerEvent): void { if (this.dragging) this.dragX.set(e.clientX - this.startX); }
  onUp(e: PointerEvent, cancelled = false): void {
    if (!this.dragging) return;
    this.dragging = false;
    const dx = e.clientX - this.startX;
    const fast = Math.abs(dx) / (Date.now() - this.startT + 1) > 0.45 && Math.abs(dx) > 24;
    if (!cancelled && (Math.abs(dx) > this.gw * 0.18 || fast)) this.commit(dx < 0 ? 1 : -1);
    else { this.animating.set(true); this.dragX.set(0); setTimeout(() => this.animating.set(false), 320); }
    if (this.page() === 3) this.startAuto();
  }
  step(dir: 1 | -1): void { if (this.canSwipe && !this.animating()) { this.stopAuto(); this.commit(dir); if (this.page() === 3) this.startAuto(); } }
  private commit(dir: 1 | -1): void {
    const L = this.list.length;
    this.gw = this.gal()?.nativeElement.clientWidth ?? this.gw;
    this.animating.set(true);
    this.dragX.set(-dir * this.gw);
    setTimeout(() => {
      this.animating.set(false);
      this.gi.set((this.gi() + dir + L) % L);
      this.dragX.set(0);
    }, 330);
  }
  private startAuto(): void {
    this.stopAuto();
    if (this.cfg.autoplayMs > 0 && this.canSwipe) this.auto = setInterval(() => { if (!this.dragging && !this.animating()) this.commit(1); }, this.cfg.autoplayMs);
  }
  private stopAuto(): void { if (this.auto) { clearInterval(this.auto); this.auto = null; } }
  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.page() !== 3) return;
    if (e.key === 'ArrowLeft') this.step(-1);
    if (e.key === 'ArrowRight') this.step(1);
  }

  // ── MP4 export ──────────────────────────────────────────────
  async exportMp4(): Promise<void> {
    this.exporting.set(true); this.exportError.set('');
    try {
      const res = await fetch(this.cfg.exportUrl, { method: 'POST' });
      if (!res.ok) throw new Error(await res.text());
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = 'Sushmitha-Anil-Wedding-Invitation.mp4'; a.click();
      URL.revokeObjectURL(url);
    } catch {
      this.exportError.set('Export helper is not running. In a second terminal run: npm run export-server');
    } finally { this.exporting.set(false); }
  }
}
