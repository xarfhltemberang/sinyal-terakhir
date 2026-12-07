// A tiny GSAP-style tween helper: to/from, duration, ease and onComplete, driven
// by the game's fixed-step loop. No library is vendored; the game ships only its
// own code, and every animation below is one of these tweens.

export const EASE_OUT = (t) => 1 - (1 - t) * (1 - t);
export const EASE_IN_OUT = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const EASE_LINEAR = (t) => t;

export function createTweens() {
  const active = [];
  function to(target, vars) {
    const duration = vars.duration ?? 0.4;
    const ease = vars.ease ?? EASE_OUT;
    const tween = {
      target,
      duration,
      ease,
      elapsed: 0,
      from: {},
      to: {},
      onComplete: vars.onComplete ?? null,
      done: false,
    };
    for (const key of Object.keys(vars)) {
      if (key === 'duration' || key === 'ease' || key === 'onComplete') continue;
      tween.from[key] = target[key];
      tween.to[key] = vars[key];
    }
    active.push(tween);
    return tween;
  }
  function step(dt) {
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const tween = active[i];
      tween.elapsed += dt;
      const t = Math.min(1, tween.elapsed / tween.duration);
      const e = tween.ease(t);
      for (const key of Object.keys(tween.to)) {
        tween.target[key] = tween.from[key] + (tween.to[key] - tween.from[key]) * e;
      }
      if (t >= 1) {
        tween.done = true;
        active.splice(i, 1);
        if (tween.onComplete) tween.onComplete();
      }
    }
  }
  function clear() {
    active.length = 0;
  }
  return { to, step, clear };
}
