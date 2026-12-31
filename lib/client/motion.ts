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
  const ratioX = Math.max(0.08, Math.min(0.92, (targetX - box.left) / Math.max(1, box.width)));
  const neckLeft = Math.max(4, Math.min(64, Math.round(ratioX * 100 - 18)));
  const neckRight = Math.min(96, Math.max(36, Math.round(ratioX * 100 + 18)));
  const fromBelow = dy >= 0;
  const skew = Math.max(-9, Math.min(9, (dx / Math.max(240, window.innerWidth)) * -14));

  return { dx, dy, neckLeft, neckRight, fromBelow, skew };
}

function clipFunnel(fromBelow: boolean, neckLeft: number, neckRight: number, pinch: number) {
  const clamped = Math.max(0, Math.min(1, pinch));
  const l = (neckLeft * clamped).toFixed(1);
  const r = (100 - (100 - neckRight) * clamped).toFixed(1);
  if (fromBelow) {
    return `polygon(0% 0%, 100% 0%, ${r}% 100%, ${l}% 100%)`;
  }
  return `polygon(${l}% 0%, ${r}% 0%, 100% 100%, 0% 100%)`;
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

  const { dx, dy, neckLeft, neckRight, fromBelow, skew } = getGenieDeltas(popup, origin);
  const durationMs = 560;
  const steps = 56;
  const bounce = springSamples({ stiffness: 220, damping: 15, mass: 1, durationMs, steps });
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = bounce[i];
    // Smooth position and genie funnel expansion coupled to bouncing spring settle.
    const posT = Math.min(1, Math.pow(t, 0.72) * 1.15);
    const invPos = 1 - Math.min(1, posT);
    const tx = dx * invPos * invPos;
    const ty = dy * invPos * invPos;

    // Height emerges ahead of width (classic genie lamp stretch), then both bounce gently into 1.0.
    const sx = Math.max(0.08, 0.08 + 0.92 * (t < 0.45 ? Math.pow(t / 0.45, 1.35) * 0.75 : 0.75 + (p - 0.75)));
    const sy = Math.max(0.14, 0.14 + 0.86 * p);
    const clampedSx = Math.min(1.06, sx);
    const clampedSy = Math.min(1.06, sy);
    const pinch = Math.max(0, 1 - Math.min(1, t / 0.48));
    const sk = skew * pinch;
    const opacity = Math.min(1, t * 4.5);

    keyframes.push({
      opacity: Number(opacity.toFixed(3)),
      transform: `${baseTranslate} perspective(900px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${clampedSx.toFixed(4)}, ${clampedSy.toFixed(4)}) skewX(${sk.toFixed(2)}deg)`,
      clipPath: clipFunnel(fromBelow, neckLeft, neckRight, pinch),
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

  const { dx, dy, neckLeft, neckRight, fromBelow, skew } = getGenieDeltas(popup, origin);
  const durationMs = 380;
  const steps = 38;
  const keyframes: Keyframe[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Brief elastic anticipation swell before smooth suction into the trigger button.
    const swell = t < 0.14 ? Math.sin((t / 0.14) * Math.PI) * 0.025 : 0;
    const moveT = t < 0.1 ? 0 : (t - 0.1) / 0.9;
    const easeIn = moveT * moveT * (2.2 - 1.2 * moveT);
    const tx = dx * easeIn;
    const ty = dy * easeIn;
    const pinch = Math.min(1, Math.pow(moveT, 0.72) * 1.15);
    const sx = Math.max(0.06, 1 + swell - 0.94 * Math.pow(moveT, 0.82));
    const sy = Math.max(0.1, 1 + swell - 0.9 * Math.pow(moveT, 1.35));
    const sk = skew * pinch;
    const opacity = moveT > 0.65 ? Math.max(0, 1 - (moveT - 0.65) / 0.35) : 1;

    keyframes.push({
      opacity: Number(opacity.toFixed(3)),
      transform: `${baseTranslate} perspective(900px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) skewX(${sk.toFixed(2)}deg)`,
      clipPath: clipFunnel(fromBelow, neckLeft, neckRight, pinch),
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
