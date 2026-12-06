import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

import { firebaseConfig } from './config.js';
import {
  createDefaultRoutineV2,
  createEmptyBlockLog,
  migrateLegacyRoutine
} from './migration.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let dbInstance;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (err) {
  dbInstance = getFirestore(app);
}
export const db = dbInstance;

// --- Auth Helpers ---

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function loginUser(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerAthlete(email, password, name) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const cleanName = (name || '').trim() || email.split('@')[0];
  await setDoc(doc(db, 'users', cred.user.uid), {
    email,
    name: cleanName,
    role: 'athlete',
    archived: false,
    gender: 'male',
    bodyweight: '',
    weightClass: '',
    createdAt: new Date().toISOString()
  });
  return cred;
}

export async function resetPassword(email) {
  return sendPasswordResetEmail(auth, email);
}

export async function logoutUser() {
  return signOut(auth);
}

// --- User Profile & Athletes ---

export async function fetchUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

export async function ensureAthleteUserDoc(user) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const initial = {
      email: user.email || '',
      name: (user.email || 'Atleta').split('@')[0],
      role: 'athlete',
      archived: false,
      gender: 'male',
      bodyweight: '',
      weightClass: '',
      createdAt: new Date().toISOString()
    };
    await setDoc(ref, initial);
    return { uid: user.uid, ...initial };
  }
  return { uid: user.uid, ...snap.data() };
}

export async function fetchAthletesList() {
  const querySnapshot = await getDocs(collection(db, 'users'));
  const list = [];
  querySnapshot.forEach((item) => {
    const data = item.data();
    if (data.role === 'athlete') {
      list.push({ uid: item.id, ...data });
    }
  });
  list.sort((a, b) => {
    if (Boolean(a.unreadFeedback) !== Boolean(b.unreadFeedback)) {
      return a.unreadFeedback ? -1 : 1;
    }
    return (a.name || a.email || '').localeCompare(b.name || b.email || '');
  });
  return list;
}

export async function updateAthleteProfile(uid, partial) {
  return setDoc(doc(db, 'users', uid), partial, { merge: true });
}

export async function archiveAthlete(uid, archived = true) {
  return setDoc(
    doc(db, 'users', uid),
    {
      archived: Boolean(archived),
      archivedAt: archived ? new Date().toISOString() : null
    },
    { merge: true }
  );
}

export async function markAthleteFeedback(uid, summary) {
  return setDoc(
    doc(db, 'users', uid),
    {
      unreadFeedback: true,
      lastFeedbackAt: new Date().toISOString(),
      lastFeedbackSummary: summary || 'Nuevo registro de entrenamiento'
    },
    { merge: true }
  );
}

export async function clearUnreadFeedback(uid) {
  return setDoc(
    doc(db, 'users', uid),
    { unreadFeedback: false },
    { merge: true }
  );
}

// --- Routine v2 Data & Transparent Legacy Migration ---

function cloneData(val) {
  return JSON.parse(JSON.stringify(val));
}

export async function loadAthleteRoutineIndex(uid, isCoach) {
  const routineRef = doc(db, 'routines', uid);
  const routineSnap = await getDoc(routineRef);

  // 1) Sin rutina previa -> inicializar v2
  if (!routineSnap.exists()) {
    const fresh = createDefaultRoutineV2();
    if (isCoach) {
      const firstId = fresh.meta.blockOrder[0];
      await setDoc(doc(db, 'routines', uid, 'blocks', firstId), fresh.blocksById[firstId]);
      await setDoc(routineRef, fresh.meta);
    }
    return fresh;
  }

  const raw = routineSnap.data();

  // 2) Ya está en v2
  if (raw && raw.schemaVersion === 2 && Array.isArray(raw.blockOrder) && raw.blockOrder.length > 0) {
    return {
      meta: raw,
      blocksById: {},
      logsById: {},
      wasMigrated: false
    };
  }

  // 3) Esquema v0 o v1 -> migrar en memoria sin perder un solo dato
  const migrated = migrateLegacyRoutine(raw);

  // Si entra el entrenador, persistir subcolecciones v2 (dejando campos legacy intactos como respaldo)
  if (isCoach) {
    for (const blockId of migrated.meta.blockOrder) {
      await setDoc(doc(db, 'routines', uid, 'blocks', blockId), migrated.blocksById[blockId]);
      const logRef = doc(db, 'routines', uid, 'logs', blockId);
      const existingLog = await getDoc(logRef);
      if (!existingLog.exists()) {
        await setDoc(logRef, migrated.logsById[blockId]);
      }
    }
    await setDoc(routineRef, migrated.meta, { merge: true });
  }

  return migrated;
}

export async function loadBlockAndLog(uid, blockId, fallbackBlocks = {}, fallbackLogs = {}) {
  const blockRef = doc(db, 'routines', uid, 'blocks', blockId);
  const logRef = doc(db, 'routines', uid, 'logs', blockId);

  const [blockSnap, logSnap] = await Promise.all([getDoc(blockRef), getDoc(logRef)]);

  const blockData = blockSnap.exists()
    ? blockSnap.data()
    : (fallbackBlocks[blockId] ? cloneData(fallbackBlocks[blockId]) : null);

  let logData;
  if (logSnap.exists()) {
    logData = logSnap.data();
  } else if (fallbackLogs[blockId]) {
    logData = cloneData(fallbackLogs[blockId]);
  } else {
    logData = createEmptyBlockLog(blockId);
  }

  return { blockData, logData };
}

export async function saveRoutineIndex(uid, meta) {
  return setDoc(doc(db, 'routines', uid), cloneData(meta), { merge: true });
}

export async function saveBlock(uid, blockId, blockData) {
  const payload = cloneData(blockData);
  payload.updatedAt = new Date().toISOString();
  return setDoc(doc(db, 'routines', uid, 'blocks', blockId), payload);
}

export async function deleteBlockDocs(uid, blockId) {
  await Promise.all([
    deleteDoc(doc(db, 'routines', uid, 'blocks', blockId)).catch(() => {}),
    deleteDoc(doc(db, 'routines', uid, 'logs', blockId)).catch(() => {})
  ]);
}

export async function saveBlockLog(uid, blockId, logData) {
  const payload = cloneData(logData);
  payload.updatedAt = new Date().toISOString();
  return setDoc(doc(db, 'routines', uid, 'logs', blockId), payload);
}

// --- Cola de Guardado Segura (sin condiciones de carrera al cambiar de atleta/bloque) ---

const pendingSaves = new Map();
let saveStatusListener = null;

export function setSaveStatusListener(fn) {
  saveStatusListener = fn;
}

function emitSaveStatus(state, message) {
  if (typeof saveStatusListener === 'function') {
    saveStatusListener(state, message);
  }
}

/**
 * Programa un guardado con debounce capturando un snapshot inmutable en el momento de la edición.
 * @param {string} key Identificador único (ej. `block:${uid}:${blockId}`)
 * @param {Function} taskFn Async function que ejecuta la escritura con datos capturados
 * @param {number} delayMs Tiempo de espera antes de enviar
 */
export function scheduleSave(key, taskFn, delayMs = 850) {
  const existing = pendingSaves.get(key);
  if (existing) {
    clearTimeout(existing.timer);
  }
  emitSaveStatus('saving', 'Guardando cambios...');

  const timer = setTimeout(async () => {
    const entry = pendingSaves.get(key);
    if (!entry) return;
    pendingSaves.delete(key);
    try {
      await entry.taskFn();
      if (pendingSaves.size === 0) {
        emitSaveStatus('saved', 'Guardado ✓');
      }
    } catch (err) {
      console.error('Error guardando', key, err);
      emitSaveStatus('error', 'Error al guardar (reintenta)');
    }
  }, delayMs);

  pendingSaves.set(key, { timer, taskFn });
}

export async function flushAllSaves() {
  if (pendingSaves.size === 0) return;
  const entries = Array.from(pendingSaves.entries());
  pendingSaves.clear();
  emitSaveStatus('saving', 'Sincronizando...');
  try {
    for (const [, entry] of entries) {
      clearTimeout(entry.timer);
      await entry.taskFn();
    }
    emitSaveStatus('saved', 'Guardado ✓');
  } catch (err) {
    console.error('Error en flushAllSaves:', err);
    emitSaveStatus('error', 'Error al guardar');
  }
}
