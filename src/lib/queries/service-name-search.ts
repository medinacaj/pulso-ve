import { sql, type SQL } from 'drizzle-orm';
import { services } from '@/lib/db/schema';

const spanishAccents = 'ÁÉÍÓÚÜÑáéíóúüñ';
const searchLetters = 'aeiouuñaeiouuñ';

function foldSpanish(value: SQL): SQL {
  return sql`lower(translate(${value}, ${spanishAccents}, ${searchLetters}))`;
}

/** Literal substring search; folds Spanish vowels without merging ñ with n. */
export function serviceNameMatches(query: unknown): SQL | undefined {
  if (typeof query !== 'string' || !query.trim()) return undefined;
  const term = sql`${query.trim()}::text`;
  // Normalize the user term in JS: PostgreSQL can constant-fold the SQL
  // normalization of a bound parameter even inside an inactive CASE branch.
  const normalizedTerm = sql`${query.trim().normalize('NFC')}::text`;
  const name = sql`${services.name}::text`;
  // PostgreSQL only supports Unicode normalization on UTF8 databases.
  // Retain case-insensitive literal search on other encodings without errors.
  return sql`case when getdatabaseencoding() = 'UTF8'
    then strpos(${foldSpanish(sql`normalize(${name}, NFC)`)}, ${foldSpanish(normalizedTerm)}) > 0
    else strpos(lower(${name}), lower(${term})) > 0
  end`;
}
