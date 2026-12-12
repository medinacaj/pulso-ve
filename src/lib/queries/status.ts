import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { incidents, aggregatedWindows } from '@/lib/db/schema';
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

const openIncidentRecency = [desc(incidents.startedAt), desc(incidents.id)] as const;

/** One query for the list. No open incident still means insufficient data. */
export async function statusesForServices(serviceIds: readonly string[]): Promise<Map<string, OperationalStatus>> {
  if (serviceIds.length === 0) return new Map();

  const rows = await db
    .selectDistinctOn([incidents.serviceId], { serviceId: incidents.serviceId, status: incidents.status })
    .from(incidents)
    .where(and(inArray(incidents.serviceId, serviceIds), ne(incidents.status, 'resolved')))
    .orderBy(asc(incidents.serviceId), ...openIncidentRecency);

  return new Map(rows.map(row => [row.serviceId, INCIDENT_STATUS_TO_OPERATIONAL[row.status]]));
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
    .orderBy(...openIncidentRecency)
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

  const [latestWindow] = await db
    .select()
    .from(aggregatedWindows)
    .where(eq(aggregatedWindows.serviceId, serviceId))
    .orderBy(desc(aggregatedWindows.windowStart))
    .limit(1);

  return unverifiedStatusFromWindow(latestWindow);
}
