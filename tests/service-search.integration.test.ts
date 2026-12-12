import { describe, expect, it } from 'vitest';
import { GET } from '../src/app/api/services/route';
import { getDirectoryServices } from '../src/lib/queries/directory';

async function search(q: string) {
  const query = new URLSearchParams({ q });
  const response = await GET(new Request('http://localhost/api/services?' + query));
  expect(response.status).toBe(200);
  const { data, meta } = await response.json() as {
    data: Array<{ slug: string; name: string }>;
    meta: { total: number };
  };
  const directory = await getDirectoryServices({ q, sort: 'alphabetical' });
  return { data, meta, directory };
}

describe('Directory and service API search (real PostgreSQL)', () => {
  it('finds plain terms even without UTF8 database encoding', async () => {
    const { data, directory } = await search('CANTV');
    expect(data).toEqual(expect.arrayContaining([expect.objectContaining({ slug: 'cantv' })]));
    expect(directory.services).toEqual(expect.arrayContaining([expect.objectContaining({ slug: 'cantv' })]));
  });

  it.each(['pokemon go', 'POKÉMON GO', 'poke\u0301mon go'])('matches %s without changing the displayed name', async q => {
    const { data, meta, directory } = await search(q);
    expect(data).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Pokémon GO' })]));
    expect(directory.services).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Pokémon GO' })]));
    expect(directory.total).toBe(meta.total);
  });

  it('returns an integer-sized page for fractional pagination input', async () => {
    const response = await GET(new Request('http://localhost/api/services?limit=2.9&offset=1.4'));
    expect(response.status).toBe(200);
    const { data, meta } = await response.json();
    expect(data).toHaveLength(2);
    expect(meta).toMatchObject({ limit: 2, offset: 1 });
  });

  it.each(['%', '_', '!'])('treats %s as literal text in both results', async q => {
    const { data, meta, directory } = await search(q);
    expect(data.every(item => item.name.includes(q))).toBe(true);
    expect(directory.services.every(item => item.name.includes(q))).toBe(true);
    expect(directory.total).toBe(meta.total);
  });
});
