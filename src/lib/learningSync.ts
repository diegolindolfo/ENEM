import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  loadTrailsProgress,
  mergeTrailsProgress,
  saveTrailsProgress,
  type TrailsProgressState,
} from './trails/progress';

const REPERTOIRE_FAVORITES_STORAGE_KEY = 'enem_favorite_repertoires';
const LEGACY_STUDY_STORAGE_KEY = 'enem_study_completed_v1';

export interface RemoteLearningState {
  trails: TrailsProgressState;
  studyLessons: string[];
  repertoireFavorites: string[];
  updatedAt: string;
}

function getStudyStorageKey(uid: string): string {
  return `enem_study_completed_${uid}`;
}

function getLearningDocRef(uid: string) {
  return doc(db, 'users', uid, 'learning', 'state');
}

function uniqueStrings(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of values) {
    if (typeof item !== 'string' && typeof item !== 'number') continue;
    const normalized = String(item).trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function toStorageIds(ids: string[]): Array<number | string> {
  return ids.map((id) => (/^\d+$/.test(id) ? Number(id) : id));
}

function readLocalIdList(key: string): string[] {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return [];
    }
    const raw = globalThis.localStorage.getItem(key);
    if (!raw) return [];
    return uniqueStrings(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeLocalIdList(key: string, ids: string[]): void {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return;
    }
    globalThis.localStorage.setItem(key, JSON.stringify(toStorageIds(ids)));
  } catch {
    // Ignora falhas de quota ou modo privado
  }
}

function sanitizeTrailsState(raw: unknown): TrailsProgressState {
  if (!raw || typeof raw !== 'object') {
    return { version: 1, completed: {} };
  }
  return mergeTrailsProgress(raw as TrailsProgressState, { version: 1, completed: {} });
}

function hasExtraTrailProgress(
  merged: TrailsProgressState,
  remote: TrailsProgressState
): boolean {
  for (const [trailId, steps] of Object.entries(merged.completed)) {
    const remoteSet = new Set(remote.completed[trailId] || []);
    if (steps.some((stepId) => !remoteSet.has(stepId))) {
      return true;
    }
  }
  return false;
}

function hasExtraStrings(merged: string[], remote: string[]): boolean {
  const remoteSet = new Set(remote);
  return merged.some((id) => !remoteSet.has(id));
}

/**
 * Sincroniza trilhas, aulas concluídas e repertórios favoritados com o Firestore.
 * Faz merge (união sem duplicatas) com o localStorage para migração automática sem perdas.
 */
export async function syncLearningState(uid: string): Promise<RemoteLearningState | null> {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return null;

  try {
    const ref = getLearningDocRef(cleanUid);
    const snap = await getDoc(ref);
    const remoteData = snap.exists() ? (snap.data() as Partial<RemoteLearningState>) : {};

    const remoteTrails = sanitizeTrailsState(remoteData.trails);
    const remoteStudyLessons = uniqueStrings(remoteData.studyLessons);
    const remoteRepertoireFavorites = uniqueStrings(remoteData.repertoireFavorites);

    const localTrails = loadTrailsProgress(cleanUid);
    const localStudyLessons = uniqueStrings([
      ...readLocalIdList(getStudyStorageKey(cleanUid)),
      ...readLocalIdList(LEGACY_STUDY_STORAGE_KEY),
    ]);
    const localRepertoireFavorites = readLocalIdList(REPERTOIRE_FAVORITES_STORAGE_KEY);

    const mergedTrails = mergeTrailsProgress(remoteTrails, localTrails);
    const mergedStudyLessons = uniqueStrings([...remoteStudyLessons, ...localStudyLessons]);
    const mergedRepertoireFavorites = uniqueStrings([
      ...remoteRepertoireFavorites,
      ...localRepertoireFavorites,
    ]);

    saveTrailsProgress(cleanUid, mergedTrails);
    writeLocalIdList(getStudyStorageKey(cleanUid), mergedStudyLessons);
    writeLocalIdList(REPERTOIRE_FAVORITES_STORAGE_KEY, mergedRepertoireFavorites);

    const needsPush =
      hasExtraTrailProgress(mergedTrails, remoteTrails) ||
      hasExtraStrings(mergedStudyLessons, remoteStudyLessons) ||
      hasExtraStrings(mergedRepertoireFavorites, remoteRepertoireFavorites);

    const merged: RemoteLearningState = {
      trails: mergedTrails,
      studyLessons: mergedStudyLessons,
      repertoireFavorites: mergedRepertoireFavorites,
      updatedAt: needsPush
        ? new Date().toISOString()
        : typeof remoteData.updatedAt === 'string'
        ? remoteData.updatedAt
        : new Date().toISOString(),
    };

    if (needsPush) {
      await setDoc(ref, merged, { merge: true });
    }

    return merged;
  } catch {
    return null;
  }
}

export async function pushTrailsProgress(
  uid: string,
  state: TrailsProgressState
): Promise<void> {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return;
  try {
    await setDoc(
      getLearningDocRef(cleanUid),
      {
        trails: sanitizeTrailsState(state),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Fallback silencioso offline
  }
}

export async function pushStudyLessons(uid: string, lessonIds: string[]): Promise<void> {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return;
  try {
    await setDoc(
      getLearningDocRef(cleanUid),
      {
        studyLessons: uniqueStrings(lessonIds),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Fallback silencioso offline
  }
}

export async function pushRepertoireFavorites(
  uid: string,
  favoriteIds: string[]
): Promise<void> {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (!cleanUid) return;
  try {
    await setDoc(
      getLearningDocRef(cleanUid),
      {
        repertoireFavorites: uniqueStrings(favoriteIds),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Fallback silencioso offline
  }
}
