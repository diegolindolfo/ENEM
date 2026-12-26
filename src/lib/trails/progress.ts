import { track } from '../analytics';
import type { Trail } from './data';

export interface TrailsProgressState {
  version: 1;
  completed: Record<string, string[]>;
}

const DEFAULT_STATE: TrailsProgressState = {
  version: 1,
  completed: {},
};

export function getTrailProgressStorageKey(uid?: string | null): string {
  const safeUid = typeof uid === 'string' && uid.trim() ? uid.trim() : 'anon';
  return `enem_trails_${safeUid}`;
}

function resolveStorage(explicit?: Storage | null): Storage | null {
  if (explicit !== undefined) return explicit;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeState(raw: unknown): TrailsProgressState {
  if (!raw || typeof raw !== 'object') {
    return { version: 1, completed: {} };
  }
  const obj = raw as { version?: unknown; completed?: unknown };
  if (obj.version !== 1 || !obj.completed || typeof obj.completed !== 'object') {
    return { version: 1, completed: {} };
  }
  const cleaned: Record<string, string[]> = {};
  for (const [trailId, steps] of Object.entries(obj.completed as Record<string, unknown>)) {
    if (!Array.isArray(steps)) continue;
    const uniqueSteps = Array.from(
      new Set(steps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0))
    );
    if (uniqueSteps.length > 0) {
      cleaned[trailId] = uniqueSteps;
    }
  }
  return { version: 1, completed: cleaned };
}

export function mergeTrailsProgress(
  a: TrailsProgressState,
  b: TrailsProgressState
): TrailsProgressState {
  const safeA = sanitizeState(a);
  const safeB = sanitizeState(b);
  const mergedCompleted: Record<string, string[]> = {};
  const allTrailIds = new Set([
    ...Object.keys(safeA.completed),
    ...Object.keys(safeB.completed),
  ]);

  for (const trailId of allTrailIds) {
    const mergedSteps = Array.from(
      new Set([
        ...(safeA.completed[trailId] || []),
        ...(safeB.completed[trailId] || []),
      ])
    );
    if (mergedSteps.length > 0) {
      mergedCompleted[trailId] = mergedSteps;
    }
  }

  return {
    version: 1,
    completed: mergedCompleted,
  };
}

/**
 * Carrega o progresso das trilhas do localStorage.
 * Sincronizado com Firestore via src/lib/learningSync.ts.
 */
export function loadTrailsProgress(
  uid?: string | null,
  storage?: Storage | null
): TrailsProgressState {
  const store = resolveStorage(storage);
  if (!store) return { ...DEFAULT_STATE, completed: {} };
  try {
    const raw = store.getItem(getTrailProgressStorageKey(uid));
    if (!raw) return { ...DEFAULT_STATE, completed: {} };
    return sanitizeState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STATE, completed: {} };
  }
}

export function saveTrailsProgress(
  uid: string | null | undefined,
  state: TrailsProgressState,
  storage?: Storage | null
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(getTrailProgressStorageKey(uid), JSON.stringify(sanitizeState(state)));
  } catch {
    // Ignora falhas de quota ou modo privado
  }
}

export function isStepCompleted(
  state: TrailsProgressState,
  trailId: string,
  stepId: string
): boolean {
  return Boolean(state.completed[trailId]?.includes(stepId));
}

export function markStepCompleted(
  uid: string | null | undefined,
  trailId: string,
  stepId: string,
  storage?: Storage | null
): TrailsProgressState {
  const current = loadTrailsProgress(uid, storage);
  if (isStepCompleted(current, trailId, stepId)) {
    return current;
  }
  const next: TrailsProgressState = {
    version: 1,
    completed: {
      ...current.completed,
      [trailId]: [...(current.completed[trailId] || []), stepId],
    },
  };
  saveTrailsProgress(uid, next, storage);
  track('trail_step_completed', { trail: trailId, step: stepId });
  return next;
}

export function toggleStepCompleted(
  uid: string | null | undefined,
  trailId: string,
  stepId: string,
  storage?: Storage | null
): { state: TrailsProgressState; completed: boolean } {
  const current = loadTrailsProgress(uid, storage);
  const existing = current.completed[trailId] || [];
  const alreadyDone = existing.includes(stepId);

  if (alreadyDone) {
    const filtered = existing.filter((id) => id !== stepId);
    const nextCompleted = { ...current.completed };
    if (filtered.length > 0) {
      nextCompleted[trailId] = filtered;
    } else {
      delete nextCompleted[trailId];
    }
    const next: TrailsProgressState = { version: 1, completed: nextCompleted };
    saveTrailsProgress(uid, next, storage);
    return { state: next, completed: false };
  }

  const next = markStepCompleted(uid, trailId, stepId, storage);
  return { state: next, completed: true };
}

export function getTrailCompletionStats(state: TrailsProgressState, trail: Trail): {
  completedCount: number;
  totalCount: number;
  percent: number;
  isDone: boolean;
  nextStepId: string | null;
} {
  const doneSet = new Set(state.completed[trail.id] || []);
  const totalCount = trail.steps.length;
  const completedCount = trail.steps.filter((s) => doneSet.has(s.id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const nextStep = trail.steps.find((s) => !doneSet.has(s.id)) || null;
  return {
    completedCount,
    totalCount,
    percent,
    isDone: totalCount > 0 && completedCount === totalCount,
    nextStepId: nextStep ? nextStep.id : null,
  };
}

export function getOverallTrailsStats(
  state: TrailsProgressState,
  trails: readonly Trail[]
): {
  completedSteps: number;
  totalSteps: number;
  percent: number;
} {
  let completedSteps = 0;
  let totalSteps = 0;
  for (const trail of trails) {
    const stats = getTrailCompletionStats(state, trail);
    completedSteps += stats.completedCount;
    totalSteps += stats.totalCount;
  }
  return {
    completedSteps,
    totalSteps,
    percent: totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0,
  };
}
