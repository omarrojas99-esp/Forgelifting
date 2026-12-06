import { ADMIN_EMAIL, FEATURES, IPF_WEIGHT_CLASSES, MOVEMENT_GROUPS } from './config.js';
import {
  escapeHtml,
  getLocalDateISO,
  formatShortDateTime,
  formatTimerMMSS,
  showToast,
  showConfirm,
  openModal,
  closeModal
} from './utils.js';
import {
  subscribeAuth,
  loginUser,
  registerAthlete,
  resetPassword,
  logoutUser,
  ensureAthleteUserDoc,
  fetchAthletesList,
  updateAthleteProfile,
  archiveAthlete,
  clearUnreadFeedback,
  loadAthleteRoutineIndex,
  loadBlockAndLog,
  setSaveStatusListener,
  flushAllSaves
} from './firebase.js';
import { createPlannerController, renderPlannerSkeleton } from './planner.js';
import { renderHistorySection } from './history.js';
import { renderCalculatorsSection } from './calculators.js';
import { renderLibrarySection } from './library.js';
import { renderRulesSection } from './rules.js';

// --- Estado global ---
const state = {
  currentUser: null,
  userProfile: null,
  isCoach: false,
  athletes: [],
  athletesMap: {},
  viewedAthleteId: null,
  routineMeta: null,
  blocksById: {},
  logsById: {},
  currentBlockId: null,
  currentWeek: 1,
  activeSection: 'planification',
  authMode: 'login', // 'login' | 'register' | 'forgot'
  lastLoadFailed: false
};

// Elementos DOM principales
const bootSkeleton = document.getElementById('boot-skeleton');
const authScreen = document.getElementById('auth-screen');
const appScreen = document.getElementById('app-screen');
const connectionBanner = document.getElementById('connectionBanner');
const connectionBannerText = document.getElementById('connectionBannerText');
const btnRetryConnection = document.getElementById('btnRetryConnection');
const savePill = document.getElementById('globalSaveIndicator');

const coachPanel = document.getElementById('coachPanel');
const athleteSelect = document.getElementById('athleteSelect');
const editAthleteName = document.getElementById('editAthleteName');
const unreadBadgeSummary = document.getElementById('unreadBadgeSummary');

// --- Registro del Service Worker (PWA Offline) ---
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('No se pudo registrar sw.js:', err);
    });
  });
}

// --- Feature Flags ---
if (FEATURES.vlogs) {
  const vlogsBtn = document.getElementById('navVlogsBtn');
  if (vlogsBtn) vlogsBtn.style.display = 'inline-block';
}

// --- Indicador global de guardado (visible para coach y atleta) ---
let saveHideTimer = null;
setSaveStatusListener((status, message) => {
  if (!savePill) return;
  clearTimeout(saveHideTimer);
  savePill.className = 'save-pill';
  if (status === 'saving') {
    savePill.classList.add('is-saving');
    savePill.textContent = message;
  } else if (status === 'saved') {
    savePill.classList.add('is-saved');
    savePill.textContent = message;
    saveHideTimer = setTimeout(() => {
      savePill.className = 'save-pill';
      savePill.textContent = '';
    }, 2600);
  } else if (status === 'error') {
    savePill.classList.add('is-error');
    savePill.textContent = message;
  }
});

// --- Banner de conexión y offline ---
function updateConnectionBanner(errorMsg = '') {
  if (!navigator.onLine) {
    connectionBanner.className = 'connection-banner';
    connectionBannerText.textContent = 'Sin conexión a internet. Estás viendo los datos guardados localmente.';
    btnRetryConnection.style.display = 'none';
    connectionBanner.style.display = 'flex';
  } else if (errorMsg) {
    connectionBanner.className = 'connection-banner is-error';
    connectionBannerText.textContent = errorMsg;
    btnRetryConnection.style.display = 'inline-block';
    connectionBanner.style.display = 'flex';
  } else {
    connectionBanner.style.display = 'none';
  }
}

window.addEventListener('online', () => {
  updateConnectionBanner();
  if (state.lastLoadFailed && state.viewedAthleteId) {
    loadAthleteRoutine(state.viewedAthleteId);
  } else {
    flushAllSaves();
  }
});
window.addEventListener('offline', () => updateConnectionBanner());
btnRetryConnection.addEventListener('click', () => {
  if (state.viewedAthleteId) loadAthleteRoutine(state.viewedAthleteId);
});

// Guardar pendientes antes de salir / minimizar
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushAllSaves();
});
window.addEventListener('pagehide', () => flushAllSaves());

// --- Modal backdrop & close ---
document.getElementById('appModalCloseBtn').addEventListener('click', () => closeModal(null));
document.getElementById('appModalBackdrop').addEventListener('click', (e) => {
  if (e.target.id === 'appModalBackdrop') closeModal(null);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal(null);
});

// --- Video del Login (mute toggle) ---
const headerVideo = document.getElementById('headerVideo');
const btnMuteToggle = document.getElementById('btnMuteToggle');
if (btnMuteToggle && headerVideo) {
  btnMuteToggle.addEventListener('click', () => {
    headerVideo.muted = !headerVideo.muted;
    document.getElementById('iconMuted').style.display = headerVideo.muted ? 'block' : 'none';
    document.getElementById('iconUnmuted').style.display = headerVideo.muted ? 'none' : 'block';
    document.getElementById('muteToggleText').textContent = headerVideo.muted ? 'Sonido' : 'Silenciar';
  });
}

// --- Cronómetro de Descanso Flotante ---
let restRemaining = 180;
let restRunning = false;
let restInterval = null;
const restTimerFab = document.getElementById('restTimerToggleBtn');
const restTimerFabText = document.getElementById('restTimerFabText');
const restTimerPanel = document.getElementById('restTimerPanel');
const restTimerDisplay = document.getElementById('restTimerDisplay');
const restTimerStartBtn = document.getElementById('restTimerStartPause');

function beepFinish() {
  if (navigator.vibrate) navigator.vibrate([220, 120, 220]);
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctxAudio = new AudioCtx();
    [0, 0.25].forEach((delay) => {
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.value = 0.14;
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      osc.start(ctxAudio.currentTime + delay);
      osc.stop(ctxAudio.currentTime + delay + 0.18);
    });
  } catch (_) {}
}

function updateRestTimerUI() {
  const formatted = formatTimerMMSS(restRemaining);
  restTimerDisplay.textContent = formatted;
  restTimerFab.classList.toggle('running', restRunning);
  restTimerFabText.textContent = restRunning ? formatted : 'Descanso';
  restTimerStartBtn.textContent = restRunning ? 'Pausar' : 'Iniciar';
}

function stopRestTimer() {
  restRunning = false;
  clearInterval(restInterval);
  restInterval = null;
  updateRestTimerUI();
}

function startRestTimer(seconds) {
  if (Number.isFinite(seconds) && seconds > 0) {
    restRemaining = Math.round(seconds);
  }
  if (restRemaining <= 0) restRemaining = 180;
  clearInterval(restInterval);
  restRunning = true;
  restTimerPanel.style.display = 'block';
  updateRestTimerUI();

  restInterval = setInterval(() => {
    restRemaining -= 1;
    if (restRemaining <= 0) {
      restRemaining = 0;
      stopRestTimer();
      beepFinish();
      showToast('¡Tiempo de descanso terminado! A la barra.', 'success');
    } else {
      updateRestTimerUI();
    }
  }, 1000);
}

restTimerFab.addEventListener('click', () => {
  const isOpen = restTimerPanel.style.display === 'block';
  restTimerPanel.style.display = isOpen ? 'none' : 'block';
});
document.getElementById('restTimerCloseBtn').addEventListener('click', () => {
  restTimerPanel.style.display = 'none';
});
restTimerPanel.addEventListener('click', (e) => {
  const presetBtn = e.target.closest('[data-timer-sec]');
  if (presetBtn) {
    stopRestTimer();
    restRemaining = parseInt(presetBtn.dataset.timerSec, 10);
    updateRestTimerUI();
  }
});
restTimerStartBtn.addEventListener('click', () => {
  if (restRunning) stopRestTimer();
  else startRestTimer();
});
document.getElementById('restTimerAdd15').addEventListener('click', () => {
  restRemaining += 15;
  updateRestTimerUI();
});
document.getElementById('restTimerReset').addEventListener('click', () => {
  stopRestTimer();
  restRemaining = 180;
  updateRestTimerUI();
});
updateRestTimerUI();

// --- Notificaciones en Hora Local ---
function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}

function checkTodayWorkoutNotifications(block, blockId) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !block) return;
  const today = getLocalDateISO();
  const notifiedKey = `forgelifting_notified_${today}`;
  let notified = [];
  try {
    notified = JSON.parse(localStorage.getItem(notifiedKey) || '[]');
  } catch (_) {
    notified = [];
  }

  const totalWeeks = Number(block.totalWeeks) || 8;
  for (let w = 1; w <= totalWeeks; w++) {
    const week = block.weeks?.[w];
    if (!week) continue;
    for (const group of MOVEMENT_GROUPS) {
      for (const lift of week.categories?.[group.key] || []) {
        if (lift.fecha === today) {
          const itemKey = `${blockId}-${w}-${lift.id}`;
          if (!notified.includes(itemKey)) {
            new Notification('Forgelifting · Entreno de hoy', {
              body: `${lift.title || group.label} (${block.name} · Semana ${w})`,
              icon: 'logo.png'
            });
            notified.push(itemKey);
          }
        }
      }
    }
  }
  localStorage.setItem(notifiedKey, JSON.stringify(notified));
}

// --- Contexto compartido entre módulos ---
const ctx = {
  state,
  startRestTimer,
  getViewedAthleteProfile() {
    if (state.isCoach) {
      return state.athletesMap[state.viewedAthleteId] || {};
    }
    return state.userProfile || {};
  },
  getViewedAthleteName() {
    const p = this.getViewedAthleteProfile();
    return p?.name || p?.email || 'Atleta';
  },
  async ensureBlockLoaded(blockId) {
    if (!blockId) return null;
    if (state.blocksById[blockId] && state.logsById[blockId]) {
      return state.blocksById[blockId];
    }
    const { blockData, logData } = await loadBlockAndLog(
      state.viewedAthleteId,
      blockId,
      state.blocksById,
      state.logsById
    );
    if (blockData) state.blocksById[blockId] = blockData;
    if (logData) state.logsById[blockId] = logData;
    return state.blocksById[blockId] || null;
  },
  async selectBlock(blockId) {
    await flushAllSaves();
    renderPlannerSkeleton();
    state.currentBlockId = blockId;
    if (state.routineMeta) state.routineMeta.activeBlockId = blockId;
    await this.ensureBlockLoaded(blockId);
    state.currentWeek = 1;
    planner.renderAll();
  },
  async loadAllBlocksAndLogsForHistory() {
    const order = state.routineMeta?.blockOrder || [];
    await Promise.all(order.map((id) => this.ensureBlockLoaded(id)));
    return {
      meta: state.routineMeta,
      blocksById: state.blocksById,
      logsById: state.logsById
    };
  }
};

const planner = createPlannerController(ctx);

// --- Auth UI (Login / Registro / Recuperar Contraseña) ---
const authForm = document.getElementById('authForm');
const authSubtitle = document.getElementById('authSubtitle');
const authMessage = document.getElementById('authMessage');
const nameInputWrap = document.getElementById('nameInputWrap');
const passwordInputWrap = document.getElementById('passwordInputWrap');
const btnAuthSubmit = document.getElementById('btnAuthSubmit');
const btnToggleMode = document.getElementById('btnToggleMode');
const btnForgotMode = document.getElementById('btnForgotMode');

function showAuthFeedback(text, isSuccess = false) {
  authMessage.textContent = text;
  authMessage.className = `auth-feedback ${isSuccess ? 'is-success' : 'is-error'}`;
  authMessage.style.display = 'block';
}

function setAuthMode(mode) {
  state.authMode = mode;
  authMessage.style.display = 'none';

  if (mode === 'login') {
    authSubtitle.textContent = 'Inicia sesión para ver tu programación';
    nameInputWrap.style.display = 'none';
    passwordInputWrap.style.display = 'block';
    btnAuthSubmit.textContent = 'Iniciar Sesión';
    btnToggleMode.textContent = '¿Eres atleta nuevo? Regístrate';
    btnForgotMode.style.display = 'inline-block';
  } else if (mode === 'register') {
    authSubtitle.textContent = 'Crea tu cuenta de atleta en Forgelifting';
    nameInputWrap.style.display = 'block';
    passwordInputWrap.style.display = 'block';
    btnAuthSubmit.textContent = 'Registrarme como Atleta';
    btnToggleMode.textContent = '¿Ya tienes cuenta? Inicia sesión';
    btnForgotMode.style.display = 'none';
  } else {
    authSubtitle.textContent = 'Ingresa tu correo y te enviaremos un enlace de recuperación';
    nameInputWrap.style.display = 'none';
    passwordInputWrap.style.display = 'none';
    btnAuthSubmit.textContent = 'Enviar correo de recuperación';
    btnToggleMode.textContent = 'Volver a Iniciar Sesión';
    btnForgotMode.style.display = 'none';
  }
}

btnToggleMode.addEventListener('click', () => {
  setAuthMode(state.authMode === 'login' ? 'register' : 'login');
});
btnForgotMode.addEventListener('click', () => setAuthMode('forgot'));

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.style.display = 'none';
  const email = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value.trim();
  const name = document.getElementById('nameInput').value.trim();

  if (!email) {
    showAuthFeedback('Por favor ingresa tu correo electrónico.');
    return;
  }

  btnAuthSubmit.disabled = true;
  try {
    if (state.authMode === 'forgot') {
      await resetPassword(email);
      showAuthFeedback(
        'Te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada o spam.',
        true
      );
      return;
    }

    if (!password || password.length < 6) {
      showAuthFeedback('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    requestNotificationPermission();

    if (state.authMode === 'register') {
      await registerAthlete(email, password, name);
    } else {
      await loginUser(email, password);
    }
  } catch (err) {
    const code = err?.code || '';
    let msg = 'Ocurrió un error al autenticar. Verifica tus datos.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      msg = 'Correo o contraseña incorrectos.';
    } else if (code === 'auth/email-already-in-use') {
      msg = 'Este correo ya está registrado. Intenta iniciar sesión.';
    } else if (code === 'auth/invalid-email') {
      msg = 'El formato del correo electrónico no es válido.';
    } else if (code === 'auth/too-many-requests') {
      msg = 'Demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.';
    }
    showAuthFeedback(msg);
  } finally {
    btnAuthSubmit.disabled = false;
  }
});

document.getElementById('btnLogout').addEventListener('click', async () => {
  await flushAllSaves();
  await logoutUser();
});

// --- Navegación Principal ---
document.querySelectorAll('.main-nav-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const target = btn.dataset.target;
    state.activeSection = target;

    document.querySelectorAll('.main-nav-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.app-section').forEach((sec) => {
      sec.style.display = sec.id === `sec-${target}` ? 'block' : 'none';
    });

    if (target === 'history') {
      await renderHistorySection(document.getElementById('sec-history'), ctx);
    } else if (target === 'calculators') {
      renderCalculatorsSection(document.getElementById('sec-calculators'), () => ctx.getViewedAthleteProfile());
    } else if (target === 'library') {
      renderLibrarySection(document.getElementById('sec-library'));
    } else if (target === 'rules') {
      renderRulesSection(document.getElementById('sec-rules'));
    }
  });
});

// --- Carga de atletas y rutinas ---
async function refreshAthletesDropdown() {
  const list = await fetchAthletesList();
  state.athletes = list;
  state.athletesMap = Object.fromEntries(list.map((a) => [a.uid, a]));

  const activeAthletes = list.filter((a) => !a.archived);
  const unreadCount = activeAthletes.filter((a) => a.unreadFeedback).length;

  if (unreadCount > 0) {
    unreadBadgeSummary.textContent = `${unreadCount} con feedback nuevo`;
    unreadBadgeSummary.style.display = 'inline-block';
  } else {
    unreadBadgeSummary.style.display = 'none';
  }

  athleteSelect.innerHTML = '<option value="">Selecciona un atleta...</option>';
  for (const a of activeAthletes) {
    const opt = document.createElement('option');
    opt.value = a.uid;
    const prefix = a.unreadFeedback ? '● ' : '';
    const label = a.name ? `${a.name} (${a.email})` : a.email;
    opt.textContent = `${prefix}${label}`;
    athleteSelect.appendChild(opt);
  }
  if (state.viewedAthleteId && state.athletesMap[state.viewedAthleteId] && !state.athletesMap[state.viewedAthleteId].archived) {
    athleteSelect.value = state.viewedAthleteId;
  }
}

async function loadAthleteRoutine(uid) {
  state.viewedAthleteId = uid;
  state.lastLoadFailed = false;
  updateConnectionBanner();
  renderPlannerSkeleton();

  try {
    const result = await loadAthleteRoutineIndex(uid, state.isCoach);
    state.routineMeta = result.meta;
    state.blocksById = result.blocksById || {};
    state.logsById = result.logsById || {};

    const firstId =
      result.meta.activeBlockId && result.meta.blockOrder.includes(result.meta.activeBlockId)
        ? result.meta.activeBlockId
        : result.meta.blockOrder[0];

    state.currentBlockId = firstId;
    state.currentWeek = 1;

    await ctx.ensureBlockLoaded(firstId);
    planner.renderAll();

    if (result.wasMigrated) {
      showToast('Rutina migrada al nuevo formato sin pérdida de datos.', 'success');
    }

    if (state.isCoach && state.athletesMap[uid]?.unreadFeedback) {
      await clearUnreadFeedback(uid);
      state.athletesMap[uid].unreadFeedback = false;
      refreshAthletesDropdown();
    }

    if (!state.isCoach) {
      checkTodayWorkoutNotifications(state.blocksById[firstId], firstId);
    }

    if (state.activeSection === 'history') {
      await renderHistorySection(document.getElementById('sec-history'), ctx);
    }
  } catch (err) {
    console.error('Error cargando rutina:', err);
    state.lastLoadFailed = true;
    updateConnectionBanner('Problema de conexión cargando datos. Revisa tu red y presiona Reintentar.');
    document.getElementById('weekContent').innerHTML = `
      <div class="calc-card">
        <p style="color:var(--plate-red);margin:0 0 10px;">No se pudieron cargar los datos de entrenamiento.</p>
        <button type="button" class="btn-secondary-action" id="inlineRetryLoadBtn">Reintentar carga</button>
      </div>
    `;
    document.getElementById('inlineRetryLoadBtn')?.addEventListener('click', () => loadAthleteRoutine(uid));
  }
}

// --- Eventos Panel Entrenador ---
athleteSelect.addEventListener('change', async (e) => {
  await flushAllSaves();
  const uid = e.target.value;
  if (!uid) {
    state.viewedAthleteId = null;
    editAthleteName.value = '';
    document.getElementById('blockTabs').innerHTML = '';
    document.getElementById('blockActions').innerHTML = '';
    document.getElementById('weekTabs').innerHTML = '';
    document.getElementById('weekContent').innerHTML = '<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);">Selecciona un atleta arriba para ver o editar su planificación.</p></div>';
    return;
  }
  editAthleteName.value = state.athletesMap[uid]?.name || '';
  await loadAthleteRoutine(uid);
});

document.getElementById('btnUpdateName').addEventListener('click', async () => {
  if (!state.viewedAthleteId) return;
  const newName = editAthleteName.value.trim();
  if (!newName) return;
  try {
    await updateAthleteProfile(state.viewedAthleteId, { name: newName });
    await refreshAthletesDropdown();
    showToast('Nombre actualizado.', 'success');
  } catch (_) {
    showToast('No se pudo actualizar el nombre.', 'error');
  }
});

document.getElementById('btnArchiveAthlete').addEventListener('click', async () => {
  if (!state.viewedAthleteId) return;
  const meta = state.athletesMap[state.viewedAthleteId];
  const ok = await showConfirm({
    title: 'Archivar Atleta',
    message: `¿Archivar a "${meta?.name || meta?.email}"? Sus datos se conservarán en historial, pero dejará de aparecer como activo y no podrá acceder hasta ser reactivado.`,
    confirmText: 'Archivar Atleta',
    danger: true
  });
  if (!ok) return;

  try {
    await flushAllSaves();
    await archiveAthlete(state.viewedAthleteId, true);
    state.viewedAthleteId = null;
    editAthleteName.value = '';
    await refreshAthletesDropdown();
    document.getElementById('blockTabs').innerHTML = '';
    document.getElementById('blockActions').innerHTML = '';
    document.getElementById('weekTabs').innerHTML = '';
    document.getElementById('weekContent').innerHTML = '<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);">Atleta archivado. Selecciona otro atleta arriba.</p></div>';
    showToast('Atleta archivado correctamente.', 'info');
  } catch (_) {
    showToast('Error al archivar atleta.', 'error');
  }
});

// Dashboard de atletas para el Coach
document.getElementById('btnCoachDashboard').addEventListener('click', async () => {
  await refreshAthletesDropdown();
  const active = state.athletes.filter((a) => !a.archived);
  const archived = state.athletes.filter((a) => a.archived);

  const renderRows = (items, isArch) =>
    items.length
      ? items
          .map(
            (a) => `
          <div class="dash-athlete-row">
            <div>
              <strong>${escapeHtml(a.name || a.email)}</strong>
              ${a.unreadFeedback ? `<span class="dash-badge-unread" style="margin-left:6px;">Nuevo feedback</span>` : ''}
              <div style="font-size:11.5px;color:var(--chalk-dust);margin-top:2px;">
                ${escapeHtml(a.email)}
                ${a.lastFeedbackAt ? ` · Último registro: ${escapeHtml(formatShortDateTime(a.lastFeedbackAt))}` : ''}
                ${a.lastFeedbackSummary ? ` (${escapeHtml(a.lastFeedbackSummary)})` : ''}
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              ${isArch
                ? `<button type="button" class="btn-secondary-action" data-dash-restore="${escapeHtml(a.uid)}">Reactivar</button>`
                : `<button type="button" class="btn-auth" style="width:auto;margin:0;padding:6px 12px;" data-dash-open="${escapeHtml(a.uid)}">Abrir</button>`}
            </div>
          </div>`
          )
          .join('')
      : `<p style="font-size:13px;color:var(--chalk-dust);">Sin atletas en esta lista.</p>`;

  openModal({
    title: 'Resumen de Atletas',
    wide: true,
    html: `
      <h4 style="color:var(--gold);margin:0 0 8px;">Atletas Activos (${active.length})</h4>
      <div style="margin-bottom:18px;">${renderRows(active, false)}</div>
      ${archived.length ? `<h4 style="color:var(--chalk-dust);margin:0 0 8px;">Archivados (${archived.length})</h4><div>${renderRows(archived, true)}</div>` : ''}
    `,
    onMount: (body, close) => {
      body.addEventListener('click', async (ev) => {
        const openBtn = ev.target.closest('[data-dash-open]');
        if (openBtn) {
          const uid = openBtn.dataset.dashOpen;
          close(null);
          athleteSelect.value = uid;
          editAthleteName.value = state.athletesMap[uid]?.name || '';
          await loadAthleteRoutine(uid);
          return;
        }
        const restoreBtn = ev.target.closest('[data-dash-restore]');
        if (restoreBtn) {
          const uid = restoreBtn.dataset.dashRestore;
          await archiveAthlete(uid, false);
          await refreshAthletesDropdown();
          close(null);
          showToast('Atleta reactivado.', 'success');
        }
      });
    }
  });
});

// --- Perfil del usuario actual ---
document.getElementById('btnMyProfile').addEventListener('click', () => {
  if (!state.userProfile) return;
  const p = state.userProfile;
  const allClasses = [...IPF_WEIGHT_CLASSES.male, ...IPF_WEIGHT_CLASSES.female];

  openModal({
    title: 'Mi Perfil',
    html: `
      <div class="field" style="margin-bottom:10px;">
        <label>Nombre / Alias</label>
        <input type="text" id="profName" value="${escapeHtml(p.name || '')}">
      </div>
      <div class="field-group-2" style="margin-bottom:10px;">
        <div class="field">
          <label>Sexo (para DOTS / IPF GL)</label>
          <select id="profGender">
            <option value="male" ${p.gender !== 'female' ? 'selected' : ''}>Masculino</option>
            <option value="female" ${p.gender === 'female' ? 'selected' : ''}>Femenino</option>
          </select>
        </div>
        <div class="field">
          <label>Peso Corporal Actual (kg)</label>
          <input type="number" step="0.1" id="profBw" value="${escapeHtml(p.bodyweight || '')}" placeholder="83.0">
        </div>
      </div>
      <div class="field" style="margin-bottom:16px;">
        <label>Categoría IPF Objetivo</label>
        <select id="profClass">
          <option value="">Sin definir</option>
          ${allClasses.map((c) => `<option value="${escapeHtml(c)}" ${p.weightClass === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-secondary-action" id="profCancel">Cancelar</button>
        <button type="button" class="btn-auth" id="profSave">Guardar Perfil</button>
      </div>
    `,
    onMount: (body, close) => {
      body.querySelector('#profCancel').addEventListener('click', () => close(null));
      body.querySelector('#profSave').addEventListener('click', async () => {
        const partial = {
          name: body.querySelector('#profName').value.trim(),
          gender: body.querySelector('#profGender').value,
          bodyweight: body.querySelector('#profBw').value.trim(),
          weightClass: body.querySelector('#profClass').value
        };
        await updateAthleteProfile(state.currentUser.uid, partial);
        Object.assign(state.userProfile, partial);
        document.getElementById('userEmailDisplay').textContent = partial.name || state.currentUser.email;
        close(null);
        showToast('Perfil actualizado.', 'success');
      });
    }
  });
});

// --- Monitor de Autenticación ---
let authResolved = false;
const authBootFallback = setTimeout(() => {
  if (!authResolved) {
    bootSkeleton.style.display = 'none';
    authScreen.style.display = 'flex';
    showAuthFeedback('La verificación de sesión tardó más de lo normal. Verifica tu conexión o inicia sesión nuevamente.');
  }
}, 7000);

subscribeAuth(async (user) => {
  authResolved = true;
  clearTimeout(authBootFallback);
  bootSkeleton.style.display = 'none';

  if (!user) {
    state.currentUser = null;
    state.userProfile = null;
    state.viewedAthleteId = null;
    authScreen.style.display = 'flex';
    appScreen.style.display = 'none';
    return;
  }

  try {
    state.currentUser = user;
    state.isCoach = (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

    if (state.isCoach) {
      state.userProfile = { uid: user.uid, email: user.email, name: 'Coach', role: 'coach' };
      try {
        await updateAthleteProfile(user.uid, { email: user.email, role: 'coach' });
      } catch (_) {}
    } else {
      state.userProfile = await ensureAthleteUserDoc(user);
      if (state.userProfile.role === 'coach') {
        state.isCoach = true;
      }
      if (state.userProfile.archived) {
        await logoutUser();
        authScreen.style.display = 'flex';
        appScreen.style.display = 'none';
        showAuthFeedback('Tu cuenta ha sido archivada por tu entrenador. Contáctalo si necesitas reactivarla.');
        return;
      }
    }

    document.getElementById('userEmailDisplay').textContent = state.userProfile.name || user.email;
    authScreen.style.display = 'none';
    appScreen.style.display = 'block';
    updateConnectionBanner();

    if (state.isCoach) {
      coachPanel.style.display = 'flex';
      renderPlannerSkeleton();
      await refreshAthletesDropdown();
      document.getElementById('blockTabs').innerHTML = '';
      document.getElementById('blockActions').innerHTML = '';
      document.getElementById('weekTabs').innerHTML = '';
      document.getElementById('weekContent').innerHTML = '<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);">Selecciona un atleta arriba o abre "Resumen Atletas" para comenzar.</p></div>';
    } else {
      coachPanel.style.display = 'none';
      await loadAthleteRoutine(user.uid);
    }
  } catch (err) {
    console.error('Error inicializando sesión:', err);
    authScreen.style.display = 'none';
    appScreen.style.display = 'block';
    updateConnectionBanner('Problema de conexión inicializando tu perfil. Verifica tu internet.');
  }
});
