import type { Reference } from './baseline';
import { modifiedZScore } from './robust-stats';

/**
 * Pesos de la sección 9.4 del brief, vía .env (decisión ya tomada en
 * sesiones anteriores de este proyecto — no se mueve a tabla aquí, ver
 * docs/00-PLAN-MAESTRO.md sobre esa tensión sin resolver).
 */
const WEIGHTS = {
  deviation: Number(process.env.WEIGHT_DEVIATION ?? 0.4),
  uniqueSources: Number(process.env.WEIGHT_UNIQUE_SOURCES ?? 0.2),
  persistence: Number(process.env.WEIGHT_PERSISTENCE ?? 0.15),
  geoDispersion: Number(process.env.WEIGHT_GEO_DISPERSION ?? 0.1),
  technical: Number(process.env.WEIGHT_TECHNICAL ?? 0.1),
  official: Number(process.env.WEIGHT_OFFICIAL ?? 0.05),
};

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

export interface WeightedSignal {
  weight: number;
  score: number | null; // null = sin datos: se excluye y se renormaliza el resto
}

/**
 * Cuando una señal no tiene datos (technical/official, casi siempre hoy)
 * se excluye del promedio ponderado en vez de contar como 0 — un 0
 * silencioso diría "confirmado normal" cuando en realidad es "sin
 * evidencia", que no es lo mismo (brief: nunca afirmar sin evidencia
 * suficiente). Exportada (antes privada) para poder probarla sin BD.
 */
export function combineWeightedSignals(signals: WeightedSignal[]): number {
  const available = signals.filter((s): s is { weight: number; score: number } => s.score !== null);
  const totalWeight = available.reduce((sum, s) => sum + s.weight, 0);
  if (totalWeight === 0) return 0;
  const weightedSum = available.reduce((sum, s) => sum + s.weight * s.score, 0);
  return clamp(weightedSum / totalWeight);
}

/**
 * Cuánto confiar en el anomaly_score dado el tamaño de muestra de la línea
 * base — con 1-2 ventanas históricas, un desvío "extremo" puede ser
 * simplemente que el sistema es nuevo, no una anomalía real. Bandas fijas
 * documentadas como punto de partida, no calibradas con tráfico real.
 * Exportada (antes privada) para poder probarla sin BD.
 */
export function reliabilityFactor(sampleSize: number): number {
  if (sampleSize < 3) return 0.25;
  if (sampleSize < 8) return 0.55;
  if (sampleSize < 15) return 0.8;
  return 1.0;
}

/**
 * A provider update is evidence only after a recorded verification and
 * publication, never for an earlier window or beyond the 24h recency bound.
 * This is different from an unmoderated citizen comment or draft notice.
 */
export function officialSignalEligible(
  publishedAt: Date,
  verifiedAt: Date | null,
  windowStart: Date,
): boolean {
  if (!verifiedAt) return false;
  const published = publishedAt.getTime();
  const verified = verifiedAt.getTime();
  const instant = windowStart.getTime();
  return Number.isFinite(published) && Number.isFinite(verified) && Number.isFinite(instant)
    && published <= instant && verified <= instant
    && published >= instant - 24 * 60 * 60_000;
}

/** Actividad de un servicio en una ventana, tal como la guarda aggregate.ts. */
export interface WindowActivity {
  totalReports: number;
  /** Suma de pesos: un reporte sospechoso cuenta 0,2. */
  weightedReports: number;
  uniqueReporters: number;
  distinctStates: number;
}

export interface ScoreResult {
  anomalyScore: number;
  /** anomalyScore × fiabilidad de la referencia. */
  confidence: number;
}

/**
 * Puntúa una ventana. Puro (sin base de datos): las señales sin datos se excluyen y
 * el resto se renormaliza. La desviación y la persistencia usan los reportes
 * **ponderados**, igual que la referencia, para que los envíos marcados como
 * sospechosos no puedan abrir un incidente.
 *
 * @param previousWeighted reportes ponderados de las dos ventanas anteriores.
 * @param hasOfficialNotice hay un comunicado del proveedor verificado y vigente.
 */
export function scoreActivity(
  current: WindowActivity,
  previousWeighted: readonly number[],
  reference: Reference,
  hasOfficialNotice: boolean,
): ScoreResult {
  // Sin historial no hay con qué comparar: 0 significa "sin evidencia", no "normal".
  if (reference.sampleSize === 0) return { anomalyScore: 0, confidence: 0 };

  const zOf = (weighted: number) => modifiedZScore(weighted, reference.median, reference.dispersion);

  const deviation = clamp((Math.max(zOf(current.weightedReports), 0) / 6) * 100); // z>=6 -> 100
  const uniqueSources = current.totalReports > 0
    ? clamp((current.uniqueReporters / current.totalReports) * 100)
    : null;
  const elevated = [current.weightedReports, ...previousWeighted.slice(0, 2)].filter((w) => zOf(w) >= 2).length;
  // Un solo estado ya puede ser una falla regional legítima: no se penaliza fuerte.
  const geoDispersion = current.totalReports === 0
    ? null
    : current.distinctStates <= 1 ? 40 : current.distinctStates <= 3 ? 70 : 100;

  const anomalyScore = combineWeightedSignals([
    { weight: WEIGHTS.deviation, score: deviation },
    { weight: WEIGHTS.uniqueSources, score: uniqueSources },
    { weight: WEIGHTS.persistence, score: (elevated / 3) * 100 },
    { weight: WEIGHTS.geoDispersion, score: geoDispersion },
    // Sin fuente técnica conectada (docs/MONITOREO-REAL.md): se excluye, no se simula.
    { weight: WEIGHTS.technical, score: null },
    { weight: WEIGHTS.official, score: hasOfficialNotice ? 100 : null },
  ]);

  return { anomalyScore, confidence: clamp(anomalyScore * reliabilityFactor(reference.sampleSize)) };
}
