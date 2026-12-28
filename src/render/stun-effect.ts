import { Container, Graphics, type Application } from 'pixi.js';
import type { StormClock } from './storm-effect';

const EFFECT_Z = 12;
const PARTICLES = 6;
const ORBIT_MS = 2800;
/** Yellow of the nearest particle and the darker shade of the farthest (RGB). */
const NEAR_RGB = [0xff, 0xe1, 0x4a] as const;
const FAR_RGB = [0x8a, 0x76, 0x20] as const;
const MIN_SIZE = 1;
const MAX_SIZE = 3;
const RX = 10;
const RY = 3;

function depthColor(d: number): number {
  const c = (i: 0 | 1 | 2): number => Math.round(FAR_RGB[i] + (NEAR_RGB[i] - FAR_RGB[i]) * d);
  return (c(0) << 16) | (c(1) << 8) | c(2);
}

export interface StunSpot {
  key: string;
  /** Orbit center (just above the hp text), world coordinates. */
  x: number;
  y: number;
  /** Camera scale: the effect keeps a constant on-screen size. */
  scale: number;
}

/** Tiny sparkles orbiting the head of every stunned unit. */
export class StunEffect {
  private readonly el = new Container();
  private readonly g = new Graphics();
  private spots: StunSpot[] = [];
  private tickFn: (() => void) | null = null;

  constructor(private readonly app: Application, parent: Container, _hexSize: number, private readonly clock: StormClock) {
    this.el.zIndex = EFFECT_Z;
    this.el.addChild(this.g);
    parent.addChild(this.el);
  }

  set(spots: StunSpot[]): void {
    this.spots = spots;
    if (spots.length === 0) {
      this.g.clear();
      this.stop();
    } else if (!this.tickFn) {
      this.tickFn = () => this.draw();
      this.app.ticker.add(this.tickFn);
    }
  }

  private draw(): void {
    if (this.el.destroyed) return this.stop();
    if (this.clock.isPaused()) return;
    const t = this.clock.now();
    this.g.clear();
    for (const s of this.spots) {
      const ps = Array.from({ length: PARTICLES }, (_, i) => {
        const a = (t / ORBIT_MS + i / PARTICLES) * Math.PI * 2;
        // Depth: 1 at the bottom center (nearest), 0 at the top center (farthest).
        return { a, d: (Math.sin(a) + 1) / 2 };
      });
      // Far particles first, so near ones paint over them.
      ps.sort((p, q) => p.d - q.d);
      for (const { a, d } of ps) {
        const x = s.x + (Math.cos(a) * RX) / s.scale;
        const y = s.y + (Math.sin(a) * RY) / s.scale;
        const size = (MIN_SIZE + (MAX_SIZE - MIN_SIZE) * d) / s.scale;
        this.g.circle(x, y, size).fill({ color: depthColor(d) });
      }
    }
  }

  private stop(): void {
    if (!this.tickFn) return;
    this.app.ticker.remove(this.tickFn);
    this.tickFn = null;
  }

  destroy(): void {
    this.stop();
    this.el.destroy({ children: true });
  }
}
