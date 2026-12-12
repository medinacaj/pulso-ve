import { afterEach, describe, expect, it, vi } from 'vitest';
import { inArray } from 'drizzle-orm';
import { db } from '../src/lib/db/client';
import { incidents, services } from '../src/lib/db/schema';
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
