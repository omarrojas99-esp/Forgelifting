// Utilidades puras y helpers de interfaz compartidos

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getLocalDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekday(dateString) {
  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return '';
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  return days[date.getDay()] || '';
}

export function formatShortDateTime(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function parseFirstNumber(str) {
  if (typeof str === 'number') return Number.isFinite(str) ? str : 0;
  if (!str) return 0;
  const cleaned = String(str).replace(',', '.');
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  return match ? parseFloat(match[0]) : 0;
}

export function parseRestSeconds(str) {
  if (!str) return 180;
  const text = String(str).trim().toLowerCase();
  // Format mm:ss
  const mmss = text.match(/^(\d{1,2}):(\d{2})$/);
  if (mmss) {
    return parseInt(mmss[1], 10) * 60 + parseInt(mmss[2], 10);
  }
  const numbers = text.match(/\d+(\.\d+)?/g);
  if (!numbers || !numbers.length) return 180;
  // Use upper bound if range like "3-5 min"
  const val = parseFloat(numbers[numbers.length - 1]);
  if (text.includes('seg') || text.endsWith('s')) {
    return Math.max(15, Math.round(val));
  }
  return Math.max(15, Math.round(val * 60));
}

export function formatTimerMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function sanitizeUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(www\.)?(youtube\.com|youtu\.be|drive\.google\.com|instagram\.com|vimeo\.com)/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
}

// e1RM (Epley ajustado por RPE/RIR)
export function calcE1RM(load, reps, rpe = 10) {
  const w = Number(load);
  const r = Number(reps);
  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(r) || r <= 0) return 0;
  const parsedRpe = Number(rpe);
  const effectiveRpe = Number.isFinite(parsedRpe) && parsedRpe >= 5 && parsedRpe <= 10 ? parsedRpe : 10;
  const rir = 10 - effectiveRpe;
  const effectiveReps = r + rir;
  if (effectiveReps <= 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + effectiveReps / 30) * 10) / 10;
}

// Coeficiente DOTS oficial (polinomio de grado 4)
export function calcDots(bw, total, gender = 'male') {
  const body = Number(bw);
  const tot = Number(total);
  if (!Number.isFinite(body) || !Number.isFinite(tot) || body <= 0 || tot <= 0) return 0;

  let clampedBw = body;
  let a, b, c, d, e;
  if (gender === 'female') {
    clampedBw = Math.min(Math.max(body, 40), 150);
    a = -57.96288;
    b = 13.6175032;
    c = -0.1126655495;
    d = 0.0005158568;
    e = -0.0000010706;
  } else {
    clampedBw = Math.min(Math.max(body, 40), 210);
    a = -307.75076;
    b = 24.0900756;
    c = -0.1918759221;
    d = 0.0007391293;
    e = -0.0000010930;
  }

  const denom =
    a +
    b * clampedBw +
    c * Math.pow(clampedBw, 2) +
    d * Math.pow(clampedBw, 3) +
    e * Math.pow(clampedBw, 4);

  if (denom <= 0) return 0;
  return tot * (500 / denom);
}

// IPF GL Points oficial (2020)
const IPF_GL_PARAMS = {
  male: {
    classic: {
      '3lift': { A: 1199.72839, B: 1025.18162, C: 0.00921 },
      bench: { A: 320.98041, B: 281.40258, C: 0.01008 }
    },
    equipped: {
      '3lift': { A: 1236.25115, B: 1449.21864, C: 0.01644 },
      bench: { A: 381.22073, B: 733.79378, C: 0.02398 }
    }
  },
  female: {
    classic: {
      '3lift': { A: 610.32796, B: 1045.59282, C: 0.03048 },
      bench: { A: 142.40398, B: 442.52671, C: 0.04724 }
    },
    equipped: {
      '3lift': { A: 758.63878, B: 949.31382, C: 0.02435 },
      bench: { A: 221.82209, B: 357.00377, C: 0.02937 }
    }
  }
};

export function calcIpfGl(bw, total, gender = 'male', equipment = 'classic', event = '3lift') {
  const body = Number(bw);
  const tot = Number(total);
  if (!Number.isFinite(body) || !Number.isFinite(tot) || body <= 0 || tot <= 0) return 0;
  const g = gender === 'female' ? 'female' : 'male';
  const eq = equipment === 'equipped' ? 'equipped' : 'classic';
  const ev = event === 'bench' ? 'bench' : '3lift';
  const { A, B, C } = IPF_GL_PARAMS[g][eq][ev];
  const denom = A - B * Math.exp(-C * body);
  if (denom <= 0) return 0;
  return Math.max(0, (100 / denom) * tot);
}

// Wilks 2020 oficial (constante 600)
export function calcWilks2020(bw, total, gender = 'male') {
  const body = Number(bw);
  const tot = Number(total);
  if (!Number.isFinite(body) || !Number.isFinite(tot) || body <= 0 || tot <= 0) return 0;
  let a, b, c, d, e, f;
  if (gender === 'female') {
    a = -125.4255398;
    b = 13.71219419;
    c = -0.03307250631;
    d = -0.001050400051;
    e = 9.387738814e-6;
    f = -2.333461388e-8;
  } else {
    a = 47.46178854;
    b = 8.472061379;
    c = 0.07369410346;
    d = -0.001395833811;
    e = 7.07665973070743e-6;
    f = -1.20804336482315e-8;
  }
  const denom =
    a +
    b * body +
    c * Math.pow(body, 2) +
    d * Math.pow(body, 3) +
    e * Math.pow(body, 4) +
    f * Math.pow(body, 5);
  if (denom <= 0) return 0;
  return tot * (600 / denom);
}

// Cargador visual de discos IPF (kg por lado)
export const IPF_PLATES = [
  { weight: 25, color: 'red', label: '25' },
  { weight: 20, color: 'blue', label: '20' },
  { weight: 15, color: 'yellow', label: '15' },
  { weight: 10, color: 'green', label: '10' },
  { weight: 5, color: 'white', label: '5' },
  { weight: 2.5, color: 'black', label: '2.5' },
  { weight: 1.25, color: 'silver', label: '1.25' }
];

export function calcPlateBreakdown(targetKg, barKg = 20, useCollars = false) {
  const target = Number(targetKg);
  const bar = Number(barKg) || 20;
  const collarsKg = useCollars ? 5 : 0; // 2.5 kg cada collarín de competición
  if (!Number.isFinite(target) || target <= 0) {
    return { perSide: [], achievedKg: bar + collarsKg, remainderKg: 0, barKg: bar, collarsKg };
  }
  const baseWeight = bar + collarsKg;
  if (target <= baseWeight) {
    return {
      perSide: [],
      achievedKg: baseWeight,
      remainderKg: Math.round((target - baseWeight) * 100) / 100,
      barKg: bar,
      collarsKg
    };
  }
  let remainingPerSide = (target - baseWeight) / 2;
  const perSide = [];
  for (const plate of IPF_PLATES) {
    while (remainingPerSide + 1e-6 >= plate.weight) {
      perSide.push(plate);
      remainingPerSide -= plate.weight;
    }
  }
  const sideSum = perSide.reduce((acc, p) => acc + p.weight, 0);
  const achievedKg = Math.round((baseWeight + sideSum * 2) * 100) / 100;
  const remainderKg = Math.round((target - achievedKg) * 100) / 100;
  return { perSide, achievedKg, remainderKg, barKg: bar, collarsKg };
}

// Calculadora segura de calorías y macros (evita que los carbohidratos colapsen a 0)
export function calcSafeMacros({ weight, height, age, gender, activity, goal, customDelta }) {
  const w = Number(weight);
  const h = Number(height);
  const a = Number(age);
  const act = Number(activity) || 1.55;
  if (!w || !h || !a || w <= 0 || h <= 0 || a <= 0) return null;

  const bmr = gender === 'female'
    ? 10 * w + 6.25 * h - 5 * a - 161
    : 10 * w + 6.25 * h - 5 * a + 5;
  const tdee = bmr * act;

  let delta = 0;
  if (Number.isFinite(Number(customDelta)) && customDelta !== '' && customDelta !== undefined) {
    delta = Number(customDelta);
  } else if (goal === 'loss') {
    delta = -400;
  } else if (goal === 'gain') {
    delta = 300;
  }

  const target = Math.max(Math.round(bmr * 1.05), Math.round(tdee + delta));
  const protein = Math.round(w * 2.0);
  const proteinCals = protein * 4;

  // Grasas entre 25% de las calorías objetivo (acotado entre 0.65 g/kg y 1.0 g/kg)
  const rawFatFromPct = (target * 0.25) / 9;
  const minFat = w * 0.65;
  const maxFat = w * 1.0;
  const fat = Math.round(Math.min(maxFat, Math.max(minFat, rawFatFromPct)));
  const fatCals = fat * 9;

  const remainingForCarbs = Math.max(0, target - proteinCals - fatCals);
  const carbs = Math.round(remainingForCarbs / 4);

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    target,
    protein,
    fat,
    carbs
  };
}

// --- Sistema de Toasts y Modales Propios (sin alert/confirm/prompt nativos) ---

export function showToast(message, type = 'info', duration = 3200) {
  if (typeof document === 'undefined') return;
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 260);
  }, duration);
}

let activeModalResolve = null;

export function closeModal(result = null) {
  if (typeof document === 'undefined') return;
  const backdrop = document.getElementById('appModalBackdrop');
  if (backdrop) {
    backdrop.style.display = 'none';
    const body = document.getElementById('appModalBody');
    if (body) body.innerHTML = '';
  }
  if (activeModalResolve) {
    const res = activeModalResolve;
    activeModalResolve = null;
    res(result);
  }
}

export function openModal({ title = '', html = '', wide = false, onMount = null }) {
  if (typeof document === 'undefined') return Promise.resolve(null);
  if (activeModalResolve) closeModal(null);

  const backdrop = document.getElementById('appModalBackdrop');
  const card = document.getElementById('appModalCard');
  const titleEl = document.getElementById('appModalTitle');
  const bodyEl = document.getElementById('appModalBody');
  if (!backdrop || !card || !titleEl || !bodyEl) return Promise.resolve(null);

  card.classList.toggle('modal-wide', Boolean(wide));
  titleEl.textContent = title;
  bodyEl.innerHTML = html;
  backdrop.style.display = 'flex';

  return new Promise((resolve) => {
    activeModalResolve = resolve;
    if (typeof onMount === 'function') onMount(bodyEl, closeModal);
  });
}

export function showConfirm({ title = 'Confirmar acción', message = '', confirmText = 'Confirmar', cancelText = 'Cancelar', danger = false }) {
  return openModal({
    title,
    html: `
      <p class="modal-msg">${escapeHtml(message)}</p>
      <div class="modal-actions">
        <button type="button" class="btn-secondary-action" id="modalCancelBtn">${escapeHtml(cancelText)}</button>
        <button type="button" class="${danger ? 'btn-danger-solid' : 'btn-auth'}" id="modalConfirmBtn">${escapeHtml(confirmText)}</button>
      </div>
    `,
    onMount: (body, close) => {
      body.querySelector('#modalCancelBtn')?.addEventListener('click', () => close(false));
      body.querySelector('#modalConfirmBtn')?.addEventListener('click', () => close(true));
    }
  });
}

export function showPrompt({ title = 'Ingresar dato', message = '', defaultValue = '', placeholder = '', confirmText = 'Guardar' }) {
  return openModal({
    title,
    html: `
      ${message ? `<p class="modal-msg">${escapeHtml(message)}</p>` : ''}
      <input type="text" id="modalPromptInput" value="${escapeHtml(defaultValue)}" placeholder="${escapeHtml(placeholder)}" style="margin-bottom:14px;">
      <div class="modal-actions">
        <button type="button" class="btn-secondary-action" id="modalCancelBtn">Cancelar</button>
        <button type="button" class="btn-auth" id="modalConfirmBtn">${escapeHtml(confirmText)}</button>
      </div>
    `,
    onMount: (body, close) => {
      const input = body.querySelector('#modalPromptInput');
      setTimeout(() => {
        input?.focus();
        input?.select();
      }, 20);
      const submit = () => close(input ? input.value : '');
      body.querySelector('#modalCancelBtn')?.addEventListener('click', () => close(null));
      body.querySelector('#modalConfirmBtn')?.addEventListener('click', submit);
      input?.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          submit();
        }
      });
    }
  });
}
