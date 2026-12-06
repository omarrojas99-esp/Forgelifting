import { MOVEMENT_GROUPS } from './config.js';
import { escapeHtml } from './utils.js';

function csvCell(value) {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export function exportBlockToCSV(block, blockLog, athleteName = 'Atleta') {
  if (!block) return;
  const rows = [
    [
      'Atleta',
      'Bloque',
      'Semana',
      'Fecha Inicio',
      'Familia',
      'Movimiento',
      'Fecha Sesión',
      'Series',
      'Reps',
      'Carga Prescrita',
      'RPE/Pct Obj.',
      'Materiales',
      'Descanso',
      'Método',
      'Notas Coach',
      'Accesorios',
      'Carga Real',
      'Reps Reales',
      'RPE Real',
      'Sensación (1-5)',
      'Video Técnico',
      'Notas Atleta',
      'Corrección Coach',
      'Check-in Peso Corp.',
      'Check-in Sueño',
      'Check-in Fatiga',
      'Check-in Molestias',
      'Check-in Comentario'
    ]
  ];

  const totalWeeks = Number(block.totalWeeks) || 8;
  for (let w = 1; w <= totalWeeks; w++) {
    const week = block.weeks?.[w];
    if (!week) continue;
    const wLog = blockLog?.weeks?.[w] || {};
    const ck = wLog.checkin || {};

    for (const group of MOVEMENT_GROUPS) {
      const lifts = week.categories?.[group.key] || [];
      for (const lift of lifts) {
        const lLog = wLog.lifts?.[lift.id] || {};
        const accText = (lift.accesorios || [])
          .map((a) => `${a.nombre || ''} (${a.series || '-'}x${a.reps || '-'})`)
          .join('; ');

        rows.push([
          athleteName,
          block.name,
          w,
          week.fechaInicio || '',
          group.label,
          lift.title || group.defaultTitle,
          lift.fecha || '',
          lift.series || '',
          lift.reps || '',
          lift.carga || '',
          lift.rpeObjetivo || '',
          lift.materiales || '',
          lift.descanso || '',
          lift.metodo || '',
          lift.sugerencia || '',
          accText,
          lLog.cargaReal || '',
          lLog.repsReal || '',
          lLog.rpeReal || '',
          lLog.valoracion || '',
          lLog.videoUrl || '',
          lLog.comentarioAtleta || '',
          lLog.comentarioCoach || '',
          ck.pesoCorporal || '',
          ck.sueno || '',
          ck.fatiga || '',
          Array.isArray(ck.molestias) ? ck.molestias.join(', ') : '',
          ck.comentario || ''
        ]);
      }
    }
  }

  const csvContent = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = `${athleteName}_${block.name}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
  a.href = url;
  a.download = `Forgelifting_${safeName}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printBlockAsPDF(block, blockLog, athleteName = 'Atleta') {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot || !block) return;

  const totalWeeks = Number(block.totalWeeks) || 8;
  let weeksHtml = '';

  for (let w = 1; w <= totalWeeks; w++) {
    const week = block.weeks?.[w];
    if (!week) continue;
    const wLog = blockLog?.weeks?.[w] || {};
    const ck = wLog.checkin || {};

    let rowsHtml = '';
    for (const group of MOVEMENT_GROUPS) {
      const lifts = week.categories?.[group.key] || [];
      for (const lift of lifts) {
        const lLog = wLog.lifts?.[lift.id] || {};
        const accList = (lift.accesorios || [])
          .filter((a) => a.nombre)
          .map((a) => `${escapeHtml(a.nombre)} (${escapeHtml(a.series || '-')}x${escapeHtml(a.reps || '-')})`)
          .join('<br>');

        rowsHtml += `
          <tr>
            <td><strong>${escapeHtml(lift.title || group.defaultTitle)}</strong><br><small>${escapeHtml(lift.fecha || '')}</small></td>
            <td>${escapeHtml(lift.series || '-')} × ${escapeHtml(lift.reps || '-')}</td>
            <td>${escapeHtml(lift.carga || '-')} ${lift.rpeObjetivo ? `<br><small>${escapeHtml(lift.rpeObjetivo)}</small>` : ''}</td>
            <td>${escapeHtml(lift.metodo || '-')} ${lift.materiales ? `<br><small>${escapeHtml(lift.materiales)}</small>` : ''}</td>
            <td>${accList || '-'}</td>
            <td>${escapeHtml(lLog.cargaReal || '-')} × ${escapeHtml(lLog.repsReal || '-')} ${lLog.rpeReal ? `@ RPE ${escapeHtml(lLog.rpeReal)}` : ''}</td>
            <td>${escapeHtml(lift.sugerencia || '')}</td>
          </tr>
        `;
      }
    }

    weeksHtml += `
      <div class="print-week">
        <h3 style="margin:0 0 4px;">Semana ${w} ${week.fechaInicio ? `(${escapeHtml(week.fechaInicio)})` : ''} ${week.notaSemana ? `— ${escapeHtml(week.notaSemana)}` : ''}</h3>
        <table class="print-table">
          <thead>
            <tr>
              <th>Movimiento</th>
              <th>Series×Reps</th>
              <th>Carga / Obj</th>
              <th>Método / Equipo</th>
              <th>Accesorios</th>
              <th>Registro Real</th>
              <th>Notas</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        ${ck.pesoCorporal || ck.comentario ? `
          <p style="font-size:11px;margin:4px 0 0;">
            Check-in: Peso ${escapeHtml(ck.pesoCorporal || '-')} kg · Sueño ${ck.sueno || '-'}/5 · Energía ${ck.fatiga || '-'}/5
            ${ck.comentario ? `· "${escapeHtml(ck.comentario)}"` : ''}
          </p>
        ` : ''}
      </div>
    `;
  }

  printRoot.innerHTML = `
    <div class="print-header">
      <h1 style="margin:0;font-size:22px;">FORGELIFTING — Planificación de Powerlifting</h1>
      <p style="margin:4px 0 0;font-size:12px;">
        Atleta: <strong>${escapeHtml(athleteName)}</strong> · Bloque: <strong>${escapeHtml(block.name)}</strong> (${totalWeeks} semanas)
      </p>
    </div>
    ${weeksHtml}
  `;

  window.print();
}
