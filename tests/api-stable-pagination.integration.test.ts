import { expect, it } from 'vitest';
import { inArray } from 'drizzle-orm';
import { GET as catalog } from '../src/app/api/services/route';
import { GET as incidentList } from '../src/app/api/incidents/route';
import { GET as serviceIncidents } from '../src/app/api/services/[slug]/incidents/route';
import { GET as serviceReports } from '../src/app/api/services/[slug]/reports/route';
import { db } from '../src/lib/db/client';
import { categories, incidents, issueTypes, reports, services, states } from '../src/lib/db/schema';

function url(path: string, offset: number, filter: Record<string, string> = {}) {
  return new Request('http://localhost' + path + '?' + new URLSearchParams({
    ...filter, limit: '1', offset: String(offset),
  }));
}

async function identifier(response: Response, key: 'id' | 'slug') {
  expect(response.status).toBe(200);
  const { data } = await response.json() as { data: Array<Record<typeof key, string>> };
  expect(data).toHaveLength(1);
  return data[0][key];
}

it('keeps a stable order across pages when names or timestamps tie', async () => {
  const [category] = await db.select({ id: categories.id }).from(categories).limit(1);
  const [issue] = await db.select({ id: issueTypes.id }).from(issueTypes).limit(1);
  const [state] = await db.select({ id: states.id }).from(states).limit(1);
  const slug = 'qa-tie-' + crypto.randomUUID();
  const name = 'QA paging ' + slug;
  const [later, earlier] = await db.insert(services).values(['z', 'a'].map(suffix => ({
    slug: slug + '-' + suffix, name, categoryId: category.id, isDemo: true,
  }))).returning({ id: services.id, slug: services.slug });
  const at = new Date('2026-10-15T00:00:00Z');
  const sortedIds = Array.from({ length: 4 }, () => crypto.randomUUID()).sort();
  const incidentIds = sortedIds.slice(0, 2);
  const reportIds = sortedIds.slice(2, 4);
  try {
    await db.insert(incidents).values(incidentIds.map(id => ({
      id, serviceId: earlier.id, startedAt: at,
    })));
    await db.insert(reports).values(reportIds.map(id => ({
      id, serviceId: earlier.id, issueTypeId: issue.id, stateId: state.id,
      anonymousHash: '1'.repeat(64), ipPrefixHash: '2'.repeat(64), createdAt: at,
    })));
    for (const offset of [0, 1]) {
      const expectedIncident = incidentIds[1 - offset];
      const expectedReport = reportIds[1 - offset];
      const context = { params: Promise.resolve({ slug: earlier.slug }) };
      expect(await identifier(await catalog(url('/api/services', offset, { q: name })), 'slug'))
        .toBe([earlier.slug, later.slug][offset]);
      expect(await identifier(await incidentList(url('/api/incidents', offset, { service: earlier.slug })), 'id'))
        .toBe(expectedIncident);
      expect(await identifier(await serviceIncidents(url('/api/services/fixture/incidents', offset), context), 'id'))
        .toBe(expectedIncident);
      expect(await identifier(await serviceReports(url('/api/services/fixture/reports', offset), context), 'id'))
        .toBe(expectedReport);
    }
  } finally {
    await db.delete(services).where(inArray(services.id, [later.id, earlier.id]));
  }
});
