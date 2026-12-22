import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { engineRuns, incidents } from '@/lib/db/schema';
import { STATUS_LABELS_ES, type OperationalStatus } from '@/lib/engine/status-bands';

// incidents.status (brief, sección 7.5/9.6) -> OperationalStatus visible.
// 'resolved' no debería llegar aquí (se filtra antes con ne('resolved')),
// pero se mapea a 'normal' como red de seguridad, no como caso esperado.
const INCIDENT_STATUS_TO_OPERATIONAL: Record<
  'possible' | 'detected' | 'high_confidence' | 'confirmed' | 'recovering' | 'resolved',
  OperationalStatus
> = {
  possible: 'possible_outage',
  detected: 'outage_detected',
  high_confidence: 'outage_high_confidence',
  confirmed: 'outage_high_confidence',
  recovering: 'possible_outage',
  resolved: 'normal',
};

/**
 * Estado visible de los servicios con un incidente abierto, en UNA consulta (inicio
 * y directorio listan cientos de servicios). Un servicio ausente del mapa no tiene
 * incidente abierto: es 'insufficient_data', no 'normal'.
 */
export async function getOpenIncidentStatuses(): Promise<Map<string, OperationalStatus>> {
  const rows = await db
    .select({ serviceId: incidents.serviceId, status: incidents.status })
    .from(incidents)
    .where(ne(incidents.status, 'resolved'))
    .orderBy(asc(incidents.startedAt)); // el más reciente se queda en el mapa
  return new Map(rows.map((r) => [r.serviceId, INCIDENT_STATUS_TO_OPERATIONAL[r.status]]));
}

export interface ServiceStatusDetail {
  status: OperationalStatus;
  label: string;
  confidence: number | null;
  officiallyConfirmed: boolean;
  incidentId: string | null;
  since: Date | null;
  lastUpdated: Date | null;
}

/**
 * Sin incidente abierto ni comprobación positiva independiente de disponibilidad,
 * una ventana de reportes (incluso de puntuación cero) no acredita estado normal.
 * Conservamos la trazabilidad temporal, pero no inventamos confianza operativa.
 */
export function unverifiedStatusFromWindow(
  window: { windowStart: Date; createdAt: Date } | undefined,
): ServiceStatusDetail {
  return {
    status: 'insufficient_data',
    label: STATUS_LABELS_ES.insufficient_data,
    confidence: null,
    officiallyConfirmed: false,
    incidentId: null,
    since: window?.windowStart ?? null,
    lastUpdated: window?.createdAt ?? null,
  };
}

/**
 * Detalle completo de estado para un servicio (usado por
 * GET /api/services/:slug/status y por la página individual del
 * servicio) — una sola fuente de verdad para ambos.
 */
export async function getServiceStatusDetail(serviceId: string): Promise<ServiceStatusDetail> {
  const [openIncident] = await db
    .select()
    .from(incidents)
    .where(and(eq(incidents.serviceId, serviceId), ne(incidents.status, 'resolved')))
    .orderBy(desc(incidents.startedAt))
    .limit(1);

  if (openIncident) {
    const status = INCIDENT_STATUS_TO_OPERATIONAL[openIncident.status];
    return {
      status,
      label: STATUS_LABELS_ES[status],
      confidence: openIncident.confidence,
      officiallyConfirmed: openIncident.officiallyConfirmed,
      incidentId: openIncident.id,
      since: openIncident.startedAt,
      lastUpdated: openIncident.updatedAt,
    };
  }

  const [latestRun] = await db
    .select({ windowStart: engineRuns.windowStart, createdAt: engineRuns.finishedAt })
    .from(engineRuns)
    .orderBy(desc(engineRuns.windowStart))
    .limit(1);

  return unverifiedStatusFromWindow(latestRun);
}
