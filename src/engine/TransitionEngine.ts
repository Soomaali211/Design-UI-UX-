import {
  OverlayPositionType,
  PrototypeEasingType,
  PrototypeOverlayConfig,
  PrototypeTransitionConfig,
  PrototypeTransitionDirection,
  SpringConfig,
} from '../types/studio';

export const DEFAULT_SPRING: SpringConfig = {
  stiffness: 320,
  damping: 28,
  mass: 1,
};

export function normalizeTransition(
  config?: Partial<PrototypeTransitionConfig>
): PrototypeTransitionConfig {
  const type = config?.type || 'instant';
  const durationMs =
    type === 'instant'
      ? 0
      : Math.max(0, Math.min(5000, Math.round(config?.durationMs ?? 280)));
  return {
    type,
    direction: config?.direction || 'left',
    durationMs,
    delayMs: Math.max(0, Math.min(10000, Math.round(config?.delayMs ?? 0))),
    easing: config?.easing || 'ease_out',
    spring: config?.easing === 'spring' ? { ...DEFAULT_SPRING, ...(config.spring || {}) } : undefined,
  };
}

/** Compute an estimated settling duration in ms from a spring's physical parameters. */
export function estimateSpringDurationMs(spring?: SpringConfig): number {
  const s = { ...DEFAULT_SPRING, ...(spring || {}) };
  const stiffness = Math.max(20, Math.min(2000, s.stiffness));
  const damping = Math.max(2, Math.min(200, s.damping));
  const mass = Math.max(0.1, Math.min(20, s.mass));
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta <= 0.05) return 900;
  const settleSec = Math.min(1.6, Math.max(0.18, 4.0 / (zeta * Math.min(omega, 40))));
  return Math.round(settleSec * 1000);
}

/** Translate a easing curve or spring config into a smooth compositor-safe CSS timing function. */
export function easingToCss(easing: PrototypeEasingType, spring?: SpringConfig): string {
  switch (easing) {
    case 'linear':
      return 'linear';
    case 'ease':
      return 'ease';
    case 'ease_in':
      return 'cubic-bezier(0.4, 0, 1, 1)';
    case 'ease_out':
      return 'cubic-bezier(0.16, 1, 0.3, 1)';
    case 'ease_in_out':
      return 'cubic-bezier(0.4, 0, 0.2, 1)';
    case 'spring': {
      const s = { ...DEFAULT_SPRING, ...(spring || {}) };
      const zeta = s.damping / (2 * Math.sqrt(Math.max(1, s.stiffness) * Math.max(0.1, s.mass)));
      // Bouncy spring vs critically damped spring curve approximation
      return zeta < 0.72
        ? 'cubic-bezier(0.34, 1.42, 0.64, 1)'
        : 'cubic-bezier(0.22, 1, 0.36, 1)';
    }
  }
}

export function invertDirection(dir: PrototypeTransitionDirection = 'left'): PrototypeTransitionDirection {
  switch (dir) {
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    case 'top':
      return 'bottom';
    case 'bottom':
      return 'top';
  }
}

function directionToOffset(dir: PrototypeTransitionDirection, distance = '100%'): string {
  switch (dir) {
    case 'left':
      return `translate3d(${distance}, 0, 0)`;
    case 'right':
      return `translate3d(-${distance}, 0, 0)`;
    case 'top':
      return `translate3d(0, ${distance}, 0)`;
    case 'bottom':
      return `translate3d(0, -${distance}, 0)`;
  }
}

export interface TransitionAnimationPlan {
  enterKeyframes: Keyframe[];
  exitKeyframes: Keyframe[];
  durationMs: number;
  delayMs: number;
  easing: string;
  useSmartAnimate: boolean;
  overlayNewOnTop: boolean;
}

/** Build compositor-only (transform + opacity) Web Animations plans for entering and exiting screens. */
export function buildTransitionPlan(
  rawConfig?: Partial<PrototypeTransitionConfig>,
  isBack = false
): TransitionAnimationPlan {
  const cfg = normalizeTransition(rawConfig);
  const dir = isBack ? invertDirection(cfg.direction || 'left') : cfg.direction || 'left';
  const durationMs =
    cfg.type === 'instant'
      ? 0
      : cfg.easing === 'spring'
      ? Math.max(cfg.durationMs || 0, estimateSpringDurationMs(cfg.spring))
      : cfg.durationMs;
  const delayMs = cfg.delayMs || 0;
  const easing = easingToCss(cfg.easing, cfg.spring);

  switch (cfg.type) {
    case 'instant':
      return {
        enterKeyframes: [{ opacity: 1 }],
        exitKeyframes: [{ opacity: 0 }],
        durationMs: 0,
        delayMs: 0,
        easing: 'linear',
        useSmartAnimate: false,
        overlayNewOnTop: true,
      };
    case 'dissolve':
      return {
        enterKeyframes: [{ opacity: 0 }, { opacity: 1 }],
        exitKeyframes: [{ opacity: 1 }, { opacity: 0 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: false,
        overlayNewOnTop: true,
      };
    case 'smart_animate':
      return {
        enterKeyframes: [{ opacity: 0.92 }, { opacity: 1 }],
        exitKeyframes: [{ opacity: 1 }, { opacity: 0 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: true,
        overlayNewOnTop: true,
      };
    case 'move_in':
      return {
        enterKeyframes: [{ transform: directionToOffset(dir), opacity: 1 }, { transform: 'translate3d(0,0,0)', opacity: 1 }],
        exitKeyframes: [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: 'translate3d(0,0,0)', opacity: 0.92 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: false,
        overlayNewOnTop: true,
      };
    case 'move_out':
      return {
        enterKeyframes: [{ transform: 'scale(0.98)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 1 }],
        exitKeyframes: [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: directionToOffset(invertDirection(dir)), opacity: 1 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: false,
        overlayNewOnTop: false,
      };
    case 'slide_in':
      return {
        enterKeyframes: [{ transform: directionToOffset(dir), opacity: 0.96 }, { transform: 'translate3d(0,0,0)', opacity: 1 }],
        exitKeyframes: [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: directionToOffset(invertDirection(dir), '28%'), opacity: 0.85 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: false,
        overlayNewOnTop: true,
      };
    case 'slide_out':
      return {
        enterKeyframes: [{ transform: directionToOffset(dir, '24%'), opacity: 0.85 }, { transform: 'translate3d(0,0,0)', opacity: 1 }],
        exitKeyframes: [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: directionToOffset(invertDirection(dir)), opacity: 0.95 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: false,
        overlayNewOnTop: false,
      };
    case 'push':
      return {
        enterKeyframes: [{ transform: directionToOffset(dir), opacity: 1 }, { transform: 'translate3d(0,0,0)', opacity: 1 }],
        exitKeyframes: [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: directionToOffset(invertDirection(dir)), opacity: 1 }],
        durationMs,
        delayMs,
        easing,
        useSmartAnimate: false,
        overlayNewOnTop: true,
      };
  }
}

export interface OverlayPresentationSpec {
  containerAlignClass: string;
  enterKeyframes: Keyframe[];
  panelWidthClass: string;
  backdropColor: string;
  backdropOpacity: number;
}

export function getOverlayPresentation(config?: Partial<PrototypeOverlayConfig>): OverlayPresentationSpec {
  const position: OverlayPositionType = config?.position || 'center';
  const backdropColor = config?.backdropColor || '#0F172A';
  const backdropOpacity = Math.max(0, Math.min(0.9, config?.backdropOpacity ?? 0.45));

  switch (position) {
    case 'bottom':
    case 'bottom_sheet':
      return {
        containerAlignClass: 'items-end justify-center p-0',
        enterKeyframes: [
          { transform: 'translate3d(0, 100%, 0)', opacity: 0.9 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        ],
        panelWidthClass: 'w-full max-w-full rounded-t-2xl',
        backdropColor,
        backdropOpacity,
      };
    case 'top':
    case 'top_sheet':
      return {
        containerAlignClass: 'items-start justify-center p-0',
        enterKeyframes: [
          { transform: 'translate3d(0, -100%, 0)', opacity: 0.9 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        ],
        panelWidthClass: 'w-full max-w-full rounded-b-2xl',
        backdropColor,
        backdropOpacity,
      };
    case 'left':
    case 'left_drawer':
      return {
        containerAlignClass: 'items-stretch justify-start p-0',
        enterKeyframes: [
          { transform: 'translate3d(-100%, 0, 0)', opacity: 0.95 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        ],
        panelWidthClass: 'h-full w-[82%] max-w-[360px] rounded-r-2xl',
        backdropColor,
        backdropOpacity,
      };
    case 'right':
    case 'right_drawer':
      return {
        containerAlignClass: 'items-stretch justify-end p-0',
        enterKeyframes: [
          { transform: 'translate3d(100%, 0, 0)', opacity: 0.95 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        ],
        panelWidthClass: 'h-full w-[82%] max-w-[360px] rounded-l-2xl',
        backdropColor,
        backdropOpacity,
      };
    case 'center':
    default:
      return {
        containerAlignClass: 'items-center justify-center p-4',
        enterKeyframes: [
          { transform: 'scale(0.94)', opacity: 0 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        panelWidthClass: 'w-full max-w-[440px] rounded-2xl',
        backdropColor,
        backdropOpacity,
      };
  }
}

export interface SmartAnimateRect {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
}

export interface SmartAnimateDelta {
  key: string;
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  fromOpacity: number;
  toOpacity: number;
}

/** Compute FLIP inverse deltas for elements sharing the same layer name/key across two screens. */
export function computeSmartAnimateDeltas(
  beforeRects: Record<string, SmartAnimateRect>,
  afterRects: Record<string, SmartAnimateRect>
): SmartAnimateDelta[] {
  const deltas: SmartAnimateDelta[] = [];
  for (const [key, after] of Object.entries(afterRects)) {
    const before = beforeRects[key];
    if (!before || after.width <= 0 || after.height <= 0) continue;
    const dx = before.x - after.x;
    const dy = before.y - after.y;
    const scaleX = before.width / after.width;
    const scaleY = before.height / after.height;
    const fromOpacity = before.opacity ?? 1;
    const toOpacity = after.opacity ?? 1;
    if (
      Math.abs(dx) < 0.5 &&
      Math.abs(dy) < 0.5 &&
      Math.abs(scaleX - 1) < 0.01 &&
      Math.abs(scaleY - 1) < 0.01 &&
      Math.abs(fromOpacity - toOpacity) < 0.01
    ) {
      continue;
    }
    deltas.push({ key, dx, dy, scaleX, scaleY, fromOpacity, toOpacity });
  }
  return deltas;
}
