import { MOVEMENT_GROUPS, MOVEMENT_GROUP_MAP } from './config.js';

export function makeId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyLift(groupKey = 'sentadilla', customTitle = null, fixedId = null) {
  const group = MOVEMENT_GROUP_MAP[groupKey] || MOVEMENT_GROUPS[0];
  return {
    id: fixedId || makeId('lift'),
    title: customTitle || group.defaultTitle,
    fecha: '',
    series: '',
    reps: '',
    carga: '',
    rpeObjetivo: '',
    materiales: '',
    descanso: '',
    metodo: '',
    hype: '',
    sugerencia: '',
    accesorios: []
  };
}

export function createEmptyWeek(includeDefaults = true) {
  const categories = {};
  for (const g of MOVEMENT_GROUPS) {
    categories[g.key] = includeDefaults ? [createEmptyLift(g.key, g.defaultTitle)] : [];
  }
  return {
    fechaInicio: '',
    notaSemana: '',
    categories
  };
}

export function createEmptyBlock(name = 'Bloque 1', totalWeeks = 8, fixedId = null) {
  const count = Math.min(16, Math.max(1, Number(totalWeeks) || 8));
  const weeks = {};
  for (let w = 1; w <= count; w++) {
    weeks[w] = createEmptyWeek(true);
  }
  return {
    id: fixedId || makeId('block'),
    name,
    totalWeeks: count,
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    weeks
  };
}

export function createEmptyLiftLog() {
  return {
    completedSets: [],
    cargaReal: '',
    repsReal: '',
    rpeReal: '',
    valoracion: 0,
    videoUrl: '',
    comentarioAtleta: '',
    comentarioCoach: '',
    updatedAt: ''
  };
}

export function createEmptyWeekLog() {
  return {
    lifts: {},
    checkin: {
      pesoCorporal: '',
      sueno: 0,
      fatiga: 0,
      estres: 0,
      valoracion: 0,
      molestias: [],
      comentario: '',
      updatedAt: ''
    }
  };
}

export function createEmptyBlockLog(blockId) {
  return {
    blockId,
    weeks: {},
    updatedAt: new Date().toISOString()
  };
}

export function createDefaultRoutineV2() {
  const block = createEmptyBlock('Bloque 1', 8);
  const log = createEmptyBlockLog(block.id);
  const meta = {
    schemaVersion: 2,
    blockOrder: [block.id],
    activeBlockId: block.id,
    blockSummaries: {
      [block.id]: {
        name: block.name,
        totalWeeks: block.totalWeeks,
        status: block.status
      }
    }
  };
  return {
    meta,
    blocksById: { [block.id]: block },
    logsById: { [block.id]: log },
    wasMigrated: false
  };
}

function hasAnyLegacyLiftData(lift) {
  if (!lift || typeof lift !== 'object') return false;
  const textFields = ['series', 'reps', 'carga', 'sugerencia', 'materiales', 'descanso', 'metodo', 'hype', 'fecha'];
  for (const key of textFields) {
    if (lift[key] && String(lift[key]).trim() !== '') return true;
  }
  if (Array.isArray(lift.accesorios) && lift.accesorios.length > 0) return true;
  if (Number(lift.valoracion) > 0) return true;
  return false;
}

const LEGACY_PAIR_MAP = [
  { groupKey: 'sentadilla', primaryKey: 'sentadilla', primaryTitle: 'Sentadilla', secondaryKey: 'sentadilla2', secondaryTitle: 'Sentadilla Sec.' },
  { groupKey: 'pressBanca', primaryKey: 'pressBanca', primaryTitle: 'Press Banca', secondaryKey: 'pressBanca2', secondaryTitle: 'Press Banca Sec.' },
  { groupKey: 'pesoMuerto', primaryKey: 'pesoMuerto', primaryTitle: 'Peso Muerto', secondaryKey: 'pesoMuerto2', secondaryTitle: 'Peso Muerto Sec.' }
];

/**
 * Migra sin pérdidas cualquier rutina v0 (semanas 1..8 en raíz) o v1 (blocks + blockOrder)
 * al esquema v2 (bloques por familia de movimiento + logs separados del atleta).
 * Usa IDs deterministas por bloque/semana/clave para que Coach y Atleta coincidan siempre.
 */
export function migrateLegacyRoutine(raw) {
  if (!raw || typeof raw !== 'object') {
    return createDefaultRoutineV2();
  }

  let legacyBlocks = {};
  let legacyOrder = [];
  let legacyActive = null;

  if (raw.blocks && Array.isArray(raw.blockOrder) && raw.blockOrder.length > 0) {
    legacyBlocks = raw.blocks;
    legacyOrder = raw.blockOrder.filter((id) => Boolean(raw.blocks[id]));
    legacyActive = raw.activeBlockId && raw.blocks[raw.activeBlockId] ? raw.activeBlockId : legacyOrder[0];
  } else {
    const id = 'block_migrated_1';
    const weeks = {};
    for (let w = 1; w <= 8; w++) {
      weeks[w] = raw[w] || raw[String(w)] || {};
    }
    legacyBlocks = { [id]: { name: 'Bloque 1', weeks } };
    legacyOrder = [id];
    legacyActive = id;
  }

  const blocksById = {};
  const logsById = {};
  const blockSummaries = {};

  for (const blockId of legacyOrder) {
    const srcBlock = legacyBlocks[blockId] || {};
    const srcWeeks = srcBlock.weeks || {};
    const weekNums = Object.keys(srcWeeks)
      .map((k) => parseInt(k, 10))
      .filter((n) => Number.isFinite(n) && n >= 1);
    const totalWeeks = Math.max(8, weekNums.length ? Math.max(...weekNums) : 8);

    const newWeeks = {};
    const logWeeks = {};

    for (let w = 1; w <= totalWeeks; w++) {
      const srcW = srcWeeks[w] || srcWeeks[String(w)] || {};
      const categories = {
        sentadilla: [],
        pressBanca: [],
        pesoMuerto: []
      };
      const liftLogs = {};

      for (const pair of LEGACY_PAIR_MAP) {
        const primaryRaw = srcW[pair.primaryKey] || {};
        const primaryId = `mig_${blockId}_w${w}_${pair.primaryKey}`;
        categories[pair.groupKey].push({
          id: primaryId,
          title: pair.primaryTitle,
          fecha: primaryRaw.fecha || '',
          series: primaryRaw.series || '',
          reps: primaryRaw.reps || '',
          carga: primaryRaw.carga || '',
          rpeObjetivo: '',
          materiales: primaryRaw.materiales || '',
          descanso: primaryRaw.descanso || '',
          metodo: primaryRaw.metodo || '',
          hype: primaryRaw.hype || '',
          sugerencia: primaryRaw.sugerencia || '',
          accesorios: Array.isArray(primaryRaw.accesorios)
            ? primaryRaw.accesorios.map((a) => ({
                nombre: a?.nombre || '',
                series: a?.series || '',
                reps: a?.reps || ''
              }))
            : []
        });

        if (Number(primaryRaw.valoracion) > 0) {
          liftLogs[primaryId] = {
            ...createEmptyLiftLog(),
            valoracion: Number(primaryRaw.valoracion)
          };
        }

        const secondaryRaw = srcW[pair.secondaryKey];
        if (hasAnyLegacyLiftData(secondaryRaw)) {
          const secondaryId = `mig_${blockId}_w${w}_${pair.secondaryKey}`;
          categories[pair.groupKey].push({
            id: secondaryId,
            title: pair.secondaryTitle,
            fecha: secondaryRaw.fecha || '',
            series: secondaryRaw.series || '',
            reps: secondaryRaw.reps || '',
            carga: secondaryRaw.carga || '',
            rpeObjetivo: '',
            materiales: secondaryRaw.materiales || '',
            descanso: secondaryRaw.descanso || '',
            metodo: secondaryRaw.metodo || '',
            hype: secondaryRaw.hype || '',
            sugerencia: secondaryRaw.sugerencia || '',
            accesorios: Array.isArray(secondaryRaw.accesorios)
              ? secondaryRaw.accesorios.map((a) => ({
                  nombre: a?.nombre || '',
                  series: a?.series || '',
                  reps: a?.reps || ''
                }))
              : []
          });

          if (Number(secondaryRaw.valoracion) > 0) {
            liftLogs[secondaryId] = {
              ...createEmptyLiftLog(),
              valoracion: Number(secondaryRaw.valoracion)
            };
          }
        }
      }

      newWeeks[w] = {
        fechaInicio: srcW.fecha || '',
        notaSemana: '',
        categories
      };

      const srcFb = srcW.feedback || {};
      logWeeks[w] = {
        lifts: liftLogs,
        checkin: {
          pesoCorporal: '',
          sueno: 0,
          fatiga: 0,
          estres: 0,
          valoracion: Number(srcFb.valoracion) || 0,
          molestias: [],
          comentario: srcFb.comentario || '',
          updatedAt: ''
        }
      };
    }

    const blockName = srcBlock.name || 'Bloque';
    blocksById[blockId] = {
      id: blockId,
      name: blockName,
      totalWeeks,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      weeks: newWeeks
    };
    logsById[blockId] = {
      blockId,
      weeks: logWeeks,
      updatedAt: new Date().toISOString()
    };
    blockSummaries[blockId] = {
      name: blockName,
      totalWeeks,
      status: 'active'
    };
  }

  return {
    meta: {
      schemaVersion: 2,
      blockOrder: legacyOrder,
      activeBlockId: legacyActive || legacyOrder[0],
      blockSummaries
    },
    blocksById,
    logsById,
    wasMigrated: true
  };
}
