import { afterEach, describe, expect, it, vi } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../src/lib/db/client';
import { incidents, issueTypes, reports, services, states } from '../src/lib/db/schema';
import { getDirectoryServices } from '../src/lib/queries/directory';
import { getHomeData } from '../src/lib/queries/home';
import { getServiceStatusDetail } from '../src/lib/queries/status';

describe('List states in real PostgreSQL', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses a bounded number of reads even with the full service catalog', async () => {
    const select = vi.spyOn(db, 'select');
    const selectDistinct = vi.spyOn(db, 'selectDistinctOn');
    const directory = await getDirectoryServices({ sort: 'alphabetical' });
    expect(directory.total).toBeGreaterThan(500);
    const directoryReads = select.mock.calls.length + selectDistinct.mock.calls.length;
    expect(directoryReads).toBeLessThanOrEqual(5);
    select.mockClear();
    selectDistinct.mockClear();
    const home = await getHomeData();
    expect(home.featuredServices.length).toBeGreaterThan(0);
    const homeReads = select.mock.calls.length + selectDistinct.mock.calls.length;
    expect(homeReads).toBeLessThanOrEqual(15);
  });

  it('counts recent reports and lifetime incidents independently', async () => {
    const [service] = await db.select({ id: services.id }).from(services).where(eq(services.slug, 'cantv'));
    const [issue] = await db.select({ id: issueTypes.id }).from(issueTypes).limit(1);
    const [state] = await db.select({ id: states.id }).from(states).limit(1);
    const insertedReports = await db.insert(reports).values([1, 2, 48].map(hours => ({
      serviceId: service.id, issueTypeId: issue.id, stateId: state.id,
      anonymousHash: String(hours).padStart(64, '0'), ipPrefixHash: '0'.repeat(64),
      createdAt: new Date(Date.now() - hours * 3_600_000),
    }))).returning({ id: reports.id });
    try {
      const insertedIncidents = await db.insert(incidents).values([
        { serviceId: service.id, status: 'detected' },
        { serviceId: service.id, status: 'resolved' },
      ]).returning({ id: incidents.id });
      try {
        const result = await getDirectoryServices({ q: 'CANTV', sort: 'stability' });
        const row = result.services.find(service => service.slug === 'cantv');
        expect(row).toMatchObject({ reportsLast24h: 2, incidentsAllTime: 2, status: 'outage_detected' });
      } finally {
        await db.delete(incidents).where(inArray(incidents.id, insertedIncidents.map(row => row.id)));
      }
    } finally {
      await db.delete(reports).where(inArray(reports.id, insertedReports.map(row => row.id)));
    }
  });

  it('agrees with the newest open detail; ignores resolved and preserves insufficient data', async () => {
    const rows = await db.select({ id: services.id, slug: services.slug }).from(services)
      .where(inArray(services.slug, ['cantv', 'movistar']));
    const cantv = rows.find(row => row.slug === 'cantv')!;
    const movistar = rows.find(row => row.slug === 'movistar')!;
    const inserted = await db.insert(incidents).values([
      { serviceId: cantv.id, status: 'high_confidence', startedAt: new Date('2026-11-11T00:00Z') },
      { serviceId: cantv.id, status: 'detected', startedAt: new Date('2026-11-12T00:00Z') },
      { serviceId: cantv.id, status: 'resolved', startedAt: new Date('2026-11-13T00:00Z') },
      { serviceId: movistar.id, status: 'resolved', startedAt: new Date('2026-11-13T00:00Z') },
    ]).returning({ id: incidents.id });
    try {
      const directory = await getDirectoryServices({ sort: 'alphabetical' });
      const state = (slug: string) => directory.services.find(row => row.slug === slug)?.status;
      expect(state('cantv')).toBe('outage_detected');
      expect(state('cantv')).toBe((await getServiceStatusDetail(cantv.id)).status);
      expect(state('movistar')).toBe('insufficient_data');
      expect(state('movistar')).toBe((await getServiceStatusDetail(movistar.id)).status);
    } finally {
      await db.delete(incidents).where(inArray(incidents.id, inserted.map(row => row.id)));
    }
  });
});
