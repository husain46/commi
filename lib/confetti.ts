// Small confetti burst on a full-screen canvas — no library, ~1.8 s, then removed.
// Browser only. Skipped when the device has "reduce motion" turned on.

const COLORS = ["#B81104", "#E0301F", "#FFFACD", "#FFFFFF", "#F5D76E"];

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vr: number;
  color: string;
};

export function confetti({ big = false }: { big?: boolean } = {}) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = `position:fixed;inset:0;width:${W}px;height:${H}px;pointer-events:none;z-index:100`;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  // Two bursts from the lower corners (big = goal reached) or one from the middle.
  const origins = big
    ? [
        { x: W * 0.1, y: H * 0.85, dir: -60 },
        { x: W * 0.9, y: H * 0.85, dir: -120 },
      ]
    : [{ x: W / 2, y: H * 0.6, dir: -90 }];
  const perOrigin = big ? 90 : 70;
  const pieces: Piece[] = [];
  for (const o of origins) {
    for (let i = 0; i < perOrigin; i++) {
      const angle = ((o.dir + (Math.random() - 0.5) * (big ? 50 : 90)) * Math.PI) / 180;
      const speed = (big ? 11 : 9) + Math.random() * (big ? 9 : 7);
      pieces.push({
        x: o.x,
        y: o.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 5 + Math.random() * 5,
        h: 8 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }
  }

  const duration = big ? 2600 : 1800;
  const start = performance.now();
  let last = start;

  function frame(now: number) {
    const t = now - start;
    const step = Math.min(2, (now - last) / 16.67); // frame-rate independent
    last = now;
    ctx!.clearRect(0, 0, W, H);
    const fade = t > duration - 500 ? Math.max(0, (duration - t) / 500) : 1;
    ctx!.globalAlpha = fade;
    for (const p of pieces) {
      p.vx *= Math.pow(0.985, step);
      p.vy = p.vy * Math.pow(0.985, step) + 0.32 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.vr * step;
      ctx!.save();
      ctx!.translate(p.x, p.y);
      ctx!.rotate(p.rot);
      // Flip on the X axis so pieces "flutter".
      ctx!.scale(1, Math.cos(p.rot * 2));
      ctx!.fillStyle = p.color;
      ctx!.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx!.restore();
    }
    if (t < duration) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}

// Goal confetti only once per month per device.
export function goalConfettiOnce(month: string) {
  if (typeof window === "undefined") return;
  const key = `dopeorca-goal-confetti-${month}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {
    // private mode etc. — still celebrate
  }
  confetti({ big: true });
}
