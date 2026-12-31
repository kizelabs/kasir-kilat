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

/** Simulates a damped harmonic oscillator from 0 to 1 over real durationMs, returning normalized progress samples. */
export function springSamples({
  stiffness = 180,
  damping = 19,
  mass = 1,
  durationMs = 560,
  steps = 56,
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
  const isWideRow = Boolean(origin && origin.width >= box.width * 0.65);
  const startScaleX = isWideRow ? Math.min(0.96, Math.max(0.75, origin!.width / Math.max(1, box.width))) : 0.08;
  const startScaleY = isWideRow ? Math.min(0.45, Math.max(0.12, origin!.height / Math.max(1, box.height))) : 0.14;

  return { dx, dy, neckLeft, neckRight, fromBelow, skew, isWideRow, startScaleX, startScaleY };
}

function clipFunnel(fromBelow: boolean, neckLeft: number, neckRight: number, pinch: number) {
  const l = (neckLeft * pinch).toFixed(1);
  const r = (100 - (100 - neckRight) * pinch).toFixed(1);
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

  const { dx, dy, neckLeft, neckRight, fromBelow, skew, isWideRow, startScaleX, startScaleY } = getGenieDeltas(popup, origin);
  const fullClip = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";

  if (isWideRow) {
    return popup.animate(
      [
        {
          opacity: 0.25,
          transform: `${baseTranslate} translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${startScaleX.toFixed(3)}, ${startScaleY.toFixed(3)})`,
          offset: 0,
        },
        {
          opacity: 0.94,
          transform: `${baseTranslate} translate3d(${(dx * 0.18).toFixed(1)}px, ${(dy * 0.18).toFixed(1)}px, 0) scale(0.985, 0.92)`,
          offset: 0.45,
        },
        {
          opacity: 1,
          transform: `${baseTranslate} translate3d(0px, ${(dy * -0.015).toFixed(1)}px, 0) scale(1.012, 1.015)`,
          offset: 0.78,
        },
        {
          opacity: 1,
          transform: `${baseTranslate} translate3d(0px, 0px, 0) scale(1, 1)`,
          offset: 1,
        },
      ],
      {
        duration: 420,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "backwards",
      },
    );
  }

  return popup.animate(
    [
      {
        opacity: 0,
        transform: `${baseTranslate} perspective(900px) translate3d(${dx}px, ${dy}px, 0) scale(0.08, 0.14) skewX(${skew}deg)`,
        clipPath: clipFunnel(fromBelow, neckLeft, neckRight, 1),
        offset: 0,
      },
      {
        opacity: 0.78,
        transform: `${baseTranslate} perspective(900px) translate3d(${(dx * 0.42).toFixed(1)}px, ${(dy * 0.34).toFixed(1)}px, 0) scale(0.46, 0.86) skewX(${(skew * 0.55).toFixed(2)}deg)`,
        clipPath: clipFunnel(fromBelow, neckLeft, neckRight, 0.72),
        offset: 0.34,
      },
      {
        opacity: 1,
        transform: `${baseTranslate} perspective(900px) translate3d(${(dx * 0.04).toFixed(1)}px, ${(dy * -0.02).toFixed(1)}px, 0) scale(1.025, 1.015) skewX(0deg)`,
        clipPath: fullClip,
        offset: 0.76,
      },
      {
        opacity: 1,
        transform: `${baseTranslate} perspective(900px) translate3d(0px, 0px, 0) scale(0.996, 0.998) skewX(0deg)`,
        clipPath: fullClip,
        offset: 0.9,
      },
      {
        opacity: 1,
        transform: `${baseTranslate} perspective(900px) translate3d(0px, 0px, 0) scale(1, 1) skewX(0deg)`,
        clipPath: fullClip,
        offset: 1,
      },
    ],
    {
      duration: 420,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "backwards",
    },
  );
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

  const { dx, dy, neckLeft, neckRight, fromBelow, skew, isWideRow, startScaleX, startScaleY } = getGenieDeltas(popup, origin);
  const fullClip = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";

  if (isWideRow) {
    return popup.animate(
      [
        {
          opacity: 1,
          transform: `${baseTranslate} translate3d(0px, 0px, 0) scale(1, 1)`,
          offset: 0,
        },
        {
          opacity: 0.9,
          transform: `${baseTranslate} translate3d(${(dx * 0.35).toFixed(1)}px, ${(dy * 0.35).toFixed(1)}px, 0) scale(0.96, 0.62)`,
          offset: 0.45,
        },
        {
          opacity: 0,
          transform: `${baseTranslate} translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${startScaleX.toFixed(3)}, ${startScaleY.toFixed(3)})`,
          offset: 1,
        },
      ],
      {
        duration: 300,
        easing: "cubic-bezier(0.36, 0, 0.66, 1)",
        fill: "forwards",
      },
    );
  }

  return popup.animate(
    [
      {
        opacity: 1,
        transform: `${baseTranslate} perspective(900px) translate3d(0px, 0px, 0) scale(1, 1) skewX(0deg)`,
        clipPath: fullClip,
        offset: 0,
      },
      {
        opacity: 0.96,
        transform: `${baseTranslate} perspective(900px) translate3d(${(dx * 0.14).toFixed(1)}px, ${(dy * 0.1).toFixed(1)}px, 0) scale(0.76, 0.97) skewX(${(skew * 0.35).toFixed(2)}deg)`,
        clipPath: clipFunnel(fromBelow, neckLeft, neckRight, 0.58),
        offset: 0.3,
      },
      {
        opacity: 0.72,
        transform: `${baseTranslate} perspective(900px) translate3d(${(dx * 0.58).toFixed(1)}px, ${(dy * 0.52).toFixed(1)}px, 0) scale(0.32, 0.68) skewX(${(skew * 0.8).toFixed(2)}deg)`,
        clipPath: clipFunnel(fromBelow, neckLeft, neckRight, 0.92),
        offset: 0.68,
      },
      {
        opacity: 0,
        transform: `${baseTranslate} perspective(900px) translate3d(${dx}px, ${dy}px, 0) scale(0.06, 0.1) skewX(${skew}deg)`,
        clipPath: clipFunnel(fromBelow, neckLeft, neckRight, 1),
        offset: 1,
      },
    ],
    {
      duration: 340,
      easing: "cubic-bezier(0.36, 0, 0.66, 1)",
      fill: "forwards",
    },
  );
}

export function animateSheetOpenSpring(popup: HTMLElement): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
  }

  const durationMs = 500;
  const samples = springSamples({ stiffness: 200, damping: 21, mass: 1, durationMs, steps: 50 });
  const height = Math.max(260, popup.getBoundingClientRect().height);
  const keyframes: Keyframe[] = samples.map((p, idx) => {
    const y = (1 - p) * height;
    return {
      transform: `translate3d(0, ${y.toFixed(2)}px, 0)`,
      opacity: Math.min(1, 0.35 + (idx / 8) * 0.65),
    };
  });

  return popup.animate(keyframes, {
    duration: durationMs,
    easing: "linear",
    fill: "backwards",
  });
}

export function animateSheetCloseSpring(popup: HTMLElement): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: "ease-in", fill: "forwards" });
  }

  const height = Math.max(260, popup.getBoundingClientRect().height);
  // Subtle spring recoil upward (-10px) then crisp spring drop off the bottom edge.
  return popup.animate(
    [
      { transform: "translate3d(0, 0px, 0)", opacity: 1, offset: 0 },
      { transform: "translate3d(0, -10px, 0)", opacity: 1, offset: 0.16 },
      { transform: `translate3d(0, ${(height * 0.36).toFixed(1)}px, 0)`, opacity: 0.92, offset: 0.52 },
      { transform: `translate3d(0, ${(height + 28).toFixed(1)}px, 0)`, opacity: 0.25, offset: 1 },
    ],
    {
      duration: 320,
      easing: "cubic-bezier(0.32, 0.08, 0.24, 1)",
      fill: "forwards",
    },
  );
}

export function animateHandoffOut(popup: HTMLElement, baseTranslate: string): Animation | null {
  if (typeof popup.animate !== "function") return null;
  if (prefersReducedMotion()) {
    return popup.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: "forwards" });
  }

  return popup.animate(
    [
      { transform: `${baseTranslate} translate3d(0px, 0px, 0) scale(1)`, opacity: 1 },
      { transform: `${baseTranslate} translate3d(-44px, 0px, 0) scale(0.95)`, opacity: 0 },
    ],
    {
      duration: 180,
      easing: "cubic-bezier(0.4, 0, 1, 1)",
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

  const durationMs = 500;
  const samples = springSamples({ stiffness: 185, damping: 20, mass: 1, durationMs, steps: 50 });
  const animateHeight = prevHeight > 40 && targetHeight > 40 && Math.abs(prevHeight - targetHeight) > 2;
  const keyframes: Keyframe[] = samples.map((p, idx) => {
    const x = (1 - p) * 52;
    const scale = 0.96 + p * 0.04;
    const frame: Keyframe = {
      transform: `${baseTranslate} translate3d(${x.toFixed(2)}px, 0px, 0) scale(${scale.toFixed(4)})`,
      opacity: Math.min(1, idx / 7),
    };
    if (animateHeight) {
      const h = prevHeight + (targetHeight - prevHeight) * p;
      frame.height = `${Math.max(48, h).toFixed(1)}px`;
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

  const durationMs = Math.min(620, Math.max(480, Math.round(460 + delta * 0.4)));
  const steps = Math.max(48, Math.round(durationMs / 10));
  const samples = springSamples({ stiffness: 165, damping: 18, mass: 1, durationMs, steps });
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
  steps = 22,
): { x: number; y: number; scale: number; opacity: number }[] {
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const lift = Math.min(130, Math.max(48, dist * 0.3));
  const cx = (start.x + end.x) / 2;
  const cy = Math.min(start.y, end.y) - lift;
  const points: { x: number; y: number; scale: number; opacity: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const raw = i / steps;
    // Smooth acceleration into the cart target
    const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
    const inv = 1 - t;
    const x = inv * inv * start.x + 2 * inv * t * cx + t * t * end.x;
    const y = inv * inv * start.y + 2 * inv * t * cy + t * t * end.y;
    const scale = raw < 0.35 ? 0.85 + (raw / 0.35) * 0.3 : 1.15 - ((raw - 0.35) / 0.65) * 0.65;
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
    // If the mobile sticky bar is still sliding up from off-screen, aim at its final resting y.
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
  );

  const anim = badge.animate(
    points.map((pt) => ({
      transform: `translate3d(${pt.x}px, ${pt.y}px, 0) scale(${pt.scale})`,
      opacity: pt.opacity,
    })),
    {
      duration: 460,
      easing: "linear",
      fill: "forwards",
    },
  );

  const cleanup = () => {
    badge.remove();
    if (targetEl && typeof targetEl.animate === "function") {
      const samples = springSamples({ stiffness: 420, damping: 18, mass: 1, steps: 20 });
      targetEl.animate(
        samples.map((p) => {
          const boost = Math.sin(Math.min(1, p) * Math.PI) * 0.16;
          const s = 1 + boost + (p - 1) * 0.12;
          return { transform: `scale(${s.toFixed(4)})` };
        }),
        { duration: 320, easing: "linear" },
      );
    }
  };
  anim.onfinish = cleanup;
  anim.oncancel = () => badge.remove();
}
