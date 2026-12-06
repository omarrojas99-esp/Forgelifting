import { escapeHtml, parseFirstNumber, calcE1RM, calcDots, calcIpfGl } from './utils.js';

export function renderHistorySkeleton(container) {
  container.innerHTML = `
    <div class="section-header">
      <h2>Historial y Progresión</h2>
      <p>Cargando analítica y récords personales...</p>
    </div>
    <div class="stats-cards-grid">
      ${Array.from({ length: 4 })
        .map(
          () => `
        <div class="stat-kpi-card">
          <div class="skeleton skeleton-line" style="width:60%;height:12px;margin-bottom:10px;"></div>
          <div class="skeleton skeleton-line" style="width:45%;height:26px;"></div>
        </div>`
        )
        .join('')}
    </div>
    <div class="charts-grid">
      <div class="chart-card"><div class="skeleton" style="width:100%;height:180px;"></div></div>
      <div class="chart-card"><div class="skeleton" style="width:100%;height:180px;"></div></div>
    </div>
  `;
}

function buildLineChartSvg(seriesList, titleEmpty = 'Registra cargas y repeticiones para ver la curva') {
  const allPoints = seriesList.flatMap((s) => s.points);
  if (allPoints.length === 0) {
    return `<p style="font-size:13px;color:var(--chalk-dust);margin:24px 0;text-align:center;">${escapeHtml(titleEmpty)}</p>`;
  }

  const width = 520;
  const height = 200;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const ys = allPoints.map((p) => p.y);
  const minY = Math.floor(Math.min(...ys) * 0.92);
  const maxY = Math.ceil(Math.max(...ys) * 1.05) || minY + 10;
  const maxIdx = Math.max(1, ...seriesList.map((s) => s.points.length - 1));

  const mapX = (idx, len) => {
    if (len <= 1) return padL + innerW / 2;
    return padL + (idx / Math.max(1, maxIdx)) * innerW;
  };
  const mapY = (val) => {
    const ratio = (val - minY) / Math.max(1, maxY - minY);
    return padT + innerH - ratio * innerH;
  };

  // Grid horizontal
  const ticks = 4;
  let gridLines = '';
  for (let t = 0; t <= ticks; t++) {
    const val = Math.round(minY + ((maxY - minY) * t) / ticks);
    const y = mapY(val);
    gridLines += `
      <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#2e313a" stroke-dasharray="3 3" />
      <text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="#8d8f9a" font-size="10" font-family="JetBrains Mono, monospace">${val}</text>
    `;
  }

  const paths = seriesList
    .map((s) => {
      if (!s.points.length) return '';
      const coords = s.points.map((p, idx) => ({
        x: mapX(idx, s.points.length),
        y: mapY(p.y),
        label: p.label,
        val: p.y
      }));
      const d = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
      const dots = coords
        .map(
          (c) =>
            `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.8" fill="${s.color}"><title>${escapeHtml(s.name)}: ${c.val} (${escapeHtml(c.label)})</title></circle>`
        )
        .join('');
      return `
        <path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        ${dots}
      `;
    })
    .join('');

  const legend = seriesList
    .map(
      (s) =>
        `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--chalk-dust);margin-right:12px;">
          <span style="width:10px;height:10px;border-radius:50%;background:${s.color};display:inline-block;"></span>
          ${escapeHtml(s.name)}
        </span>`
    )
    .join('');

  return `
    <div style="margin-bottom:8px;">${legend}</div>
    <svg class="svg-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Gráfica de progreso">
      ${gridLines}
      ${paths}
    </svg>
  `;
}

export async function renderHistorySection(container, ctx) {
  if (!ctx.state.viewedAthleteId) {
    container.innerHTML = `<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);">Selecciona un atleta para visualizar su historial.</p></div>`;
    return;
  }

  renderHistorySkeleton(container);

  try {
    const { meta, blocksById, logsById } = await ctx.loadAllBlocksAndLogsForHistory();
    const order = meta?.blockOrder || [];
    if (!order.length) {
      container.innerHTML = `<div class="calc-card"><p style="margin:0;color:var(--chalk-dust);">Aún no hay bloques registrados.</p></div>`;
      return;
    }

    const best = {
      sentadilla: { e1rm: 0, detail: '-' },
      pressBanca: { e1rm: 0, detail: '-' },
      pesoMuerto: { e1rm: 0, detail: '-' }
    };

    const e1rmSeries = {
      sentadilla: [],
      pressBanca: [],
      pesoMuerto: []
    };
    const bwSeries = [];
    const blockSummaries = [];

    for (const blockId of order) {
      const block = blocksById[blockId];
      const logDoc = logsById[blockId] || { weeks: {} };
      if (!block) continue;

      const totalWeeks = Number(block.totalWeeks) || 8;
      let completedSetsCount = 0;
      let totalTonnage = 0;

      for (let w = 1; w <= totalWeeks; w++) {
        const week = block.weeks?.[w];
        const wLog = logDoc.weeks?.[w];
        if (!week) continue;

        const weekLabel = `${block.name} · S${w}`;
        const weekMax = { sentadilla: 0, pressBanca: 0, pesoMuerto: 0 };

        for (const groupKey of ['sentadilla', 'pressBanca', 'pesoMuerto']) {
          const lifts = week.categories?.[groupKey] || [];
          for (const lift of lifts) {
            const lLog = wLog?.lifts?.[lift.id];
            if (!lLog) continue;

            const doneSets = (lLog.completedSets || []).filter(Boolean).length;
            completedSetsCount += doneSets;

            const load = parseFirstNumber(lLog.cargaReal) || parseFirstNumber(lift.carga);
            const reps = parseFirstNumber(lLog.repsReal) || parseFirstNumber(lift.reps);
            const rpe = parseFloat(lLog.rpeReal) || 10;

            if (lLog.cargaReal && lLog.repsReal) {
              const setsForVol = doneSets > 0 ? doneSets : (parseFirstNumber(lift.series) || 1);
              totalTonnage += load * reps * setsForVol;
              const est = calcE1RM(load, reps, rpe);
              if (est > weekMax[groupKey]) weekMax[groupKey] = est;
              if (est > best[groupKey].e1rm) {
                best[groupKey] = {
                  e1rm: est,
                  detail: `${load} kg × ${reps} @ RPE ${rpe} (${weekLabel})`
                };
              }
            }
          }
          if (weekMax[groupKey] > 0) {
            e1rmSeries[groupKey].push({ label: weekLabel, y: weekMax[groupKey] });
          }
        }

        const bw = parseFloat(wLog?.checkin?.pesoCorporal);
        if (bw > 0) {
          bwSeries.push({ label: weekLabel, y: bw });
        }
      }

      blockSummaries.push({
        name: block.name,
        totalWeeks,
        status: block.status || 'active',
        completedSetsCount,
        totalTonnage: Math.round(totalTonnage)
      });
    }

    const projectedTotal = Math.round((best.sentadilla.e1rm + best.pressBanca.e1rm + best.pesoMuerto.e1rm) * 10) / 10;
    const profile = ctx.getViewedAthleteProfile();
    const bwRef = bwSeries.length ? bwSeries[bwSeries.length - 1].y : parseFloat(profile?.bodyweight) || 0;
    const genderRef = profile?.gender || 'male';
    const dotsVal = bwRef > 0 && projectedTotal > 0 ? calcDots(bwRef, projectedTotal, genderRef).toFixed(2) : '--';
    const glVal = bwRef > 0 && projectedTotal > 0 ? calcIpfGl(bwRef, projectedTotal, genderRef, 'classic', '3lift').toFixed(2) : '--';

    container.innerHTML = `
      <div class="section-header">
        <h2>Historial y Progresión</h2>
        <p>Métricas reales calculadas a partir de tus registros de entrenamiento y check-ins.</p>
      </div>

      <div class="stats-cards-grid">
        <div class="stat-kpi-card">
          <div class="stat-kpi-label">Mejor e1RM Sentadilla</div>
          <div class="stat-kpi-value" style="color:var(--plate-blue);">${best.sentadilla.e1rm || '--'} kg</div>
          <div class="stat-kpi-sub">${escapeHtml(best.sentadilla.detail)}</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-label">Mejor e1RM Press Banca</div>
          <div class="stat-kpi-value" style="color:var(--plate-yellow);">${best.pressBanca.e1rm || '--'} kg</div>
          <div class="stat-kpi-sub">${escapeHtml(best.pressBanca.detail)}</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-label">Mejor e1RM Peso Muerto</div>
          <div class="stat-kpi-value" style="color:var(--plate-red);">${best.pesoMuerto.e1rm || '--'} kg</div>
          <div class="stat-kpi-sub">${escapeHtml(best.pesoMuerto.detail)}</div>
        </div>
        <div class="stat-kpi-card">
          <div class="stat-kpi-label">Total Estimado / DOTS</div>
          <div class="stat-kpi-value">${projectedTotal || '--'} kg</div>
          <div class="stat-kpi-sub">DOTS: ${escapeHtml(dotsVal)} · IPF GL: ${escapeHtml(glVal)}</div>
        </div>
      </div>

      <div class="charts-grid">
        <div class="chart-card">
          <h3>Evolución de Fuerza (e1RM)</h3>
          ${buildLineChartSvg([
            { name: 'Sentadilla', color: '#5089b0', points: e1rmSeries.sentadilla },
            { name: 'Press Banca', color: '#c9a13f', points: e1rmSeries.pressBanca },
            { name: 'Peso Muerto', color: '#b3483f', points: e1rmSeries.pesoMuerto }
          ])}
        </div>
        <div class="chart-card">
          <h3>Evolución de Peso Corporal (kg)</h3>
          ${buildLineChartSvg(
            [{ name: 'Peso Corporal', color: '#d4af37', points: bwSeries }],
            'Registra tu peso corporal en el Check-in Semanal para ver la tendencia'
          )}
        </div>
      </div>

      <div class="rule-card">
        <h2>Resumen por Bloques</h2>
        <div style="overflow-x:auto;">
          <table class="ipf-table">
            <thead>
              <tr>
                <th>Bloque</th>
                <th>Estado</th>
                <th>Semanas</th>
                <th>Series Completadas</th>
                <th>Tonelaje Registrado</th>
              </tr>
            </thead>
            <tbody>
              ${blockSummaries
                .map(
                  (b) => `
                <tr>
                  <td><strong>${escapeHtml(b.name)}</strong></td>
                  <td>${b.status === 'completed' ? '<span style="color:var(--success);">Finalizado</span>' : '<span style="color:var(--gold);">Activo</span>'}</td>
                  <td>${b.totalWeeks}</td>
                  <td class="mono-input">${b.completedSetsCount}</td>
                  <td class="mono-input">${b.totalTonnage.toLocaleString('es-ES')} kg</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    console.error('Error cargando historial:', err);
    container.innerHTML = `<div class="calc-card"><p style="color:var(--plate-red);margin:0;">No se pudo cargar el historial. Verifica tu conexión e intenta nuevamente.</p></div>`;
  }
}
