import { IPF_WEIGHT_CLASSES } from './config.js';
import { escapeHtml } from './utils.js';

let initialized = false;
let activeLiftFilter = 'all';

const RULES_ROWS = [
  {
    cardClass: 'badge-red',
    cardLabel: '1 ROJA',
    squat: 'Falla al flexionar las rodillas y descender el cuerpo hasta que la superficie superior de las piernas en la articulación de la cadera esté por debajo del tope superior de las rodillas.',
    bench: 'La barra no se baja al pecho o área abdominal, o está tocando el cinturón.<br><br>Falta bajar la parte inferior de ambas articulaciones del codo al nivel o por debajo de la superficie superior de cada hombro.',
    deadlift: 'Falla en el bloqueo de las rodillas al finalizar el levantamiento.<br><br>El haz frontal del deltoides debe quedar detrás de la proyección imaginaria de la barra (hombros atrás).<br><br>Falta mantenerse en posición erecta.'
  },
  {
    cardClass: 'badge-blue',
    cardLabel: '2 AZUL',
    squat: 'Falla al asumir una posición erecta con las rodillas bloqueadas al comienzo o al final del levantamiento.<br><br>Doble rebote o más de un intento de recobro en la parte inferior, o cualquier movimiento de descenso durante el ascenso.',
    bench: 'Cualquier movimiento descendente de toda la barra durante el empuje.<br><br>Falla al extender por completo los brazos y bloquear codos al finalizar.<br><br><span style="color:#f3a199;">Falla en el bloqueo de los brazos antes del comando "START".</span>',
    deadlift: 'Cualquier movimiento descendente de la barra antes de alcanzar la posición final (si la barra se acomoda cuando los hombros retroceden, no es nulo).<br><br>Apoyar o sostener la barra sobre los muslos durante el levantamiento (hitching).'
  },
  {
    cardClass: 'badge-yellow',
    cardLabel: '3 AMARILLA',
    squat: 'Dar un paso adelante/atrás o mover el pie lateralmente (el balanceo punta-talón está permitido).<br><br>No respetar las órdenes del juez central ("SQUAT" / "RACK").<br><br>Contacto de los cargadores con la barra o atleta entre las órdenes.<br><br>Contacto de codos/brazos con las piernas que sirva de apoyo.<br><br>Cualquier caída o vuelco de la barra o levantamiento incompleto.',
    bench: '<span style="color:#f3a199;">Hundir</span> la barra después de haberla detenido en el pecho de forma que ayude al impulso.<br><br>No respetar las órdenes del juez central ("START" / "PRESS" / "RACK").<br><br><span style="color:#f3a199;">Despegar cabeza, hombros o glúteos del banco</span> o mover manos/pies lateralmente durante el intento.<br><br>Contacto de los pies con el banco o soportes, o contacto deliberado de la barra con los racks.<br><br>Falla en los requerimientos generales o levantamiento incompleto.',
    deadlift: 'Descender la barra antes de recibir la orden "DOWN" del juez central.<br><br>Soltar la barra de las palmas de las manos antes de que toque la plataforma.<br><br>Dar pasos hacia adelante/atrás o mover los pies lateralmente antes de la orden "DOWN".<br><br>Falla en los requerimientos generales o levantamiento incompleto.'
  }
];

export function renderRulesSection(container) {
  if (initialized) return;
  initialized = true;

  container.innerHTML = `
    <div class="section-header">
      <h2>Reglamento Técnico IPF</h2>
      <p>Comandos oficiales de jueces, tarjetas de infracciones y categorías de peso.</p>
    </div>

    <div class="rule-card">
      <h2>Comandos Oficiales del Juez Central</h2>
      <div class="calc-container">
        <div class="calc-res-box" style="text-align:left;border-left:3px solid var(--plate-blue);">
          <strong style="color:var(--plate-blue);">Sentadilla (Squat)</strong>
          <p style="margin:6px 0 0;font-size:13px;color:var(--chalk-dust);">
            1. <strong style="color:var(--chalk);">"SQUAT"</strong> (cuando estás erguido y rodillas bloqueadas).<br>
            2. <strong style="color:var(--chalk);">"RACK"</strong> (cuando terminas erguido y bloqueado).
          </p>
        </div>
        <div class="calc-res-box" style="text-align:left;border-left:3px solid var(--plate-yellow);">
          <strong style="color:var(--plate-yellow);">Press Banca (Bench Press)</strong>
          <p style="margin:6px 0 0;font-size:13px;color:var(--chalk-dust);">
            1. <strong style="color:var(--chalk);">"START"</strong> (codos bloqueados, glúteos y pies firmes).<br>
            2. <strong style="color:var(--chalk);">"PRESS"</strong> (barra inmóvil sobre el pecho).<br>
            3. <strong style="color:var(--chalk);">"RACK"</strong> (codos bloqueados tras el empuje).
          </p>
        </div>
        <div class="calc-res-box" style="text-align:left;border-left:3px solid var(--plate-red);">
          <strong style="color:var(--plate-red);">Peso Muerto (Deadlift)</strong>
          <p style="margin:6px 0 0;font-size:13px;color:var(--chalk-dust);">
            1. Sin orden de inicio.<br>
            2. <strong style="color:var(--chalk);">"DOWN"</strong> (rodillas bloqueadas, hombros atrás y postura erguida).
          </p>
        </div>
      </div>
    </div>

    <div class="rule-card">
      <h2>Tarjetas de Faltas e Infracciones</h2>
      <div class="chips-wrap" id="rulesFilterChips" style="margin-bottom:14px;">
        <button type="button" class="btn-chip active" data-rule-filter="all">Todos los movimientos</button>
        <button type="button" class="btn-chip" data-rule-filter="squat">Solo Sentadilla</button>
        <button type="button" class="btn-chip" data-rule-filter="bench">Solo Press Banca</button>
        <button type="button" class="btn-chip" data-rule-filter="deadlift">Solo Peso Muerto</button>
      </div>
      <div style="overflow-x:auto;" id="rulesTableWrap"></div>
    </div>

    <div class="rule-card">
      <h2>Categorías de Peso Oficiales IPF</h2>
      <div class="field-group-2">
        <div>
          <h4 style="color:var(--gold);margin:0 0 8px;">Masculino</h4>
          <div class="chips-wrap">
            ${IPF_WEIGHT_CLASSES.male.map((c) => `<span class="btn-chip">${escapeHtml(c)}</span>`).join('')}
          </div>
        </div>
        <div>
          <h4 style="color:var(--gold);margin:0 0 8px;">Femenino</h4>
          <div class="chips-wrap">
            ${IPF_WEIGHT_CLASSES.female.map((c) => `<span class="btn-chip">${escapeHtml(c)}</span>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#rulesFilterChips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rule-filter]');
    if (!btn) return;
    activeLiftFilter = btn.dataset.ruleFilter;
    container.querySelectorAll('[data-rule-filter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.ruleFilter === activeLiftFilter);
    });
    paintRulesTable(container);
  });

  paintRulesTable(container);
}

function paintRulesTable(container) {
  const wrap = container.querySelector('#rulesTableWrap');
  if (!wrap) return;

  const showSq = activeLiftFilter === 'all' || activeLiftFilter === 'squat';
  const showBp = activeLiftFilter === 'all' || activeLiftFilter === 'bench';
  const showDl = activeLiftFilter === 'all' || activeLiftFilter === 'deadlift';

  wrap.innerHTML = `
    <table class="ipf-table">
      <thead>
        <tr>
          <th style="width:120px;">Tarjeta</th>
          ${showSq ? '<th>Sentadilla (Squat)</th>' : ''}
          ${showBp ? '<th>Press Banca (Bench Press)</th>' : ''}
          ${showDl ? '<th>Peso Muerto (Deadlift)</th>' : ''}
        </tr>
      </thead>
      <tbody>
        ${RULES_ROWS.map(
          (row) => `
          <tr>
            <td><span class="badge-card ${row.cardClass}">${row.cardLabel}</span></td>
            ${showSq ? `<td>${row.squat}</td>` : ''}
            ${showBp ? `<td>${row.bench}</td>` : ''}
            ${showDl ? `<td>${row.deadlift}</td>` : ''}
          </tr>`
        ).join('')}
      </tbody>
    </table>
  `;
}
