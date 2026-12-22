import { describe, expect, it } from 'vitest';
import { scoreActivity } from '../src/lib/engine/anomaly';
import { chooseReference, duringIncident, MIN_WEEKDAY_SAMPLES } from '../src/lib/engine/baseline';

const many = (n: number, weekday: number, value: number) => Array.from({ length: n }, () => ({ weekday, value }));

describe('motor: referencia habitual', () => {
  it('con pocas semanas usa la misma hora de todos los días', () => {
    const ref = chooseReference([...many(4, 3, 9), ...many(24, 1, 2)], 3);
    expect(ref).toMatchObject({ scope: 'hour', median: 2, sampleSize: 28 });
  });

  it('con muestras suficientes usa el día y la hora concretos', () => {
    const ref = chooseReference([...many(MIN_WEEKDAY_SAMPLES, 3, 9), ...many(60, 1, 2)], 3);
    expect(ref).toMatchObject({ scope: 'weekday_hour', median: 9, sampleSize: MIN_WEEKDAY_SAMPLES });
  });

  it('sin historial no hay muestra, y la dispersión nunca es 0', () => {
    expect(chooseReference([], 3)).toEqual({ scope: 'hour', median: 0, dispersion: 1, sampleSize: 0 });
  });
});

describe('motor: un incidente no se convierte en lo habitual', () => {
  const start = new Date('2026-12-01T12:00:00Z');
  const plus = (min: number) => new Date(start.getTime() + min * 60_000);

  it('excluye desde la ventana elevada previa hasta el cierre', () => {
    const periods = [{ startedAt: start, endedAt: plus(60) }];
    expect(duringIncident(plus(-30), periods, 15)).toBe(false);
    expect(duringIncident(plus(-15), periods, 15)).toBe(true);
    expect(duringIncident(plus(45), periods, 15)).toBe(true);
    expect(duringIncident(plus(60), periods, 15)).toBe(false);
  });

  it('un nivel alto que dura más de un día deja de excluirse', () => {
    const periods = [{ startedAt: start, endedAt: null }];
    expect(duringIncident(plus(23 * 60), periods, 15)).toBe(true);
    expect(duringIncident(plus(24 * 60), periods, 15)).toBe(false);
  });
});

describe('motor: puntuación de una ventana', () => {
  const reference = { scope: 'hour' as const, median: 0, dispersion: 1, sampleSize: 28 };
  const activity = { totalReports: 12, weightedReports: 12, uniqueReporters: 12, distinctStates: 2 };

  it('sin historial la confianza es 0 aunque haya muchos reportes', () => {
    expect(scoreActivity(activity, [], { ...reference, sampleSize: 0 }, false)).toEqual({ anomalyScore: 0, confidence: 0 });
  });

  it('los reportes sospechosos pesan menos que los normales', () => {
    const normal = scoreActivity(activity, [0, 0], reference, false).confidence;
    const flagged = scoreActivity({ ...activity, weightedReports: 2.4, uniqueReporters: 1 }, [0, 0], reference, false).confidence;
    expect(normal).toBeGreaterThan(55);
    expect(flagged).toBeLessThan(40);
  });

  it('una sola persona no alcanza el umbral de apertura', () => {
    const one = { totalReports: 1, weightedReports: 1, uniqueReporters: 1, distinctStates: 1 };
    expect(scoreActivity(one, [1, 1], reference, false).confidence).toBeLessThan(55);
  });
});
