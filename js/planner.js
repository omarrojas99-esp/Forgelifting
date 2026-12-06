import {
  MOVEMENT_GROUPS,
  MOVEMENT_GROUP_MAP,
  PAIN_AREAS,
  SENSATION_LABELS,
  RPE_VALUES,
  EXERCISE_LIBRARY
} from './config.js';
import {
  escapeHtml,
  getWeekday,
  parseFirstNumber,
  parseRestSeconds,
  calcE1RM,
  calcPlateBreakdown,
  sanitizeUrl,
  showToast,
  showConfirm,
  showPrompt,
  openModal
} from './utils.js';
import {
  createEmptyLift,
  createEmptyWeek,
  createEmptyBlock,
  createEmptyLiftLog,
  createEmptyWeekLog,
  createEmptyBlockLog,
  makeId
} from './migration.js';
import {
  saveRoutineIndex,
  saveBlock,
  deleteBlockDocs,
  saveBlockLog,
  markAthleteFeedback,
  scheduleSave
} from './firebase.js';
import { exportBlockToCSV, printBlockAsPDF } from './export.js';
import { openExerciseByName } from './library.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function renderPlannerSkeleton() {
  const blockTabs = document.getElementById('blockTabs');
  const blockActions = document.getElementById('blockActions');
  const weekTabs = document.getElementById('weekTabs');
  const weekContent = document.getElementById('weekContent');

  if (blockTabs) {
    blockTabs.innerHTML = `
      <div class="skeleton" style="width:110px;height:34px;"></div>
      <div class="skeleton" style="width:110px;height:34px;"></div>
    `;
  }
  if (blockActions) blockActions.innerHTML = '';
  if (weekTabs) {
    weekTabs.innerHTML = Array.from({ length: 6 })
      .map(() => `<div class="skeleton skeleton-circle" style="width:42px;height:42px;flex:0 0 auto;"></div>`)
      .join('');
  }
  if (weekContent) {
    weekContent.innerHTML = `
      <div class="skeleton-card" style="margin-bottom:16px;">
        <div class="skeleton skeleton-line" style="width:40%;height:18px;margin-bottom:10px;"></div>
        <div class="skeleton skeleton-line" style="width:70%;height:14px;"></div>
      </div>
      <div class="skeleton-grid">
        ${Array.from({ length: 3 })
          .map(
            () => `
          <div class="skeleton-card">
            <div class="skeleton skeleton-line" style="width:55%;height:20px;margin-bottom:14px;"></div>
            <div class="skeleton skeleton-line" style="width:100%;height:36px;margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:100%;height:36px;margin-bottom:10px;"></div>
            <div class="skeleton skeleton-line" style="width:85%;height:54px;"></div>
          </div>`
          )
          .join('')}
      </div>
    `;
  }
}

export function openPlateLoaderModal(initialWeight = 100) {
  const startW = Number(initialWeight) > 0 ? Number(initialWeight) : 100;
  openModal({
    title: 'Cargador Visual de Discos (IPF)',
    html: `
      <div class="field-group-3" style="margin-bottom:12px;">
        <div class="field">
          <label>Peso Total (kg)</label>
          <input type="number" id="plModalWeight" value="${escapeHtml(startW)}" step="2.5" min="20">
        </div>
        <div class="field">
          <label>Barra (kg)</label>
          <select id="plModalBar">
            <option value="20" selected>20 kg (Estándar)</option>
            <option value="15">15 kg (Mujer)</option>
          </select>
        </div>
        <div class="field">
          <label>Collarines</label>
          <select id="plModalCollars">
            <option value="0" selected>Sin collarines</option>
            <option value="1">Comp. (5 kg)</option>
          </select>
        </div>
      </div>
      <div id="plModalDiagram"></div>
    `,
    onMount: (body) => {
      const render = () => {
        const w = parseFloat(body.querySelector('#plModalWeight').value) || 0;
        const bar = parseFloat(body.querySelector('#plModalBar').value) || 20;
        const collars = body.querySelector('#plModalCollars').value === '1';
        body.querySelector('#plModalDiagram').innerHTML = renderBarbellHtml(w, bar, collars);
      };
      body.querySelector('#plModalWeight').addEventListener('input', render);
      body.querySelector('#plModalBar').addEventListener('change', render);
      body.querySelector('#plModalCollars').addEventListener('change', render);
      render();
    }
  });
}

export function renderBarbellHtml(targetKg, barKg = 20, useCollars = false) {
  const { perSide, achievedKg, remainderKg } = calcPlateBreakdown(targetKg, barKg, useCollars);
  const platesLeft = [...perSide]
    .reverse()
    .map((p) => `<div class="plate-disc plate-${p.weight}">${p.label}</div>`)
    .join('');
  const platesRight = perSide
    .map((p) => `<div class="plate-disc plate-${p.weight}">${p.label}</div>`)
    .join('');

  const summary = perSide.length
    ? perSide.map((p) => `${p.weight} kg`).join(' + ')
    : 'Solo barra';

  return `
    <div class="barbell-visual">
      ${platesLeft}
      <div class="barbell-sleeve"></div>
      <div class="barbell-shaft"></div>
      <div class="barbell-sleeve"></div>
      ${platesRight}
    </div>
    <div style="margin-top:10px;font-size:12.5px;color:var(--chalk-dust);text-align:center;">
      <strong style="color:var(--gold);">Por cada lado:</strong> ${escapeHtml(summary)}
      <div style="margin-top:4px;">
        Peso cargado: <strong style="color:var(--chalk);">${achievedKg} kg</strong>
        ${Math.abs(remainderKg) >= 0.01 ? `<span style="color:var(--plate-yellow);"> (Diferencia: ${remainderKg > 0 ? '+' : ''}${remainderKg} kg)</span>` : ''}
      </div>
    </div>
  `;
}

export function createPlannerController(ctx) {
  const blockTabsEl = document.getElementById('blockTabs');
  const blockActionsEl = document.getElementById('blockActions');
  const weekTabsEl = document.getElementById('weekTabs');
  const weekContentEl = document.getElementById('weekContent');

  function getActiveBlock() {
    return ctx.state.blocksById[ctx.state.currentBlockId] || null;
  }

  function getActiveLog() {
    const id = ctx.state.currentBlockId;
    if (!ctx.state.logsById[id]) {
      ctx.state.logsById[id] = createEmptyBlockLog(id);
    }
    return ctx.state.logsById[id];
  }

  function ensureWeek(block, w) {
    if (!block.weeks) block.weeks = {};
    if (!block.weeks[w]) block.weeks[w] = createEmptyWeek(true);
    if (!block.weeks[w].categories) {
      block.weeks[w].categories = { sentadilla: [], pressBanca: [], pesoMuerto: [] };
    }
    for (const g of MOVEMENT_GROUPS) {
      if (!Array.isArray(block.weeks[w].categories[g.key])) {
        block.weeks[w].categories[g.key] = [];
      }
    }
    return block.weeks[w];
  }

  function ensureWeekLog(logDoc, w) {
    if (!logDoc.weeks) logDoc.weeks = {};
    if (!logDoc.weeks[w]) logDoc.weeks[w] = createEmptyWeekLog();
    if (!logDoc.weeks[w].lifts) logDoc.weeks[w].lifts = {};
    if (!logDoc.weeks[w].checkin) logDoc.weeks[w].checkin = createEmptyWeekLog().checkin;
    if (!Array.isArray(logDoc.weeks[w].checkin.molestias)) {
      logDoc.weeks[w].checkin.molestias = [];
    }
    return logDoc.weeks[w];
  }

  function ensureLiftLog(weekLog, liftId) {
    if (!weekLog.lifts[liftId]) weekLog.lifts[liftId] = createEmptyLiftLog();
    if (!Array.isArray(weekLog.lifts[liftId].completedSets)) {
      weekLog.lifts[liftId].completedSets = [];
    }
    return weekLog.lifts[liftId];
  }

  function queueMetaSave() {
    const uid = ctx.state.viewedAthleteId;
    const metaSnap = clone(ctx.state.routineMeta);
    scheduleSave(`meta:${uid}`, () => saveRoutineIndex(uid, metaSnap), 600);
  }

  function queueBlockSave(blockId = ctx.state.currentBlockId) {
    if (!ctx.state.isCoach) return;
    const uid = ctx.state.viewedAthleteId;
    const block = ctx.state.blocksById[blockId];
    if (!uid || !block) return;
    const blockSnap = clone(block);
    scheduleSave(`block:${uid}:${blockId}`, () => saveBlock(uid, blockId, blockSnap));
  }

  function queueLogSave(blockId = ctx.state.currentBlockId, feedbackSummary = '') {
    const uid = ctx.state.viewedAthleteId;
    const logDoc = ctx.state.logsById[blockId];
    if (!uid || !logDoc) return;
    const logSnap = clone(logDoc);
    const shouldNotifyCoach = !ctx.state.isCoach;
    const weekNum = ctx.state.currentWeek;
    const blockName = ctx.state.blocksById[blockId]?.name || 'Bloque';

    scheduleSave(`log:${uid}:${blockId}`, async () => {
      await saveBlockLog(uid, blockId, logSnap);
      if (shouldNotifyCoach) {
        const msg = feedbackSummary || `${blockName} · Semana ${weekNum}`;
        await markAthleteFeedback(uid, msg);
      }
    });
  }

  function renderBlockBar() {
    const meta = ctx.state.routineMeta;
    if (!meta || !Array.isArray(meta.blockOrder)) {
      blockTabsEl.innerHTML = '';
      blockActionsEl.innerHTML = '';
      return;
    }

    let tabsHtml = '';
    for (const id of meta.blockOrder) {
      const summary = meta.blockSummaries?.[id] || {};
      const block = ctx.state.blocksById[id];
      const name = block?.name || summary.name || 'Bloque';
      const status = block?.status || summary.status || 'active';
      const isActive = id === ctx.state.currentBlockId;

      tabsHtml += `
        <button type="button" class="block-tab ${isActive ? 'active' : ''}" data-block="${escapeHtml(id)}">
          ${status === 'completed' ? `<span class="block-status-dot" title="Bloque completado"></span>` : ''}
          <span>${escapeHtml(name)}</span>
          ${ctx.state.isCoach ? `<span class="block-rename-icon" data-rename-block="${escapeHtml(id)}" title="Renombrar bloque">&#9998;</span>` : ''}
        </button>
      `;
    }

    if (ctx.state.isCoach) {
      tabsHtml += `<button type="button" class="btn-add-block" id="btnAddBlock">+ Nuevo Bloque</button>`;
    }
    blockTabsEl.innerHTML = tabsHtml;

    const activeBlock = getActiveBlock();
    if (!activeBlock) {
      blockActionsEl.innerHTML = '';
      return;
    }

    const isCompleted = activeBlock.status === 'completed';
    let actionsHtml = `
      <button type="button" class="btn-secondary-action" id="btnExportPdf">Exportar PDF</button>
      <button type="button" class="btn-secondary-action" id="btnExportCsv">Exportar Excel (CSV)</button>
    `;

    if (ctx.state.isCoach) {
      actionsHtml += `
        <button type="button" class="btn-secondary-action" id="btnDuplicateBlock">Duplicar Bloque</button>
        <button type="button" class="btn-secondary-action" id="btnToggleBlockStatus">${isCompleted ? 'Reabrir Bloque' : 'Marcar Finalizado'}</button>
        ${meta.blockOrder.length > 1 ? `<button type="button" class="btn-danger" id="btnDeleteBlock">Eliminar Bloque</button>` : ''}
      `;
    }
    blockActionsEl.innerHTML = actionsHtml;
  }

  function renderWeekBar() {
    const block = getActiveBlock();
    if (!block) {
      weekTabsEl.innerHTML = '';
      return;
    }
    const total = Number(block.totalWeeks) || 8;
    let html = '';
    for (let w = 1; w <= total; w++) {
      html += `
        <button type="button" class="week-tab ${w === ctx.state.currentWeek ? 'active' : ''}" data-week="${w}" title="Semana ${w}">
          <span class="week-tab-ring"><span class="week-tab-num">${w}</span></span>
        </button>
      `;
    }
    if (ctx.state.isCoach) {
      if (total < 16) {
        html += `<button type="button" class="btn-secondary-action" id="btnAddWeek" title="Agregar semana">+ Sem</button>`;
      }
      if (total > 1) {
        html += `<button type="button" class="btn-icon-tiny danger" id="btnRemoveWeek" title="Quitar última semana">- Sem</button>`;
      }
    }
    weekTabsEl.innerHTML = html;
  }

  function hasLiftLogData(log) {
    if (!log) return false;
    return Boolean(
      (log.completedSets && log.completedSets.length) ||
      log.cargaReal ||
      log.repsReal ||
      log.rpeReal ||
      log.valoracion ||
      log.videoUrl ||
      log.comentarioAtleta ||
      log.comentarioCoach
    );
  }

  function renderLiftCard(group, lift, weekLog, indexInGroup) {
    const roAttr = ctx.state.isCoach ? '' : 'readonly';
    const liftLog = ensureLiftLog(weekLog, lift.id);
    const liftDay = getWeekday(lift.fecha);
    const prescribedSetsCount = Math.min(12, Math.max(0, parseInt(parseFirstNumber(lift.series), 10) || 0));
    const hasLog = hasLiftLogData(liftLog);

    const e1rm = calcE1RM(parseFirstNumber(liftLog.cargaReal), parseFirstNumber(liftLog.repsReal), parseFloat(liftLog.rpeReal) || 10);

    // Checkboxes de series
    let setsHtml = '';
    if (prescribedSetsCount > 0) {
      const doneList = Array.isArray(liftLog.completedSets) ? liftLog.completedSets : [];
      setsHtml = `
        <div class="field">
          <label>Series completadas (${doneList.filter(Boolean).length}/${prescribedSetsCount})</label>
          <div class="sets-check-row">
            ${Array.from({ length: prescribedSetsCount })
              .map((_, i) => {
                const isDone = Boolean(doneList[i]);
                return `<button type="button" class="set-check-chip ${isDone ? 'done' : ''}" data-action="toggle-set" data-lift-id="${escapeHtml(lift.id)}" data-set-idx="${i}">S${i + 1}${isDone ? ' ✓' : ''}</button>`;
              })
              .join('')}
          </div>
        </div>
      `;
    }

    // Discos de valoración (1-5)
    let discsHtml = '';
    for (let v = 1; v <= 5; v++) {
      discsHtml += `<button type="button" class="plate-btn ${v <= (liftLog.valoracion || 0) ? 'filled' : ''}" data-action="rate-lift" data-lift-id="${escapeHtml(lift.id)}" data-val="${v}">${v}</button>`;
    }
    const sensationText = SENSATION_LABELS[liftLog.valoracion] || 'Sin valorar';

    // Accesorios
    const accRows = (lift.accesorios || [])
      .map(
        (acc, idx) => `
      <div class="acc-row">
        <input type="text" list="exerciseSuggestions" placeholder="Ej. Spoto Press" value="${escapeHtml(acc.nombre || '')}" data-scope="acc" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-accidx="${idx}" data-accfield="nombre" ${roAttr}>
        <input type="text" class="mono-input" placeholder="Ser" value="${escapeHtml(acc.series || '')}" data-scope="acc" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-accidx="${idx}" data-accfield="series" ${roAttr}>
        <input type="text" class="mono-input" placeholder="Reps" value="${escapeHtml(acc.reps || '')}" data-scope="acc" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-accidx="${idx}" data-accfield="reps" ${roAttr}>
        <button type="button" class="btn-info-acc" data-action="open-acc-info" data-acc-name="${escapeHtml(acc.nombre || '')}" title="Ver técnica en biblioteca">?</button>
        ${ctx.state.isCoach ? `<button type="button" class="btn-del-acc" data-action="del-acc" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-accidx="${idx}" title="Quitar accesorio">×</button>` : '<span></span>'}
      </div>`
      )
      .join('');

    const safeVideo = sanitizeUrl(liftLog.videoUrl);

    return `
      <article class="lift-card lift-${escapeHtml(group.color)}" data-lift-card="${escapeHtml(lift.id)}">
        <div class="lift-card-header">
          <input type="text" class="lift-title-input" value="${escapeHtml(lift.title || group.defaultTitle)}" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="title" ${roAttr} aria-label="Nombre del movimiento">
          ${ctx.state.isCoach ? `
            <div class="lift-card-tools">
              <button type="button" class="btn-icon-tiny" data-action="dup-lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" title="Duplicar sesión">Duplicar</button>
              <button type="button" class="btn-icon-tiny danger" data-action="del-lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" title="Eliminar sesión">×</button>
            </div>
          ` : `<span style="font-size:11px;color:var(--chalk-dust);">Sesión ${indexInGroup + 1}</span>`}
        </div>

        <div class="field">
          <label>
            <span>Fecha del movimiento</span>
            <span class="weekday-tag" data-weekday-for="${escapeHtml(lift.id)}" style="color:var(--gold);">${escapeHtml(liftDay)}</span>
          </label>
          <input type="date" value="${escapeHtml(lift.fecha || '')}" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="fecha" ${roAttr}>
        </div>

        <div class="field-group">
          <div class="field"><label>Series</label><input type="text" class="mono-input" value="${escapeHtml(lift.series || '')}" placeholder="4" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="series" ${roAttr}></div>
          <div class="field"><label>Reps</label><input type="text" class="mono-input" value="${escapeHtml(lift.reps || '')}" placeholder="5" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="reps" ${roAttr}></div>
          <div class="field">
            <label>
              <span>Carga</span>
              <button type="button" class="inline-tool-btn" data-action="plate-loader" data-lift-id="${escapeHtml(lift.id)}" data-group="${escapeHtml(group.key)}" title="Ver discos por lado">Discos</button>
            </label>
            <input type="text" class="mono-input" value="${escapeHtml(lift.carga || '')}" placeholder="180 kg" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="carga" ${roAttr}>
          </div>
          <div class="field"><label>RPE / % Obj.</label><input type="text" class="mono-input" value="${escapeHtml(lift.rpeObjetivo || '')}" placeholder="RPE 8" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="rpeObjetivo" ${roAttr}></div>
        </div>

        <div class="field-group-2">
          <div class="field"><label>Materiales</label><input type="text" value="${escapeHtml(lift.materiales || '')}" placeholder="Cinto / Rodilleras" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="materiales" ${roAttr}></div>
          <div class="field">
            <label>
              <span>Descanso</span>
              <button type="button" class="inline-tool-btn" data-action="start-rest" data-lift-id="${escapeHtml(lift.id)}" data-group="${escapeHtml(group.key)}" title="Iniciar cronómetro">Timer</button>
            </label>
            <input type="text" value="${escapeHtml(lift.descanso || '')}" placeholder="3-5 min" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="descanso" ${roAttr}>
          </div>
        </div>

        <div class="field-group-2">
          <div class="field"><label>Método</label><input type="text" value="${escapeHtml(lift.metodo || '')}" placeholder="Pausa 2s / Tempo" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="metodo" ${roAttr}></div>
          <div class="field"><label>Hype / Mentalidad</label><input type="text" value="${escapeHtml(lift.hype || '')}" placeholder="Control técnico" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="hype" ${roAttr}></div>
        </div>

        <div class="field">
          <label>Notas del Entrenador</label>
          <textarea rows="2" data-scope="lift" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}" data-field="sugerencia" ${roAttr}>${escapeHtml(lift.sugerencia || '')}</textarea>
        </div>

        <div class="accessories-section">
          <div class="accessories-header">
            <span>Accesorios específicos</span>
            ${ctx.state.isCoach ? `<button type="button" class="btn-add-acc" data-action="add-acc" data-group="${escapeHtml(group.key)}" data-lift-id="${escapeHtml(lift.id)}">+ Agregar Slot</button>` : ''}
          </div>
          <div>${accRows || `<p style="font-size:12px;color:var(--chalk-dust);margin:0;">Sin accesorios asignados.</p>`}</div>
        </div>

        <!-- REGISTRO REAL Y FEEDBACK DEL ATLETA -->
        <details class="athlete-log-box" ${!ctx.state.isCoach || hasLog ? 'open' : ''}>
          <summary>
            <span>Mi Registro y Feedback</span>
            <span class="log-status-pill ${hasLog ? 'has-data' : ''}">${hasLog ? 'Con registro' : 'Pendiente'}</span>
          </summary>
          <div class="athlete-log-body">
            ${setsHtml}
            <div class="field-group-3">
              <div class="field">
                <label>Carga real (kg)</label>
                <input type="text" class="mono-input" value="${escapeHtml(liftLog.cargaReal || '')}" placeholder="Ej. 182.5" data-scope="lift-log" data-lift-id="${escapeHtml(lift.id)}" data-field="cargaReal">
              </div>
              <div class="field">
                <label>Reps reales</label>
                <input type="text" class="mono-input" value="${escapeHtml(liftLog.repsReal || '')}" placeholder="Ej. 5" data-scope="lift-log" data-lift-id="${escapeHtml(lift.id)}" data-field="repsReal">
              </div>
              <div class="field">
                <label>RPE real</label>
                <select data-scope="lift-log" data-lift-id="${escapeHtml(lift.id)}" data-field="rpeReal">
                  <option value="">--</option>
                  ${RPE_VALUES.map((r) => `<option value="${r}" ${String(liftLog.rpeReal) === r ? 'selected' : ''}>RPE ${r}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="e1rm-badge" data-e1rm-for="${escapeHtml(lift.id)}" style="${e1rm > 0 ? '' : 'display:none;'}">
              e1RM estimado: <strong>${e1rm} kg</strong>
            </div>

            <div class="plate-rating-wrap">
              <div class="plate-rating-row">
                <span style="font-size:11px;text-transform:uppercase;color:var(--chalk-dust);font-weight:700;">Sensación (1 Muy pesada · 5 Óptima)</span>
                <span class="sensation-caption">${escapeHtml(sensationText)}</span>
              </div>
              <div class="plate-rating">${discsHtml}</div>
            </div>

            <div class="field">
              <label>Enlace de video técnico (Drive / YouTube / IG)</label>
              <div class="video-link-row">
                <input type="url" value="${escapeHtml(liftLog.videoUrl || '')}" placeholder="https://..." data-scope="lift-log" data-lift-id="${escapeHtml(lift.id)}" data-field="videoUrl">
                ${safeVideo ? `<a href="${escapeHtml(safeVideo)}" target="_blank" rel="noopener noreferrer" class="btn-secondary-action" style="text-decoration:none;">Abrir</a>` : ''}
              </div>
            </div>

            <div class="field">
              <label>Notas del atleta sobre este movimiento</label>
              <textarea rows="2" placeholder="Ej. Barra salió rápida, molestia leve en última serie..." data-scope="lift-log" data-lift-id="${escapeHtml(lift.id)}" data-field="comentarioAtleta">${escapeHtml(liftLog.comentarioAtleta || '')}</textarea>
            </div>

            ${(ctx.state.isCoach || liftLog.comentarioCoach) ? `
              <div class="field">
                <label style="color:var(--gold);">Corrección técnica del Coach</label>
                <textarea rows="2" placeholder="Feedback sobre el video o ejecución..." data-scope="lift-log" data-lift-id="${escapeHtml(lift.id)}" data-field="comentarioCoach" ${ctx.state.isCoach ? '' : 'readonly'}>${escapeHtml(liftLog.comentarioCoach || '')}</textarea>
              </div>
            ` : ''}
          </div>
        </details>
      </article>
    `;
  }

  function renderRatingRow(field, currentVal, labelText) {
    let btns = '';
    for (let i = 1; i <= 5; i++) {
      btns += `<button type="button" class="plate-btn ${i <= (currentVal || 0) ? 'filled' : ''}" data-action="rate-checkin" data-field="${escapeHtml(field)}" data-val="${i}">${i}</button>`;
    }
    return `
      <div class="checkin-metric-box">
        <label>${escapeHtml(labelText)}</label>
        <div class="plate-rating">${btns}</div>
      </div>
    `;
  }

  function renderWeek() {
    const block = getActiveBlock();
    if (!block) {
      weekContentEl.innerHTML = `<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);">Selecciona o crea un bloque de entrenamiento.</p></div>`;
      return;
    }
    const w = ctx.state.currentWeek;
    const week = ensureWeek(block, w);
    const logDoc = getActiveLog();
    const weekLog = ensureWeekLog(logDoc, w);
    const roAttr = ctx.state.isCoach ? '' : 'readonly';
    const startDay = getWeekday(week.fechaInicio);

    const headerHtml = `
      <div class="week-header-bar">
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;flex:1;">
          <div class="field" style="min-width:190px;max-width:220px;">
            <label>
              <span>Inicio de Semana ${w}</span>
              <span id="weekStartWeekday" style="color:var(--gold);">${escapeHtml(startDay)}</span>
            </label>
            <input type="date" id="weekStartDate" value="${escapeHtml(week.fechaInicio || '')}" ${roAttr}>
          </div>
          <div class="field" style="min-width:220px;flex:1;">
            <label>Objetivo / Nota de la semana</label>
            <input type="text" id="weekNoteInput" value="${escapeHtml(week.notaSemana || '')}" placeholder="Ej. Acumulación · Controlar RPE" ${roAttr}>
          </div>
        </div>
        ${ctx.state.isCoach ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${w > 1 ? `<button type="button" class="btn-secondary-action" id="btnCopyPrevWeek">Copiar Semana ${w - 1}</button>` : ''}
            <button type="button" class="btn-danger" id="btnClearWeek">Limpiar Semana</button>
          </div>
        ` : ''}
      </div>
    `;

    const groupsHtml = MOVEMENT_GROUPS.map((group) => {
      const lifts = week.categories[group.key] || [];
      const cardsHtml = lifts.length
        ? lifts.map((lift, idx) => renderLiftCard(group, lift, weekLog, idx)).join('')
        : `<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);font-size:13px;">No hay sesiones de ${escapeHtml(group.label)} esta semana.</p></div>`;

      return `
        <section class="movement-group group-${escapeHtml(group.color)}">
          <div class="movement-group-header">
            <div class="movement-group-title">
              <span class="lift-icon">${group.icon}</span>
              <h2>${escapeHtml(group.label)} (${lifts.length})</h2>
            </div>
            ${ctx.state.isCoach ? `<button type="button" class="btn-add-acc" data-action="add-lift" data-group="${escapeHtml(group.key)}">+ Agregar sesión</button>` : ''}
          </div>
          <div class="lifts-grid">${cardsHtml}</div>
        </section>
      `;
    }).join('');

    const ck = weekLog.checkin;
    const painChipsHtml = PAIN_AREAS.map((area) => {
      const active = ck.molestias.includes(area);
      return `<button type="button" class="btn-chip ${active ? 'pain-active' : ''}" data-action="toggle-pain" data-area="${escapeHtml(area)}">${escapeHtml(area)}</button>`;
    }).join('');

    const checkinHtml = `
      <section class="feedback-card">
        <h2>Check-in Semanal del Atleta (Semana ${w})</h2>
        <div class="checkin-metrics-grid">
          <div class="checkin-metric-box">
            <label>Peso Corporal Promedio (kg)</label>
            <input type="number" step="0.1" class="mono-input" id="checkinBodyweight" value="${escapeHtml(ck.pesoCorporal || '')}" placeholder="Ej. 82.4">
          </div>
          ${renderRatingRow('sueno', ck.sueno, 'Calidad de Sueño (1-5)')}
          ${renderRatingRow('fatiga', ck.fatiga, 'Energía / Recuperación (1-5)')}
          ${renderRatingRow('estres', ck.estres, 'Control de Estrés (1-5)')}
          ${renderRatingRow('valoracion', ck.valoracion, 'Sensación Global Semana (1-5)')}
        </div>
        <div class="field" style="margin-bottom:12px;">
          <label>Zonas con molestias o sobrecarga</label>
          <div class="chips-wrap">${painChipsHtml}</div>
        </div>
        <div class="field">
          <label>Comentarios generales de la semana</label>
          <textarea rows="3" id="checkinComment" placeholder="¿Cómo respondió tu cuerpo, apetito, técnica o dolores esta semana?">${escapeHtml(ck.comentario || '')}</textarea>
        </div>
      </section>
    `;

    weekContentEl.innerHTML = headerHtml + groupsHtml + checkinHtml;
  }

  function renderAll() {
    renderBlockBar();
    renderWeekBar();
    renderWeek();
  }

  // --- Eventos de Bloques ---
  blockTabsEl.addEventListener('click', async (e) => {
    const renameEl = e.target.closest('[data-rename-block]');
    if (renameEl) {
      if (!ctx.state.isCoach) return;
      const id = renameEl.dataset.renameBlock;
      const block = await ctx.ensureBlockLoaded(id);
      const nextName = await showPrompt({
        title: 'Renombrar bloque',
        defaultValue: block?.name || '',
        placeholder: 'Nombre del bloque'
      });
      if (nextName && nextName.trim()) {
        block.name = nextName.trim();
        ctx.state.routineMeta.blockSummaries[id].name = block.name;
        renderBlockBar();
        queueBlockSave(id);
        queueMetaSave();
      }
      return;
    }

    if (e.target.id === 'btnAddBlock') {
      if (!ctx.state.isCoach) return;
      const defaultName = `Bloque ${ctx.state.routineMeta.blockOrder.length + 1}`;
      openModal({
        title: 'Crear Nuevo Bloque',
        html: `
          <div class="field" style="margin-bottom:12px;">
            <label>Nombre del bloque</label>
            <input type="text" id="newBlockName" value="${escapeHtml(defaultName)}">
          </div>
          <div class="field" style="margin-bottom:16px;">
            <label>Duración (semanas)</label>
            <select id="newBlockWeeks">
              ${[4, 5, 6, 8, 10, 12].map((n) => `<option value="${n}" ${n === 8 ? 'selected' : ''}>${n} semanas</option>`).join('')}
            </select>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-secondary-action" id="cancelNewBlock">Cancelar</button>
            <button type="button" class="btn-auth" id="confirmNewBlock">Crear Bloque</button>
          </div>
        `,
        onMount: (body, close) => {
          body.querySelector('#cancelNewBlock').addEventListener('click', () => close(null));
          body.querySelector('#confirmNewBlock').addEventListener('click', async () => {
            const name = body.querySelector('#newBlockName').value.trim() || defaultName;
            const weeksCount = parseInt(body.querySelector('#newBlockWeeks').value, 10) || 8;
            close(null);
            const newBlock = createEmptyBlock(name, weeksCount);
            ctx.state.blocksById[newBlock.id] = newBlock;
            ctx.state.logsById[newBlock.id] = createEmptyBlockLog(newBlock.id);
            ctx.state.routineMeta.blockOrder.push(newBlock.id);
            ctx.state.routineMeta.activeBlockId = newBlock.id;
            ctx.state.routineMeta.blockSummaries[newBlock.id] = {
              name: newBlock.name,
              totalWeeks: newBlock.totalWeeks,
              status: 'active'
            };
            ctx.state.currentBlockId = newBlock.id;
            ctx.state.currentWeek = 1;
            renderAll();
            queueBlockSave(newBlock.id);
            queueMetaSave();
            showToast(`Bloque "${name}" creado.`, 'success');
          });
        }
      });
      return;
    }

    const tabBtn = e.target.closest('.block-tab');
    if (tabBtn) {
      const nextId = tabBtn.dataset.block;
      if (nextId === ctx.state.currentBlockId) return;
      await ctx.selectBlock(nextId);
    }
  });

  // --- Eventos de Acciones del Bloque ---
  blockActionsEl.addEventListener('click', async (e) => {
    const block = getActiveBlock();
    if (!block) return;
    const logDoc = getActiveLog();
    const athleteName = ctx.getViewedAthleteName();

    if (e.target.id === 'btnExportPdf') {
      printBlockAsPDF(block, logDoc, athleteName);
      return;
    }
    if (e.target.id === 'btnExportCsv') {
      exportBlockToCSV(block, logDoc, athleteName);
      showToast('Archivo CSV descargado.', 'success');
      return;
    }

    if (!ctx.state.isCoach) return;

    if (e.target.id === 'btnDuplicateBlock') {
      const copyName = await showPrompt({
        title: 'Duplicar Bloque',
        message: 'Se copiará toda la estructura y cargas prescritas (sin copiar el feedback del atleta).',
        defaultValue: `${block.name} (Copia)`
      });
      if (!copyName || !copyName.trim()) return;
      const newBlock = clone(block);
      newBlock.id = makeId('block');
      newBlock.name = copyName.trim();
      newBlock.status = 'active';
      newBlock.createdAt = new Date().toISOString();
      newBlock.updatedAt = new Date().toISOString();

      // Regenerar IDs únicos de movimientos dentro del bloque clonado
      for (const wKey of Object.keys(newBlock.weeks || {})) {
        const cats = newBlock.weeks[wKey].categories || {};
        for (const gKey of Object.keys(cats)) {
          cats[gKey] = (cats[gKey] || []).map((l) => ({ ...l, id: makeId('lift') }));
        }
      }

      ctx.state.blocksById[newBlock.id] = newBlock;
      ctx.state.logsById[newBlock.id] = createEmptyBlockLog(newBlock.id);
      ctx.state.routineMeta.blockOrder.push(newBlock.id);
      ctx.state.routineMeta.activeBlockId = newBlock.id;
      ctx.state.routineMeta.blockSummaries[newBlock.id] = {
        name: newBlock.name,
        totalWeeks: newBlock.totalWeeks,
        status: 'active'
      };
      ctx.state.currentBlockId = newBlock.id;
      ctx.state.currentWeek = 1;
      renderAll();
      queueBlockSave(newBlock.id);
      queueMetaSave();
      showToast('Bloque duplicado.', 'success');
      return;
    }

    if (e.target.id === 'btnToggleBlockStatus') {
      block.status = block.status === 'completed' ? 'active' : 'completed';
      ctx.state.routineMeta.blockSummaries[block.id].status = block.status;
      renderBlockBar();
      queueBlockSave(block.id);
      queueMetaSave();
      showToast(block.status === 'completed' ? 'Bloque marcado como finalizado.' : 'Bloque reabierto.', 'success');
      return;
    }

    if (e.target.id === 'btnDeleteBlock') {
      if (ctx.state.routineMeta.blockOrder.length <= 1) return;
      const ok = await showConfirm({
        title: 'Eliminar Bloque',
        message: `¿Seguro que deseas eliminar "${block.name}" y todos sus registros? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar Bloque',
        danger: true
      });
      if (!ok) return;

      const uid = ctx.state.viewedAthleteId;
      const delId = block.id;
      ctx.state.routineMeta.blockOrder = ctx.state.routineMeta.blockOrder.filter((id) => id !== delId);
      delete ctx.state.routineMeta.blockSummaries[delId];
      delete ctx.state.blocksById[delId];
      delete ctx.state.logsById[delId];
      const nextId = ctx.state.routineMeta.blockOrder[0];
      ctx.state.routineMeta.activeBlockId = nextId;
      await deleteBlockDocs(uid, delId);
      await saveRoutineIndex(uid, ctx.state.routineMeta);
      await ctx.selectBlock(nextId);
      showToast('Bloque eliminado.', 'success');
    }
  });

  // --- Eventos de Semanas ---
  weekTabsEl.addEventListener('click', async (e) => {
    const block = getActiveBlock();
    if (!block) return;

    if (e.target.id === 'btnAddWeek') {
      if (!ctx.state.isCoach) return;
      if ((block.totalWeeks || 8) >= 16) return;
      block.totalWeeks = (block.totalWeeks || 8) + 1;
      ensureWeek(block, block.totalWeeks);
      ctx.state.routineMeta.blockSummaries[block.id].totalWeeks = block.totalWeeks;
      ctx.state.currentWeek = block.totalWeeks;
      renderBlockBar();
      renderWeekBar();
      renderWeek();
      queueBlockSave(block.id);
      queueMetaSave();
      return;
    }

    if (e.target.id === 'btnRemoveWeek') {
      if (!ctx.state.isCoach) return;
      const total = block.totalWeeks || 8;
      if (total <= 1) return;
      const ok = await showConfirm({
        title: `Quitar Semana ${total}`,
        message: `¿Eliminar la semana ${total} de este bloque?`,
        confirmText: 'Eliminar',
        danger: true
      });
      if (!ok) return;
      delete block.weeks[total];
      block.totalWeeks = total - 1;
      ctx.state.routineMeta.blockSummaries[block.id].totalWeeks = block.totalWeeks;
      if (ctx.state.currentWeek > block.totalWeeks) ctx.state.currentWeek = block.totalWeeks;
      renderWeekBar();
      renderWeek();
      queueBlockSave(block.id);
      queueMetaSave();
      return;
    }

    const weekBtn = e.target.closest('.week-tab');
    if (weekBtn) {
      ctx.state.currentWeek = parseInt(weekBtn.dataset.week, 10);
      renderWeekBar();
      renderWeek();
    }
  });

  // --- Inputs dentro de la Semana (sin perder foco) ---
  weekContentEl.addEventListener('input', (e) => {
    const t = e.target;
    const block = getActiveBlock();
    if (!block) return;
    const w = ctx.state.currentWeek;
    const week = ensureWeek(block, w);
    const logDoc = getActiveLog();
    const weekLog = ensureWeekLog(logDoc, w);

    // Cabecera de semana (solo coach)
    if (t.id === 'weekStartDate' && ctx.state.isCoach) {
      week.fechaInicio = t.value;
      const wdEl = document.getElementById('weekStartWeekday');
      if (wdEl) wdEl.textContent = getWeekday(t.value);
      queueBlockSave(block.id);
      return;
    }
    if (t.id === 'weekNoteInput' && ctx.state.isCoach) {
      week.notaSemana = t.value;
      queueBlockSave(block.id);
      return;
    }

    // Campos de prescripción del movimiento (solo coach)
    if (t.dataset.scope === 'lift' && ctx.state.isCoach) {
      const { group, liftId, field } = t.dataset;
      const lift = (week.categories[group] || []).find((item) => item.id === liftId);
      if (!lift) return;
      lift[field] = t.value;
      if (field === 'fecha') {
        const tag = weekContentEl.querySelector(`[data-weekday-for="${CSS.escape(liftId)}"]`);
        if (tag) tag.textContent = getWeekday(t.value);
      }
      queueBlockSave(block.id);
      return;
    }

    // Accesorios (solo coach)
    if (t.dataset.scope === 'acc' && ctx.state.isCoach) {
      const { group, liftId, accidx, accfield } = t.dataset;
      const lift = (week.categories[group] || []).find((item) => item.id === liftId);
      const idx = parseInt(accidx, 10);
      if (!lift || !lift.accesorios || !lift.accesorios[idx]) return;
      lift.accesorios[idx][accfield] = t.value;
      queueBlockSave(block.id);
      return;
    }

    // Registro del atleta por movimiento
    if (t.dataset.scope === 'lift-log') {
      const { liftId, field } = t.dataset;
      if (field === 'comentarioCoach' && !ctx.state.isCoach) return;
      const liftLog = ensureLiftLog(weekLog, liftId);
      liftLog[field] = t.value;
      liftLog.updatedAt = new Date().toISOString();

      // Actualizar badge de e1RM en vivo
      const e1rmEl = weekContentEl.querySelector(`[data-e1rm-for="${CSS.escape(liftId)}"]`);
      if (e1rmEl) {
        const val = calcE1RM(
          parseFirstNumber(liftLog.cargaReal),
          parseFirstNumber(liftLog.repsReal),
          parseFloat(liftLog.rpeReal) || 10
        );
        if (val > 0) {
          e1rmEl.style.display = 'inline-flex';
          e1rmEl.innerHTML = `e1RM estimado: <strong>${val} kg</strong>`;
        } else {
          e1rmEl.style.display = 'none';
        }
      }
      queueLogSave(block.id);
      return;
    }

    // Check-in semanal
    if (t.id === 'checkinBodyweight') {
      weekLog.checkin.pesoCorporal = t.value;
      weekLog.checkin.updatedAt = new Date().toISOString();
      queueLogSave(block.id);
      return;
    }
    if (t.id === 'checkinComment') {
      weekLog.checkin.comentario = t.value;
      weekLog.checkin.updatedAt = new Date().toISOString();
      queueLogSave(block.id);
    }
  });

  // --- Select de RPE real (change event) ---
  weekContentEl.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.scope !== 'lift-log') return;
    const block = getActiveBlock();
    if (!block) return;
    const weekLog = ensureWeekLog(getActiveLog(), ctx.state.currentWeek);
    const liftLog = ensureLiftLog(weekLog, t.dataset.liftId);
    liftLog[t.dataset.field] = t.value;
    liftLog.updatedAt = new Date().toISOString();

    const e1rmEl = weekContentEl.querySelector(`[data-e1rm-for="${CSS.escape(t.dataset.liftId)}"]`);
    if (e1rmEl) {
      const val = calcE1RM(
        parseFirstNumber(liftLog.cargaReal),
        parseFirstNumber(liftLog.repsReal),
        parseFloat(liftLog.rpeReal) || 10
      );
      if (val > 0) {
        e1rmEl.style.display = 'inline-flex';
        e1rmEl.innerHTML = `e1RM estimado: <strong>${val} kg</strong>`;
      } else {
        e1rmEl.style.display = 'none';
      }
    }
    queueLogSave(block.id);
  });

  // --- Botones dentro de la Semana ---
  weekContentEl.addEventListener('click', async (e) => {
    const block = getActiveBlock();
    if (!block) return;
    const w = ctx.state.currentWeek;
    const week = ensureWeek(block, w);
    const logDoc = getActiveLog();
    const weekLog = ensureWeekLog(logDoc, w);

    // Copiar semana anterior (coach)
    if (e.target.id === 'btnCopyPrevWeek') {
      if (!ctx.state.isCoach || w <= 1) return;
      const ok = await showConfirm({
        title: `Copiar Semana ${w - 1}`,
        message: `Se reemplazarán las sesiones prescritas de la Semana ${w} con una copia de la Semana ${w - 1} (las fechas se dejarán vacías).`,
        confirmText: 'Copiar Semana'
      });
      if (!ok) return;
      const prev = ensureWeek(block, w - 1);
      const copied = clone(prev);
      copied.fechaInicio = '';
      for (const g of MOVEMENT_GROUPS) {
        copied.categories[g.key] = (copied.categories[g.key] || []).map((l) => ({
          ...l,
          id: makeId('lift'),
          fecha: ''
        }));
      }
      block.weeks[w] = copied;
      renderWeek();
      queueBlockSave(block.id);
      showToast(`Semana ${w - 1} copiada a Semana ${w}.`, 'success');
      return;
    }

    // Limpiar semana (ESTRICTAMENTE solo coach)
    if (e.target.id === 'btnClearWeek') {
      if (!ctx.state.isCoach) return;
      const ok = await showConfirm({
        title: `Limpiar Semana ${w}`,
        message: 'Se vaciarán las cargas, series, accesorios y notas prescritas de esta semana.',
        confirmText: 'Limpiar',
        danger: true
      });
      if (!ok) return;
      block.weeks[w] = createEmptyWeek(true);
      renderWeek();
      queueBlockSave(block.id);
      showToast(`Semana ${w} limpiada.`, 'info');
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'add-lift') {
      if (!ctx.state.isCoach) return;
      const groupKey = actionEl.dataset.group;
      const group = MOVEMENT_GROUP_MAP[groupKey];
      const count = week.categories[groupKey].length + 1;
      const newLift = createEmptyLift(groupKey, `${group.defaultTitle} (Día ${count})`);
      week.categories[groupKey].push(newLift);
      renderWeek();
      queueBlockSave(block.id);
      return;
    }

    if (action === 'dup-lift') {
      if (!ctx.state.isCoach) return;
      const { group, liftId } = actionEl.dataset;
      const list = week.categories[group] || [];
      const src = list.find((l) => l.id === liftId);
      if (!src) return;
      const copy = clone(src);
      copy.id = makeId('lift');
      copy.title = `${copy.title || 'Sesión'} (Copia)`;
      list.push(copy);
      renderWeek();
      queueBlockSave(block.id);
      return;
    }

    if (action === 'del-lift') {
      if (!ctx.state.isCoach) return;
      const { group, liftId } = actionEl.dataset;
      const ok = await showConfirm({
        title: 'Eliminar sesión',
        message: '¿Quitar esta sesión de la semana?',
        confirmText: 'Eliminar',
        danger: true
      });
      if (!ok) return;
      week.categories[group] = (week.categories[group] || []).filter((l) => l.id !== liftId);
      renderWeek();
      queueBlockSave(block.id);
      return;
    }

    if (action === 'add-acc') {
      if (!ctx.state.isCoach) return;
      const { group, liftId } = actionEl.dataset;
      const lift = (week.categories[group] || []).find((l) => l.id === liftId);
      if (!lift) return;
      if (!Array.isArray(lift.accesorios)) lift.accesorios = [];
      lift.accesorios.push({ nombre: '', series: '', reps: '' });
      renderWeek();
      queueBlockSave(block.id);
      return;
    }

    if (action === 'del-acc') {
      if (!ctx.state.isCoach) return;
      const { group, liftId, accidx } = actionEl.dataset;
      const lift = (week.categories[group] || []).find((l) => l.id === liftId);
      if (!lift || !lift.accesorios) return;
      lift.accesorios.splice(parseInt(accidx, 10), 1);
      renderWeek();
      queueBlockSave(block.id);
      return;
    }

    if (action === 'open-acc-info') {
      const name = actionEl.dataset.accName || '';
      openExerciseByName(name);
      return;
    }

    if (action === 'plate-loader') {
      const { group, liftId } = actionEl.dataset;
      const lift = (week.categories[group] || []).find((l) => l.id === liftId);
      const liftLog = weekLog.lifts[liftId];
      const wNum = parseFirstNumber(liftLog?.cargaReal) || parseFirstNumber(lift?.carga) || 100;
      openPlateLoaderModal(wNum);
      return;
    }

    if (action === 'start-rest') {
      const { group, liftId } = actionEl.dataset;
      const lift = (week.categories[group] || []).find((l) => l.id === liftId);
      const seconds = parseRestSeconds(lift?.descanso);
      ctx.startRestTimer(seconds);
      return;
    }

    if (action === 'toggle-set') {
      const { liftId, setIdx } = actionEl.dataset;
      const idx = parseInt(setIdx, 10);
      const liftLog = ensureLiftLog(weekLog, liftId);
      while (liftLog.completedSets.length <= idx) liftLog.completedSets.push(false);
      liftLog.completedSets[idx] = !liftLog.completedSets[idx];
      liftLog.updatedAt = new Date().toISOString();
      renderWeek();
      queueLogSave(block.id);
      return;
    }

    if (action === 'rate-lift') {
      const { liftId, val } = actionEl.dataset;
      const liftLog = ensureLiftLog(weekLog, liftId);
      liftLog.valoracion = parseInt(val, 10);
      liftLog.updatedAt = new Date().toISOString();
      renderWeek();
      queueLogSave(block.id);
      return;
    }

    if (action === 'rate-checkin') {
      const { field, val } = actionEl.dataset;
      weekLog.checkin[field] = parseInt(val, 10);
      weekLog.checkin.updatedAt = new Date().toISOString();
      renderWeek();
      queueLogSave(block.id);
      return;
    }

    if (action === 'toggle-pain') {
      const area = actionEl.dataset.area;
      const list = weekLog.checkin.molestias;
      const idx = list.indexOf(area);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(area);
      weekLog.checkin.updatedAt = new Date().toISOString();
      renderWeek();
      queueLogSave(block.id);
    }
  });

  // Llenar datalist global para autocompletar accesorios
  const datalist = document.getElementById('exerciseSuggestions');
  if (datalist && !datalist.children.length) {
    datalist.innerHTML = EXERCISE_LIBRARY.map((ex) => `<option value="${escapeHtml(ex.name)}"></option>`).join('');
  }

  return { renderAll, renderBlockBar, renderWeekBar, renderWeek };
}
