import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  advisoryTypeLabel,
  advisoryTypeLabels,
  analyzeAdvisories,
  recommendationsFor,
  validateDataset,
} from '../src/lib/advisories';
const now = '2026-11-29';
const rows = validateDataset(
  readFileSync('feed_in_data/sample_water_advisories.json', 'utf8'),
  'json',
  now,
).records;
it('displays the actual original sample types and preserves None separately from Unknown', () => {
  expect(rows.map((r) => advisoryTypeLabel(r.advisory_type))).toEqual([
    'Boil Water',
    'None',
    'Unknown',
    'Do Not Use',
    'None',
    'Boil Water',
  ]);
  expect(Object.values(advisoryTypeLabels)).toEqual([
    'Boil Water',
    'Do Not Drink',
    'Do Not Use',
    'Other',
    'None',
    'Unknown',
  ]);
});
it('combines explicit unknown and missing types without changing the stored values', () => {
  const explicit = { ...rows[2], advisory_type: 'unknown' as const };
  expect(analyzeAdvisories([...rows, explicit], now).types.unknown).toBe(2);
  expect(rows[2].advisory_type).toBeNull();
  expect(explicit.advisory_type).toBe('unknown');
  expect(
    analyzeAdvisories(
      rows.filter((r) => r.advisory_type !== 'none'),
      now,
    ).types.none,
  ).toBeUndefined();
});
it('names only the actual missing detail fields and keeps multiple recommendations', () => {
  const messages = recommendationsFor(rows[2], now);
  expect(messages).toContain(
    'Request confirmation of missing or unknown fields: advisory type (advisory_type), issue date (date_issued).',
  );
  expect(messages.join(' ')).toContain('source agency (source_agency)');
  expect(messages.join(' ')).not.toContain('location name');
  expect(recommendationsFor(rows[5], now).join(' ')).toContain(
    'last update date (date_last_updated)',
  );
  expect(recommendationsFor(rows[1], now)).toEqual([]);
});
