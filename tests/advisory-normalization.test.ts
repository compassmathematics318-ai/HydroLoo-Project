import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  advisorySchema,
  analyzeAdvisories,
  duplicateReview,
  fingerprint,
  flagsFor,
  validateDataset,
} from '../src/lib/advisories';
const now = '2026-11-29';
const originalJSON = readFileSync('feed_in_data/sample_water_advisories.json', 'utf8');
const originalCSV = readFileSync('feed_in_data/sample_water_advisories.csv', 'utf8');

describe('original dataset compatibility', () => {
  it('normalizes every original JSON and CSV record without modifying the files or identities', () => {
    const json = validateDataset(originalJSON, 'json', now);
    const csv = validateDataset(originalCSV, 'csv', now);
    expect(json.errors).toEqual([]);
    expect(csv.errors).toEqual([]);
    expect(csv.records).toEqual(json.records);
    expect(json.records).toHaveLength(6);
    JSON.parse(originalJSON).forEach((source: any, i: number) => {
      expect(json.records[i].record_id).toBe(source.record_id);
      for (const field of ['location_name', 'municipality', 'province', 'notes'] as const)
        expect(json.records[i][field]).toBe(source[field]);
    });
    expect(json.records.every((r) => r.is_sample === true)).toBe(true);
    expect(json.records[2]).toMatchObject({
      advisory_status: 'unknown',
      advisory_type: null,
      date_issued: null,
      source_agency: null,
      neighbourhood: null,
    });
    expect(json.records[5].date_last_updated).toBeNull();
    expect(json.records[3].date_last_updated).toBe('2025-06-15');
    const a = analyzeAdvisories(json.records, now);
    expect(a.statuses).toEqual({ active: 3, clear: 2, unknown: 1 });
    expect(a.types).toEqual({ boil_water: 2, none: 2, unknown: 1, do_not_use: 1 });
    expect(a.flags).toMatchObject({ outdated: 1, missing_update: 1, missing_source: 1 });
    expect(a.completeness.advisory_type).toBe(5); // Explicit none is known information.
    expect(flagsFor(json.records[1], now)).not.toContain('missing_details');
    expect(duplicateReview(csv.records, json.records)).toMatchObject({ fresh: [], repeated: 6 });
  });
  it.each(['Boil Water', 'boil_water', 'BOIL-WATER', '  Boil   Water  '])(
    'canonicalizes type spelling %s',
    (advisory_type) => {
      expect(advisorySchema.parse({ record_id: ' 001 ', advisory_type })).toMatchObject({
        record_id: ' 001 ',
        advisory_type: 'boil_water',
      });
    },
  );
  it.each([
    ['Active', 'active'],
    [' CLEAR ', 'clear'],
    ['Unknown', 'unknown'],
  ])('normalizes status %s', (input, output) => {
    expect(advisorySchema.parse({ record_id: '1', advisory_status: input }).advisory_status).toBe(
      output,
    );
  });
  it.each([
    ['true', true],
    [' FALSE ', false],
    ['Sample', true],
    [' sample ', true],
    [true, true],
    [false, false],
    [null, null],
    ['', null],
    ['  ', null],
    [undefined, null],
  ])('normalizes sample flag %s without truthiness coercion', (input, output) => {
    expect(advisorySchema.parse({ record_id: '1', is_sample: input }).is_sample).toBe(output);
  });
  it.each(['yes', 'no', '0', '1', 0, 1, [], {}, 'unknown', 'non-sample'])(
    'rejects unsupported sample values %s',
    (is_sample) => {
      expect(advisorySchema.safeParse({ record_id: '1', is_sample }).success).toBe(false);
    },
  );
  it('keeps explicit none, unknown, and missing distinct, including fingerprints', async () => {
    const base = { record_id: '001', advisory_status: 'Clear' };
    const none = advisorySchema.parse({ ...base, advisory_type: 'None' });
    const unknown = advisorySchema.parse({ ...base, advisory_type: 'Unknown' });
    const missing = advisorySchema.parse({ ...base, advisory_type: '   ' });
    expect(none.advisory_type).toBe('none');
    expect(unknown.advisory_type).toBe('unknown');
    expect(missing.advisory_type).toBeNull();
    expect(new Set(await Promise.all([none, unknown, missing].map(fingerprint))).size).toBe(3);
    expect(flagsFor({ ...none, advisory_status: 'active' }, now)).toContain('conflicting_type');
  });
  it('rejects genuinely invalid enums and preserves informative text', () => {
    for (const advisory_status of ['safe', 'None', true, 123])
      expect(advisorySchema.safeParse({ record_id: '1', advisory_status }).success).toBe(false);
    for (const advisory_type of ['potable', 'boilwater', false, {}])
      expect(advisorySchema.safeParse({ record_id: '1', advisory_type }).success).toBe(false);
    expect(
      advisorySchema.parse({
        record_id: '001',
        notes: '  None / Unknown in original notes  ',
        source_agency: '   ',
      }),
    ).toMatchObject({
      record_id: '001',
      notes: '  None / Unknown in original notes  ',
      source_agency: null,
    });
  });
});
