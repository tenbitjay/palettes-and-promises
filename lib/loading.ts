"use client";

/**
 * What the opening screen needs before it is shown, and how much each part weighs in the preloader's
 * percentage. Parts report themselves ready (or partly ready); the preloader adds them up.
 */
export type LoadKey = "fonts" | "window" | "photo" | "bloom" | "pics";

const WEIGHTS: Record<LoadKey, number> = { fonts: 10, window: 30, photo: 20, bloom: 25, pics: 15 };

const done = new Set<LoadKey>();
const partial: Partial<Record<LoadKey, number>> = {};
const subs = new Set<() => void>();

/** Set once the preloader has lifted: opening animations time themselves from revealedAt. */
export const loading = { revealed: false, revealedAt: 0 };

const emit = () => subs.forEach((f) => f());

export function markReady(k: LoadKey) {
  if (done.has(k)) return;
  done.add(k);
  emit();
}

export function markPartial(k: LoadKey, fraction: number) {
  partial[k] = Math.max(partial[k] ?? 0, Math.min(1, fraction));
  emit();
}

/** 0 → 1 across everything the opening screen needs. */
export function loadProgress() {
  let sum = 0;
  for (const k of Object.keys(WEIGHTS) as LoadKey[]) sum += WEIGHTS[k] * (done.has(k) ? 1 : (partial[k] ?? 0));
  return sum / 100;
}

export function onLoadChange(fn: () => void) {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

export function markRevealed() {
  if (loading.revealed) return;
  loading.revealed = true;
  loading.revealedAt = performance.now();
  emit();
}
