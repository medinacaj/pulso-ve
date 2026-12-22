import { and, asc, eq, gte, ilike, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { services, categories, reports, incidents } from '@/lib/db/schema';
import { getOpenIncidentStatuses } from './status';
import type { OperationalStatus } from '@/lib/engine/status-bands';
import { getRecentSurgeScores } from './report-surges';

export type DirectorySort = 'activity' | 'alphabetical' | 'stability';

export interface DirectoryService {
  slug: string;
  name: string;
  description: string | null;
  categorySlug: string;
  categoryName: string;
  reportsLast24h: number;
  surgeScore: number;
  incidentsAllTime: number;
  status: OperationalStatus;
}

export async function getCategories() {
  return db.select({ slug: categories.slug, name: categories.name }).from(categories).orderBy(asc(categories.sortOrder));
}

/** Categoría por slug (para /categorias/<slug>). `null` si no existe. */
export async function getCategoryBySlug(
  slug: string,
): Promise<{ slug: string; name: string; description: string | null } | null> {
  const [row] = await db
    .select({ slug: categories.slug, name: categories.name, description: categories.description })
    .from(categories)
    .where(eq(categories.slug, slug))
    .limit(1);
  return row ?? null;
}

/**
 * Slugs de las categorías con al menos un servicio activo, en el orden editorial.
 * Una categoría vacía no tiene página (daría una página sin contenido) ni entra en el
 * sitemap ni en los enlaces internos.
 */
export async function getCategoriesWithActiveServices() {
  return db
    .select({ slug: categories.slug, name: categories.name, total: sql<number>`count(${services.id})::int` })
    .from(categories)
    .innerJoin(services, and(eq(services.categoryId, categories.id), eq(services.active, true)))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder));
}

export async function getDirectoryServices(params: {
  q?: string;
  category?: string;
  status?: OperationalStatus;
  sort?: DirectorySort;
}): Promise<{ services: DirectoryService[]; total: number }> {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const conditions = [eq(services.active, true)];
  if (params.q) conditions.push(ilike(services.name, `%${params.q}%`));
  if (params.category) conditions.push(eq(categories.slug, params.category));

  // Cada conteo en su subconsulta: unir reportes e incidentes a la vez multiplica filas.
  const recent = db
    .select({ serviceId: reports.serviceId, reports24h: sql<number>`count(*)::int`.as('reports_24h') })
    .from(reports)
    .where(gte(reports.createdAt, since24h))
    .groupBy(reports.serviceId)
    .as('recent');
  const history = db
    .select({ serviceId: incidents.serviceId, incidentsTotal: sql<number>`count(*)::int`.as('incidents_total') })
    .from(incidents)
    .groupBy(incidents.serviceId)
    .as('history');

  const rows = await db
    .select({
      id: services.id,
      slug: services.slug,
      name: services.name,
      description: services.description,
      categorySlug: categories.slug,
      categoryName: categories.name,
      reportsLast24h: sql<number>`coalesce(${recent.reports24h}, 0)::int`,
      incidentsAllTime: sql<number>`coalesce(${history.incidentsTotal}, 0)::int`,
    })
    .from(services)
    .innerJoin(categories, eq(categories.id, services.categoryId))
    .leftJoin(recent, eq(recent.serviceId, services.id))
    .leftJoin(history, eq(history.serviceId, services.id))
    .where(and(...conditions))
    .orderBy(asc(services.name));

  const [surgeByServiceId, openStatuses] = await Promise.all([getRecentSurgeScores(), getOpenIncidentStatuses()]);
  let withStatus: DirectoryService[] = rows.map(({ id, ...rest }) => ({
    ...rest,
    surgeScore: surgeByServiceId.get(id) ?? 0,
    status: openStatuses.get(id) ?? 'insufficient_data',
  }));

  if (params.status) {
    withStatus = withStatus.filter((s) => s.status === params.status);
  }

  const sort = params.sort ?? 'activity';
  if (sort === 'activity') {
    withStatus.sort((a, b) =>
      (b.surgeScore - a.surgeScore)
      || (b.reportsLast24h - a.reportsLast24h)
      || a.name.localeCompare(b.name, 'es'));
  } else if (sort === 'stability') {
    withStatus.sort((a, b) => a.incidentsAllTime - b.incidentsAllTime || a.name.localeCompare(b.name));
  } else {
    withStatus.sort((a, b) => a.name.localeCompare(b.name));
  }

  return { services: withStatus, total: withStatus.length };
}
