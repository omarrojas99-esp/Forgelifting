import { FEATURES } from './config.js';
import {
  escapeHtml,
  calcE1RM,
  calcDots,
  calcIpfGl,
  calcWilks2020,
  calcSafeMacros
} from './utils.js';
import { renderBarbellHtml } from './planner.js';

let initialized = false;

export function renderCalculatorsSection(container, getProfileDefaults) {
  const profile = typeof getProfileDefaults === 'function' ? getProfileDefaults() : {};
  const defaultBw = profile?.bodyweight || '';
  const defaultGender = profile?.gender === 'female' ? 'female' : 'male';

  if (!initialized) {
    initialized = true;
    container.innerHTML = `
      <div class="section-header">
        <h2>Calculadoras de Powerlifting</h2>
        <p>1RM estimado por RPE, coeficientes oficiales IPF, selector de intentos y cargador de discos.</p>
      </div>

      <div class="calc-container">
        <!-- 1. CALCULADORA 1RM Y TABLA DE PORCENTAJES -->
        <div class="calc-card">
          <h3>Calculadora de 1RM y Porcentajes</h3>
          <div class="field-group-3" style="margin-bottom:12px;">
            <div class="field">
              <label>Peso (kg)</label>
              <input type="number" id="calc1rmWeight" placeholder="180" step="0.5" value="180">
            </div>
            <div class="field">
              <label>Reps</label>
              <input type="number" id="calc1rmReps" placeholder="5" step="1" min="1" max="20" value="5">
            </div>
            <div class="field">
              <label>RPE</label>
              <select id="calc1rmRpe">
                <option value="10" selected>10</option>
                <option value="9.5">9.5</option>
                <option value="9">9</option>
                <option value="8.5">8.5</option>
                <option value="8">8</option>
                <option value="7.5">7.5</option>
                <option value="7">7</option>
                <option value="6.5">6.5</option>
                <option value="6">6</option>
              </select>
            </div>
          </div>
          <div class="calc-res-box">
            <div style="font-size:11px;color:var(--chalk-dust);text-transform:uppercase;">1RM Estimado (e1RM)</div>
            <div class="calc-res-val" id="res1rmValue">210.0 kg</div>
          </div>
          <table class="pct-table">
            <thead>
              <tr><th>%</th><th>Peso (2.5 kg)</th><th>%</th><th>Peso (2.5 kg)</th></tr>
            </thead>
            <tbody id="pctTableBody"></tbody>
          </table>
        </div>

        <!-- 2. COEFICIENTES IPF OFICIALES -->
        <div class="calc-card">
          <h3>Coeficientes IPF Oficiales</h3>
          <div class="field-group-2" style="margin-bottom:10px;">
            <div class="field">
              <label>Sexo</label>
              <select id="calcGender">
                <option value="male" ${defaultGender === 'male' ? 'selected' : ''}>Masculino</option>
                <option value="female" ${defaultGender === 'female' ? 'selected' : ''}>Femenino</option>
              </select>
            </div>
            <div class="field">
              <label>Modalidad</label>
              <select id="calcEquip">
                <option value="classic" selected>Classic (Raw)</option>
                <option value="equipped">Equipped</option>
              </select>
            </div>
          </div>
          <div class="field-group-3" style="margin-bottom:12px;">
            <div class="field">
              <label>Evento</label>
              <select id="calcEvent">
                <option value="3lift" selected>3-Lift</option>
                <option value="bench">Bench Only</option>
              </select>
            </div>
            <div class="field">
              <label>Peso Corp. (kg)</label>
              <input type="number" id="calcBw" placeholder="83.0" step="0.1" value="${escapeHtml(defaultBw)}">
            </div>
            <div class="field">
              <label>Total (kg)</label>
              <input type="number" id="calcTotal" placeholder="650" step="0.5">
            </div>
          </div>
          <button type="button" id="btnCalculateCoeff" class="btn-auth" style="margin-bottom:6px;">Calcular Coeficientes</button>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
            <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">DOTS</div><div class="calc-res-val" id="resDots">0.00</div></div>
            <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">IPF GL</div><div class="calc-res-val" id="resGL">0.00</div></div>
            <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">Wilks 2020</div><div class="calc-res-val" id="resWilks">0.00</div></div>
          </div>
        </div>

        <!-- 3. CARGADOR VISUAL DE DISCOS -->
        <div class="calc-card">
          <h3>Cargador Visual de Discos</h3>
          <div class="field-group-3" style="margin-bottom:10px;">
            <div class="field">
              <label>Peso Objetivo (kg)</label>
              <input type="number" id="plStandaloneWeight" value="182.5" step="2.5" min="20">
            </div>
            <div class="field">
              <label>Barra (kg)</label>
              <select id="plStandaloneBar">
                <option value="20" selected>20 kg</option>
                <option value="15">15 kg</option>
              </select>
            </div>
            <div class="field">
              <label>Collarines</label>
              <select id="plStandaloneCollars">
                <option value="0" selected>No</option>
                <option value="1">Sí (5 kg)</option>
              </select>
            </div>
          </div>
          <div id="plStandaloneDiagram"></div>
        </div>

        <!-- 4. CALCULADORA DE INTENTOS DE COMPETENCIA (S / B / D) -->
        <div class="calc-card" style="grid-column: 1 / -1;">
          <h3>Planificador de Intentos de Competencia (S / B / D)</h3>
          <div class="field-group-3" style="margin-bottom:12px;">
            <div class="field">
              <label>3er Intento Sentadilla (kg)</label>
              <input type="number" id="attTargetSq" placeholder="Ej. 240" step="2.5">
            </div>
            <div class="field">
              <label>3er Intento Press Banca (kg)</label>
              <input type="number" id="attTargetBp" placeholder="Ej. 155" step="2.5">
            </div>
            <div class="field">
              <label>3er Intento Peso Muerto (kg)</label>
              <input type="number" id="attTargetDl" placeholder="Ej. 275" step="2.5">
            </div>
          </div>
          <button type="button" id="btnCalcAttempts" class="btn-auth" style="max-width:260px;margin-bottom:14px;">Calcular Intentos y Total</button>
          <div id="attemptsResult"></div>
        </div>
      </div>

      ${FEATURES.nutritionCalculator ? `
        <details class="calc-card" style="margin-top:18px;">
          <summary style="cursor:pointer;font-family:'Bebas Neue',sans-serif;font-size:21px;color:var(--gold);">
            Herramienta Extra: Calorías y Macros (Mantenimiento / Déficit / Superávit)
          </summary>
          <div style="margin-top:14px;">
            <div class="field-group-3" style="margin-bottom:10px;">
              <div class="field"><label>Peso (kg)</label><input type="number" id="calcCalWeight" placeholder="80" step="0.1" value="${escapeHtml(defaultBw)}"></div>
              <div class="field"><label>Altura (cm)</label><input type="number" id="calcCalHeight" placeholder="175" step="0.1"></div>
              <div class="field"><label>Edad</label><input type="number" id="calcCalAge" placeholder="26" step="1"></div>
            </div>
            <div class="field-group-3" style="margin-bottom:12px;">
              <div class="field">
                <label>Género</label>
                <select id="calcCalGender">
                  <option value="male" ${defaultGender === 'male' ? 'selected' : ''}>Masculino</option>
                  <option value="female" ${defaultGender === 'female' ? 'selected' : ''}>Femenino</option>
                </select>
              </div>
              <div class="field">
                <label>Actividad</label>
                <select id="calcCalActivity">
                  <option value="1.2">Sedentario</option>
                  <option value="1.375">Ligero (1-3 días)</option>
                  <option value="1.55" selected>Moderado (3-5 días)</option>
                  <option value="1.725">Intenso (6-7 días)</option>
                  <option value="1.9">Muy intenso</option>
                </select>
              </div>
              <div class="field">
                <label>Objetivo</label>
                <select id="calcCalGoal">
                  <option value="maintain">Mantener peso</option>
                  <option value="loss">Déficit (-400 kcal)</option>
                  <option value="gain">Superávit (+300 kcal)</option>
                </select>
              </div>
            </div>
            <button type="button" id="btnCalcCalories" class="btn-auth" style="max-width:240px;">Calcular Calorías y Macros</button>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:10px;">
              <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">BMR</div><div class="calc-res-val" id="resBMR">0</div></div>
              <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">TDEE</div><div class="calc-res-val" id="resTDEE">0</div></div>
              <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">Objetivo</div><div class="calc-res-val" id="resCalGoal">0</div></div>
              <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">Proteína (g)</div><div class="calc-res-val" id="resProt">0</div></div>
              <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">Carbos (g)</div><div class="calc-res-val" id="resCarbs">0</div></div>
              <div class="calc-res-box"><div style="font-size:11px;color:var(--chalk-dust);">Grasas (g)</div><div class="calc-res-val" id="resFats">0</div></div>
            </div>
          </div>
        </details>
      ` : ''}
    `;

    bindCalculatorEvents(container);
  } else {
    // Auto-rellenar si el usuario actualizó su peso corporal en el perfil
    const bwInput = container.querySelector('#calcBw');
    if (bwInput && !bwInput.value && defaultBw) bwInput.value = defaultBw;
  }
}

function roundTo25(val) {
  return Math.round(val / 2.5) * 2.5;
}

function bindCalculatorEvents(container) {
  // 1) 1RM y tabla de porcentajes
  const update1rm = () => {
    const w = parseFloat(container.querySelector('#calc1rmWeight').value) || 0;
    const r = parseFloat(container.querySelector('#calc1rmReps').value) || 1;
    const rpe = parseFloat(container.querySelector('#calc1rmRpe').value) || 10;
    const e1rm = calcE1RM(w, r, rpe);
    container.querySelector('#res1rmValue').textContent = `${e1rm.toFixed(1)} kg`;

    const leftPcts = [100, 95, 90, 85, 80, 75];
    const rightPcts = [72.5, 70, 65, 60, 55, 50];
    container.querySelector('#pctTableBody').innerHTML = leftPcts
      .map((lp, idx) => {
        const rp = rightPcts[idx];
        return `
          <tr>
            <td><strong>${lp}%</strong></td>
            <td class="mono-input">${roundTo25((e1rm * lp) / 100)} kg</td>
            <td><strong>${rp}%</strong></td>
            <td class="mono-input">${roundTo25((e1rm * rp) / 100)} kg</td>
          </tr>
        `;
      })
      .join('');
  };
  container.querySelector('#calc1rmWeight').addEventListener('input', update1rm);
  container.querySelector('#calc1rmReps').addEventListener('input', update1rm);
  container.querySelector('#calc1rmRpe').addEventListener('change', update1rm);
  update1rm();

  // 2) Coeficientes IPF
  container.querySelector('#btnCalculateCoeff').addEventListener('click', () => {
    const gender = container.querySelector('#calcGender').value;
    const equip = container.querySelector('#calcEquip').value;
    const event = container.querySelector('#calcEvent').value;
    const bw = parseFloat(container.querySelector('#calcBw').value);
    const total = parseFloat(container.querySelector('#calcTotal').value);
    if (!bw || !total || bw <= 0 || total <= 0) {
      container.querySelector('#resDots').textContent = '0.00';
      container.querySelector('#resGL').textContent = '0.00';
      container.querySelector('#resWilks').textContent = '0.00';
      return;
    }
    container.querySelector('#resDots').textContent = event === 'bench' ? 'N/A' : calcDots(bw, total, gender).toFixed(2);
    container.querySelector('#resGL').textContent = calcIpfGl(bw, total, gender, equip, event).toFixed(2);
    container.querySelector('#resWilks').textContent = event === 'bench' ? 'N/A' : calcWilks2020(bw, total, gender).toFixed(2);
  });

  // 3) Cargador de discos standalone
  const updatePlates = () => {
    const w = parseFloat(container.querySelector('#plStandaloneWeight').value) || 0;
    const bar = parseFloat(container.querySelector('#plStandaloneBar').value) || 20;
    const collars = container.querySelector('#plStandaloneCollars').value === '1';
    container.querySelector('#plStandaloneDiagram').innerHTML = renderBarbellHtml(w, bar, collars);
  };
  container.querySelector('#plStandaloneWeight').addEventListener('input', updatePlates);
  container.querySelector('#plStandaloneBar').addEventListener('change', updatePlates);
  container.querySelector('#plStandaloneCollars').addEventListener('change', updatePlates);
  updatePlates();

  // 4) Planificador de intentos (S / B / D)
  container.querySelector('#btnCalcAttempts').addEventListener('click', () => {
    const sq = parseFloat(container.querySelector('#attTargetSq').value) || 0;
    const bp = parseFloat(container.querySelector('#attTargetBp').value) || 0;
    const dl = parseFloat(container.querySelector('#attTargetDl').value) || 0;
    const resEl = container.querySelector('#attemptsResult');

    if (sq <= 0 && bp <= 0 && dl <= 0) {
      resEl.innerHTML = `<p style="color:var(--plate-red);font-size:13px;">Ingresa al menos un tercer intento proyectado.</p>`;
      return;
    }

    const lifts = [
      { label: 'Sentadilla', target: sq, color: 'var(--plate-blue)', openerPcts: [89, 91, 92], secondPcts: [95, 96, 97], thirdPcts: [99, 100, 102] },
      { label: 'Press Banca', target: bp, color: 'var(--plate-yellow)', openerPcts: [90, 91.5, 93], secondPcts: [95.5, 97, 98], thirdPcts: [99, 100, 101.5] },
      { label: 'Peso Muerto', target: dl, color: 'var(--plate-red)', openerPcts: [89, 91, 92], secondPcts: [95, 96, 97.5], thirdPcts: [99, 100, 102] }
    ].filter((l) => l.target > 0);

    const makeCards = (target, pcts) =>
      pcts
        .map((pct) => {
          const kg = Math.floor((target * (pct / 100)) / 2.5) * 2.5;
          const lb = (kg * 2.20462).toFixed(1);
          return `
            <div class="attempt-box ${pct === 100 ? 'is-target' : ''}">
              <span class="attempt-pct">${pct}%</span>
              <div>
                <div class="attempt-kg">${kg} kg</div>
                <div class="attempt-lb">${lb} lb</div>
              </div>
            </div>
          `;
        })
        .join('');

    const totalTarget = sq + bp + dl;
    const bw = parseFloat(container.querySelector('#calcBw')?.value) || 0;
    const gender = container.querySelector('#calcGender')?.value || 'male';
    const totalLine =
      sq > 0 && bp > 0 && dl > 0
        ? `<div class="calc-res-box" style="margin-bottom:16px;">
             <div style="font-size:11px;color:var(--chalk-dust);text-transform:uppercase;">Total Proyectado (3er Intento)</div>
             <div class="calc-res-val">${totalTarget.toFixed(1)} kg</div>
             ${bw > 0 ? `<div style="font-size:12px;color:var(--chalk-dust);margin-top:4px;">DOTS: ${calcDots(bw, totalTarget, gender).toFixed(2)} · IPF GL: ${calcIpfGl(bw, totalTarget, gender).toFixed(2)}</div>` : ''}
           </div>`
        : '';

    resEl.innerHTML =
      totalLine +
      lifts
        .map(
          (l) => `
        <div style="border-top:2px solid ${l.color};padding-top:12px;margin-bottom:18px;">
          <h4 style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:${l.color};margin:0 0 10px;">${escapeHtml(l.label)} (Objetivo: ${l.target} kg)</h4>
          <div class="attempt-row-block"><div class="attempt-row-title">1er Intento (Triple sólido)</div><div class="attempt-grid">${makeCards(l.target, l.openerPcts)}</div></div>
          <div class="attempt-row-block"><div class="attempt-row-title">2do Intento (Construcción)</div><div class="attempt-grid">${makeCards(l.target, l.secondPcts)}</div></div>
          <div class="attempt-row-block"><div class="attempt-row-title">3er Intento (PR / Tope)</div><div class="attempt-grid">${makeCards(l.target, l.thirdPcts)}</div></div>
        </div>
      `
        )
        .join('');
  });

  // 5) Nutrición y Macros
  const btnCal = container.querySelector('#btnCalcCalories');
  if (btnCal) {
    btnCal.addEventListener('click', () => {
      const res = calcSafeMacros({
        weight: container.querySelector('#calcCalWeight').value,
        height: container.querySelector('#calcCalHeight').value,
        age: container.querySelector('#calcCalAge').value,
        gender: container.querySelector('#calcCalGender').value,
        activity: container.querySelector('#calcCalActivity').value,
        goal: container.querySelector('#calcCalGoal').value
      });
      if (!res) return;
      container.querySelector('#resBMR').textContent = res.bmr;
      container.querySelector('#resTDEE').textContent = res.tdee;
      container.querySelector('#resCalGoal').textContent = res.target;
      container.querySelector('#resProt').textContent = res.protein;
      container.querySelector('#resCarbs').textContent = res.carbs;
      container.querySelector('#resFats').textContent = res.fat;
    });
  }
}
