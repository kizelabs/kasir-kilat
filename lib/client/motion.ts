export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SpringOptions {
  stiffness?: number;
  damping?: number;
  mass?: number;
  durationMs?: number;
  steps?: number;
}

const DESKTOP_MEDIA = "(min-width: 48rem)";
const TRIGGER_TTL_MS = 800;
const HANDOFF_TTL_MS = 700;

let lastTrigger: { rect: RectLike; at: number } | null = null;
let lastHandoff: { rect: RectLike; at: number } | null = null;
let trackingInstalled = false;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isDesktopModalViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(DESKTOP_MEDIA).matches;
}

/**
 * Simulates an underdamped bouncing harmonic oscillator from 0 to 1 over real durationMs,
 * returning high-resolution normalized progress samples for 60-120fps smoothness.
 */
export function springSamples({
  stiffness = 200,
  damping = 14.5,
  mass = 1,
  durationMs = 660,
  steps = 66,
}: SpringOptions = {}): number[] {
  const dt = durationMs / 1000 / steps;
  let x = 0;
  let v = 0;
  const out: number[] = [0];

  for (let i = 1; i < steps; i++) {
    const force = -stiffness * (x - 1) - damping * v;
    v += (force / mass) * dt;
    x += v * dt;
    out.push(Number(x.toFixed(4)));
  }
  out.push(1);
  return out;
}

export function installTriggerTracking() {
  if (typeof document === "undefined" || trackingInstalled) return;
  trackingInstalled = true;

  const captureFromEvent = (target: EventTarget | null) => {
    const el = target instanceof Element ? target.closest('button, a, [role="button"], [role="tab"]') : null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) return;
    lastTrigger = {
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      at: performance.now(),
    };
  };

  document.addEventListener("pointerdown", (e) => captureFromEvent(e.target), { capture: true, passive: true });
  document.addEventListener("click", (e) => captureFromEvent(e.target), { capture: true, passive: true });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter" || e.key === " ") captureFromEvent(e.target);
    },
    { capture: true, passive: true },
  );
}

export function setTriggerOrigin(rect: RectLike | null) {
  if (!rect) return;
  lastTrigger = { rect, at: performance.now() };
}

export function captureTriggerOrigin(): RectLike | null {
  if (!lastTrigger) return null;
  if (performance.now() - lastTrigger.at > TRIGGER_TTL_MS) return null;
  return lastTrigger.rect;
}

export function markDialogHandoff(rect?: RectLike | null) {
  lastHandoff = {
    rect: rect ?? { left: 0, top: 0, width: 0, height: 0 },
    at: performance.now(),
  };
}

export function consumeDialogHandoff(): RectLike | null {
  if (!lastHandoff) return null;
  const age = performance.now() - lastHandoff.at;
  const rect = lastHandoff.rect;
  lastHandoff = null;
  if (age > HANDOFF_TTL_MS) return null;
  return rect;
}

function getGenieDeltas(popup: HTMLElement, origin: RectLike | null) {
  const box = popup.getBoundingClientRect();
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;

  const targetX = origin ? origin.left + origin.width / 2 : window.innerWidth / 2;
  const targetY = origin ? origin.top + origin.height / 2 : window.innerHeight - 40;

  const dx = targetX - centerX;
  const dy = targetY - centerY;
  const ratioX = Math.max(0.12, Math.min(0.88, (targetX - box.left) / Math.max(1, box.width)));
  const neckCenterPct = ratioX * 100;
  const fromBelow = dy >= 0;
  const normDx = Math.max(-1, Math.min(1, dx / Math.max(220, window.innerWidth * 0.5)));
  const skew = normDx * -13;
  const tiltZ = normDx * (fromBelow ? 4.5 : -4.5);
  const tiltX = fromBelow ? 14 : -14;

  return { dx, dy, neckCenterPct, fromBelow, skew, tiltZ, tiltX };
}

/**
 * Generates a 16-vertex smooth cosine S-curve Genie funnel polygon.
 * Always emits the exact same 16 vertices so WAAPI interpolates continuously with zero snap.
 */
function curvedGenieClip(fromBelow: boolean, neckCenterPct: number, pinch: number): string {
  const p = Math.max(0, Math.min(1, pinch));
  const neckHalf = 11;
  const neckL = Math.max(2, Math.min(76, neckCenterPct - neckHalf));
  const neckR = Math.min(98, Math.max(24, neckCenterPct + neckHalf));
  const segs = 7;
  const left: string[] = [];
  const right: string[] = [];

  for (let i = 0; i <= segs; i++) {
    const yFrac = i / segs;
    const distFromWide = fromBelow ? yFrac : 1 - yFrac;
    const sCurve = 0.5 * (1 - Math.cos(Math.PI * Math.pow(distFromWide, 1.1)));
    const w = sCurve * p;
    const lx = neckL * w;
    const rx = 100 - (100 - neckR) * w;
    const yPct = (yFrac * 100).toFixed(1);
    left.push(`${lx.toFixed(1)}% ${yPct}%`);
    right.unshift(`${rx.toFixed(1)}% ${yPct}%`);
  }
  return `polygon(${[...left, ...right].join(", ")})`;
}

export function animateGenieOpen(
  popup: HTMLElement,
  origin: RectLike | null,
  baseTranslate: string,
): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
  }

  const { dx, dy, neckCenterPct, fromBelow, skew, tiltZ, tiltX } = getGenieDeltas(popup, origin);
  const durationMs = 620;
  const steps = 62;
  // Two slightly out-of-phase bouncing springs create organic soft-body squash & stretch.
  const leadSpring = springSamples({ stiffness: 195, damping: 14, mass: 1, durationMs, steps });
  const bloomSpring = springSamples({ stiffness: 155, damping: 12.8, mass: 1, durationMs, steps });
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lead = leadSpring[i];
    // Bloom trails slightly behind vertical emergence for liquid genie expansion.
    const trailIdx = Math.max(0, i - 5);
    const bloom = i === steps ? 1 : bloomSpring[trailIdx];

    // Smooth curved arc travel from button to resting center (never a stiff straight line).
    const posLead = Math.max(0, Math.min(1.06, lead));
    const rem = 1 - posLead;
    const arcLift = Math.sin(Math.min(1, t * 1.45) * Math.PI) * (fromBelow ? -22 : 18);
    const tx = dx * rem * (0.35 + 0.65 * Math.max(0, 1 - t * 1.2));
    const ty = dy * rem + arcLift * (1 - t);

    // Elastic squash-and-stretch: vertical emerges first, width blooms with a soft jelly bounce.
    const sy = Math.max(0.14, 0.14 + 0.86 * lead + (lead - bloom) * 0.12);
    const sx = Math.max(0.1, 0.1 + 0.9 * bloom - (lead - bloom) * 0.1);
    const clampedSx = Math.min(1.11, sx);
    const clampedSy = Math.min(1.11, sy);

    // Curved S-funnel dissolves fluidly as bloom opens.
    const pinch = Math.max(0, Math.pow(Math.max(0, 1 - bloom * 1.08), 1.25));
    const flexWave = Math.sin(Math.min(1, t * 1.8) * Math.PI) * (1 - t);
    const sk = skew * pinch + (skew * 0.22) * flexWave;
    const rz = tiltZ * pinch + (tiltZ * 0.35) * flexWave;
    const rx = tiltX * pinch;
    const opacity = Math.min(1, Math.pow(t * 4.2, 0.85));

    keyframes.push({
      opacity: Number(opacity.toFixed(3)),
      transform: `${baseTranslate} perspective(900px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) skewX(${sk.toFixed(2)}deg) scale(${clampedSx.toFixed(4)}, ${clampedSy.toFixed(4)})`,
      clipPath: curvedGenieClip(fromBelow, neckCenterPct, pinch),
    });
  }

  return popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "backwards",
  });
}

export function animateGenieClose(
  popup: HTMLElement,
  origin: RectLike | null,
  baseTranslate: string,
): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: "ease-in", fill: "forwards" });
  }

  const { dx, dy, neckCenterPct, fromBelow, skew, tiltZ, tiltX } = getGenieDeltas(popup, origin);
  const durationMs = 440;
  const steps = 44;
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Soft elastic squash/inhale before gliding fluidly into the button along a curved path.
    const inhale = t < 0.16 ? Math.sin((t / 0.16) * Math.PI) : 0;
    const u = t < 0.1 ? 0 : (t - 0.1) / 0.9;
    // Width narrows early while length stretches smoothly (trailing genie tail).
    const travel = Math.pow(u, 1.55);
    const arc = Math.sin(u * Math.PI) * (fromBelow ? -18 : 14);
    const tx = dx * travel;
    const ty = dy * travel + arc * (1 - u * 0.5) + inhale * (fromBelow ? -6 : 6);

    const pinch = Math.min(1, Math.pow(u, 0.65) * 1.18);
    const sx = Math.max(0.06, 1 + inhale * 0.035 - 0.94 * Math.pow(u, 0.78));
    const sy = Math.max(0.1, 1 - inhale * 0.025 + Math.sin(u * Math.PI) * 0.08 - 0.9 * Math.pow(u, 1.45));
    const sk = skew * pinch;
    const rz = tiltZ * pinch;
    const rx = tiltX * pinch;
    const opacity = u > 0.68 ? Math.max(0, 1 - (u - 0.68) / 0.32) : 1;

    keyframes.push({
      opacity: Number(opacity.toFixed(3)),
      transform: `${baseTranslate} perspective(900px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) skewX(${sk.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
      clipPath: curvedGenieClip(fromBelow, neckCenterPct, pinch),
    });
  }

  return popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "forwards",
  });
}

export function animateSheetOpenSpring(popup: HTMLElement, baseTranslate = ""): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
  }

  const durationMs = 660;
  const steps = 66;
  const samples = springSamples({ stiffness: 210, damping: 14.5, mass: 1, durationMs, steps });
  const box = popup.getBoundingClientRect();
  const distance = Math.max(box.height + 32, window.innerHeight - box.top + 32);
  // Cap upward overshoot displacement so bounce feels lively without exposing a bottom gap.
  const overshootScale = Math.min(170, distance);
  const keyframes: Keyframe[] = samples.map((p) => {
    const y = p > 1 ? -(p - 1) * overshootScale : (1 - p) * distance;
    return {
      transform: `${baseTranslate} translate3d(0, ${y.toFixed(2)}px, 0)`,
      opacity: 1,
    };
  });

  return popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "backwards",
  });
}

export function animateSheetCloseSpring(popup: HTMLElement, baseTranslate = ""): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: "ease-in", fill: "forwards" });
  }

  const box = popup.getBoundingClientRect();
  const distance = Math.max(box.height + 32, window.innerHeight - box.top + 32);
  const durationMs = 380;
  const steps = 38;
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let y: number;
    if (t < 0.22) {
      // Smooth elastic spring bounce upward (-16px) before releasing downward.
      const u = t / 0.22;
      y = -16 * Math.sin(u * Math.PI);
    } else {
      const u = (t - 0.22) / 0.78;
      const drop = u * u * (1.85 - 0.85 * u);
      y = drop * distance;
    }
    const opacity = t > 0.75 ? Math.max(0.2, 1 - ((t - 0.75) / 0.25) * 0.8) : 1;
    keyframes.push({
      transform: `${baseTranslate} translate3d(0, ${y.toFixed(2)}px, 0)`,
      opacity: Number(opacity.toFixed(3)),
    });
  }

  return popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "forwards",
  });
}

/**
 * Animates a clicked list row detaching with a tiny elastic lift and falling all the way
 * to the bottom edge before the bottom sheet springs up from the bottom of the screen.
 */
export function animateRowDropToBottom(rowEl: HTMLElement | null, onOpenSheet: () => void): () => void {
  if (!rowEl || typeof document === "undefined" || prefersReducedMotion() || typeof rowEl.animate !== "function") {
    onOpenSheet();
    return () => {};
  }

  const rect = rowEl.getBoundingClientRect();
  const clone = rowEl.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.setAttribute("aria-hidden", "true");
  clone.setAttribute("tabindex", "-1");
  clone.style.cssText = [
    "position:fixed",
    `left:${rect.left}px`,
    `top:${rect.top}px`,
    `width:${rect.width}px`,
    `height:${rect.height}px`,
    "z-index:45",
    "pointer-events:none",
    "margin:0",
    "background:var(--background)",
    "border:1px solid var(--border)",
    "border-radius:var(--radius-lg)",
    "box-shadow:var(--shadow-lg)",
    "overflow:hidden",
    "will-change:transform,opacity",
  ].join(";");
  document.body.appendChild(clone);

  const dropY = Math.max(140, window.innerHeight - rect.top + 32);
  const duration = Math.min(350, Math.max(250, Math.round(210 + dropY * 0.16)));
  const steps = Math.max(26, Math.round(duration / 10));
  // Wait until the row actually reaches the bottom edge before springing the sheet up.
  const openDelay = Math.round(duration * 0.9);

  const keyframes: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let y: number;
    let scale: number;
    if (t < 0.15) {
      const u = t / 0.15;
      y = -6 * Math.sin(u * Math.PI);
      scale = 1 + 0.015 * Math.sin(u * Math.PI);
    } else {
      const u = (t - 0.15) / 0.85;
      y = Math.pow(u, 1.75) * dropY;
      scale = 1 - 0.06 * u;
    }
    const opacity = t > 0.82 ? Math.max(0, 1 - (t - 0.82) / 0.18) : 1;
    keyframes.push({
      transform: `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
      opacity: Number(opacity.toFixed(3)),
    });
  }

  const ghostAnim = clone.animate(keyframes, {
    duration,
    easing: "linear",
    fill: "forwards",
  });

  const rowDim = rowEl.animate(
    [
      { opacity: 0.25, offset: 0 },
      { opacity: 0.25, offset: 0.78 },
      { opacity: 1, offset: 1 },
    ],
    { duration: duration + 260, easing: "ease-out" },
  );

  const cleanupClone = () => clone.remove();
  ghostAnim.addEventListener("finish", cleanupClone, { once: true });
  ghostAnim.addEventListener("cancel", cleanupClone, { once: true });

  let fired = false;
  const timer = setTimeout(() => {
    fired = true;
    onOpenSheet();
  }, openDelay);

  return () => {
    clearTimeout(timer);
    if (!fired) {
      ghostAnim.cancel();
      rowDim.cancel();
      clone.remove();
    }
  };
}

export function animateHandoffOut(popup: HTMLElement, baseTranslate: string): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: "forwards" });
  }

  return popup.animate(
    [
      { transform: `${baseTranslate} translate3d(0px, 0px, 0) scale(1)`, opacity: 1 },
      { transform: `${baseTranslate} translate3d(-48px, 0px, 0) scale(0.95)`, opacity: 0 },
    ],
    {
      duration: 190,
      easing: "cubic-bezier(0.36, 0, 0.85, 0.45)",
      fill: "forwards",
    },
  );
}

export function animateHandoffIn(
  popup: HTMLElement,
  baseTranslate: string,
  prevHeight: number,
  targetHeight: number,
): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, easing: "ease-out" });
  }

  const durationMs = 640;
  const steps = 64;
  const samples = springSamples({ stiffness: 210, damping: 15, mass: 1, durationMs, steps });
  const maxHeight = Math.floor(window.innerHeight * 0.92);
  const animateHeight = prevHeight > 40 && targetHeight > 40 && Math.abs(prevHeight - targetHeight) > 2;
  const keyframes: Keyframe[] = samples.map((p, idx) => {
    const x = (1 - p) * 56;
    const scale = 0.96 + Math.min(1.03, p) * 0.04;
    const frame: Keyframe = {
      transform: `${baseTranslate} translate3d(${x.toFixed(2)}px, 0px, 0) scale(${scale.toFixed(4)})`,
      opacity: Math.min(1, idx / 7),
    };
    if (animateHeight) {
      const h = Math.min(maxHeight, Math.max(48, prevHeight + (targetHeight - prevHeight) * p));
      frame.height = `${h.toFixed(1)}px`;
    }
    return frame;
  });

  if (animateHeight) popup.style.overflow = "hidden";
  const anim = popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "backwards",
  });
  const cleanup = () => {
    if (animateHeight) popup.style.overflow = "";
  };
  anim.addEventListener("finish", cleanup, { once: true });
  anim.addEventListener("cancel", cleanup, { once: true });
  return anim;
}

export function animateHeightSpring(
  popup: HTMLElement,
  fromHeight: number,
  toHeight: number,
): Animation | null {
  if (typeof popup.animate !== "function" || prefersReducedMotion()) return null;
  const delta = Math.abs(toHeight - fromHeight);
  if (delta < 2) return null;

  const durationMs = Math.min(720, Math.max(580, Math.round(560 + delta * 0.35)));
  const steps = Math.max(58, Math.round(durationMs / 10));
  const samples = springSamples({ stiffness: 195, damping: 14, mass: 1, durationMs, steps });
  const maxHeight = Math.floor(window.innerHeight * 0.92);
  const keyframes: Keyframe[] = samples.map((p) => {
    const h = Math.min(maxHeight, Math.max(48, fromHeight + (toHeight - fromHeight) * p));
    return { height: `${h.toFixed(1)}px` };
  });

  popup.style.overflow = "hidden";
  const anim = popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "backwards",
  });
  const cleanup = () => {
    popup.style.overflow = "";
  };
  anim.addEventListener("finish", cleanup, { once: true });
  anim.addEventListener("cancel", cleanup, { once: true });
  return anim;
}

export function computeFlyArcPoints(
  start: { x: number; y: number },
  end: { x: number; y: number },
  steps = 36,
): { x: number; y: number; scale: number; opacity: number }[] {
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const lift = Math.min(130, Math.max(52, dist * 0.3));
  const cx = (start.x + end.x) / 2;
  const cy = Math.min(start.y, end.y) - lift;
  const points: { x: number; y: number; scale: number; opacity: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const raw = i / steps;
    const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
    const inv = 1 - t;
    const x = inv * inv * start.x + 2 * inv * t * cx + t * t * end.x;
    const y = inv * inv * start.y + 2 * inv * t * cy + t * t * end.y;
    const scale = raw < 0.35 ? 0.85 + (raw / 0.35) * 0.32 : 1.17 - ((raw - 0.35) / 0.65) * 0.67;
    const opacity = raw > 0.82 ? Math.max(0.15, 1 - ((raw - 0.82) / 0.18) * 0.85) : 1;
    points.push({
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      scale: Number(scale.toFixed(3)),
      opacity: Number(opacity.toFixed(3)),
    });
  }
  return points;
}

export function flyToCart(sourceRect: RectLike | null, label: string) {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  const desktopTarget = document.querySelector<HTMLElement>('[data-cart-target="tablet"]');
  const mobileTarget = document.querySelector<HTMLElement>('[data-cart-target="mobile"]');

  let targetEl: HTMLElement | null = null;
  let endX = window.innerWidth / 2;
  let endY = window.innerHeight - 36;

  if (desktopTarget) {
    const r = desktopTarget.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      targetEl = desktopTarget;
      endX = r.left + r.width / 2;
      endY = r.top + r.height / 2;
    }
  }
  if (!targetEl && mobileTarget) {
    const r = mobileTarget.getBoundingClientRect();
    targetEl = mobileTarget;
    endX = r.width > 0 ? r.left + r.width / 2 : 48;
    const restingY = window.innerHeight - 36;
    endY = r.top > window.innerHeight - 20 || r.height === 0 ? restingY : r.top + r.height / 2;
  }

  const startX = sourceRect ? sourceRect.left + sourceRect.width / 2 : window.innerWidth / 2;
  const startY = sourceRect ? sourceRect.top + sourceRect.height / 2 : window.innerHeight / 2;

  const badge = document.createElement("div");
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = label;
  badge.style.cssText = [
    "position:fixed",
    "top:0",
    "left:0",
    "z-index:70",
    "pointer-events:none",
    "display:inline-flex",
    "align-items:center",
    "justify-content:center",
    "min-width:28px",
    "height:28px",
    "padding:0 10px",
    "border-radius:9999px",
    "background:var(--primary)",
    "color:var(--primary-foreground)",
    "font-family:var(--font-sans)",
    "font-size:12px",
    "font-weight:700",
    "font-variant-numeric:tabular-nums",
    "box-shadow:0 6px 16px rgb(196 20 28 / 0.35)",
    "will-change:transform,opacity",
  ].join(";");
  document.body.appendChild(badge);

  const bw = badge.offsetWidth || 32;
  const bh = badge.offsetHeight || 28;
  const points = computeFlyArcPoints(
    { x: startX - bw / 2, y: startY - bh / 2 },
    { x: endX - bw / 2, y: endY - bh / 2 },
    36,
  );

  const anim = badge.animate(
    points.map((pt) => ({
      transform: `translate3d(${pt.x}px, ${pt.y}px, 0) scale(${pt.scale})`,
      opacity: pt.opacity,
    })),
    {
      duration: 480,
      easing: "linear",
      fill: "forwards",
    },
  );

  const cleanup = () => {
    badge.remove();
    if (targetEl && typeof targetEl.animate === "function") {
      const durationMs = 520;
      const samples = springSamples({ stiffness: 320, damping: 13, mass: 1, durationMs, steps: 52 });
      targetEl.animate(
        samples.map((p) => {
          const s = 1 + (p - 1) * 0.45 + Math.sin(Math.min(1, p) * Math.PI) * 0.14;
          return { transform: `scale(${s.toFixed(4)})` };
        }),
        { duration: durationMs, easing: "linear" },
      );
    }
  };
  anim.addEventListener("finish", cleanup, { once: true });
  anim.addEventListener("cancel", () => badge.remove(), { once: true });
}

export interface FlipSnapshot {
  rects: Map<string, RectLike>;
  scaleKeys: Set<string>;
}

/** Captures bounding boxes of all [data-flip-id] elements inside a container before layout switches. */
export function captureFlipSnapshot(container: HTMLElement | null): FlipSnapshot | null {
  if (!container || prefersReducedMotion()) return null;
  const rects = new Map<string, RectLike>();
  const scaleKeys = new Set<string>();
  const nodes = container.querySelectorAll<HTMLElement>("[data-flip-id]");

  for (const el of nodes) {
    const id = el.dataset.flipId;
    if (!id) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    rects.set(id, { left: r.left, top: r.top, width: r.width, height: r.height });
    if (el.dataset.flipScale !== "false") scaleKeys.add(id);
  }
  return rects.size ? { rects, scaleKeys } : null;
}

/**
 * Plays a smooth FLIP bouncing-spring morph from captured `snapshot` rectangles
 * into the current layout of all matching [data-flip-id] elements.
 */
export function playFlipMorph(container: HTMLElement | null, snapshot: FlipSnapshot | null): Animation[] {
  if (!container || !snapshot || prefersReducedMotion()) return [];
  const vh = window.innerHeight;
  const margin = 220;
  const durationMs = 580;
  const steps = 58;
  const samples = springSamples({ stiffness: 205, damping: 15.5, mass: 1, durationMs, steps });
  const animations: Animation[] = [];
  const nodes = container.querySelectorAll<HTMLElement>("[data-flip-id]");
  let visibleIndex = 0;

  for (const el of nodes) {
    const id = el.dataset.flipId;
    if (!id || typeof el.animate !== "function") continue;
    const first = snapshot.rects.get(id);
    if (!first) continue;

    const last = el.getBoundingClientRect();
    if (last.width <= 0 || last.height <= 0) continue;

    // Only animate items that start or end near the visible viewport to keep 60-120fps locked.
    const inView =
      (first.top + first.height >= -margin && first.top <= vh + margin) ||
      (last.top + last.height >= -margin && last.top <= vh + margin);
    if (!inView) continue;

    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const allowScale = snapshot.scaleKeys.has(id) && el.dataset.flipScale !== "false";
    const sx = allowScale ? first.width / last.width : 1;
    const sy = allowScale ? first.height / last.height : 1;

    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) {
      continue;
    }

    const delay = Math.min(72, visibleIndex * 9);
    visibleIndex += 1;

    el.style.transformOrigin = "0 0";
    el.style.willChange = "transform, opacity";

    const keyframes: Keyframe[] = samples.map((p, idx) => {
      const tx = dx * (1 - p);
      const ty = dy * (1 - p);
      if (!allowScale) {
        return {
          transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`,
        };
      }
      const curSx = Math.max(0.25, sx + (1 - sx) * p);
      const curSy = Math.max(0.25, sy + (1 - sy) * p);
      return {
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${curSx.toFixed(4)}, ${curSy.toFixed(4)})`,
        opacity: idx < 8 ? Number((0.76 + (idx / 8) * 0.24).toFixed(3)) : 1,
      };
    });

    const anim = el.animate(keyframes, {
      duration: durationMs,
      delay,
      easing: "linear",
      fill: "backwards",
    });

    const cleanup = () => {
      el.style.transformOrigin = "";
      el.style.willChange = "";
    };
    anim.addEventListener("finish", cleanup, { once: true });
    anim.addEventListener("cancel", cleanup, { once: true });
    animations.push(anim);
  }

  return animations;
}

/**
 * Plays a directional bouncing-spring tab transition with subtle sub-header parallax
 * and lightweight stagger on visible sections/cards.
 * Never transforms the outer fixed/sticky ancestors so sticky headers & fixed bars stay intact.
 */
export function animateTabEnter(container: HTMLElement | null, dir: -1 | 1): Animation[] {
  if (!container || prefersReducedMotion()) return [];

  const animations: Animation[] = [];
  const subheader = container.querySelector<HTMLElement>("[data-tab-subheader]");
  const body = container.querySelector<HTMLElement>("[data-tab-body]");
  const aside = container.querySelector<HTMLElement>("[data-tab-aside]");

  const runBounceSlide = (
    el: HTMLElement,
    distancePx: number,
    options: { stiffness: number; damping: number; durationMs: number; delay?: number; scaleFrom?: number; opacityFrom?: number },
  ) => {
    if (typeof el.animate !== "function") return;
    const { stiffness, damping, durationMs, delay = 0, scaleFrom = 1, opacityFrom = 0 } = options;
    const steps = Math.max(40, Math.round(durationMs / 10));
    const samples = springSamples({ stiffness, damping, mass: 1, durationMs, steps });

    el.style.willChange = "transform, opacity";
    const fadeFrames = Math.max(12, Math.round(steps * 0.22));
    const keyframes: Keyframe[] = samples.map((p, idx) => {
      const tx = distancePx * (1 - p);
      const scale = scaleFrom === 1 ? 1 : scaleFrom + (1 - scaleFrom) * Math.min(1.02, p);
      const opacity = idx < fadeFrames ? opacityFrom + (1 - opacityFrom) * (idx / fadeFrames) : 1;
      return {
        transform:
          scaleFrom === 1
            ? `translate3d(${tx.toFixed(2)}px, 0, 0)`
            : `translate3d(${tx.toFixed(2)}px, 0, 0) scale(${scale.toFixed(4)})`,
        opacity: Number(opacity.toFixed(3)),
      };
    });

    const anim = el.animate(keyframes, {
      duration: durationMs,
      delay,
      easing: "linear",
      fill: "backwards",
    });
    const cleanup = () => {
      el.style.willChange = "";
    };
    anim.addEventListener("finish", cleanup, { once: true });
    anim.addEventListener("cancel", cleanup, { once: true });
    animations.push(anim);
  };

  // Layer 1: Parchment sub-header glides slightly ahead (shallow parallax).
  if (subheader) {
    runBounceSlide(subheader, dir * 42, {
      stiffness: 135,
      damping: 13.5,
      durationMs: 760,
      opacityFrom: 0.35,
    });
  }

  // Layer 2: Main body enters deeper with unhurried bouncing spring & gentle scale settle.
  if (body) {
    runBounceSlide(body, dir * 76, {
      stiffness: 115,
      damping: 12.5,
      durationMs: 840,
      delay: 30,
      scaleFrom: 0.98,
      opacityFrom: 0,
    });

    // Layer 3: Visible sections/cards trail smoothly in a soft staggered wave.
    const vh = window.innerHeight;
    const candidates = Array.from(body.querySelectorAll<HTMLElement>("section, [data-tab-card]")).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top < vh + 120 && r.bottom > -40;
    });
    candidates.slice(0, 6).forEach((el, idx) => {
      runBounceSlide(el, dir * 28, {
        stiffness: 110,
        damping: 12.5,
        durationMs: 820,
        delay: 55 + idx * 55,
        opacityFrom: 0.45,
      });
    });
  }

  // Optional tablet sidebar trails softly behind.
  if (aside) {
    const r = aside.getBoundingClientRect();
    if (r.width > 0) {
      runBounceSlide(aside, dir * 56, {
        stiffness: 115,
        damping: 12.5,
        durationMs: 840,
        delay: 75,
        opacityFrom: 0.2,
      });
    }
  }

  // Fallback if a tab has neither subheader nor body markers.
  if (!subheader && !body) {
    runBounceSlide(container, dir * 72, {
      stiffness: 115,
      damping: 12.5,
      durationMs: 820,
      opacityFrom: 0,
    });
  }

  return animations;
}
