import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  analyzeAdvisories,
  canonical,
  duplicateReview,
  fingerprint,
  flagsFor,
  parseCSV,
  participation,
  validateDataset,
  type CommunityRequest,
  type RequestUpdate,
} from '../src/lib/advisories';
const now = '2026-11-29';
const sample = readFileSync('sample_water_advisories.json', 'utf8');
const parsed = () => validateDataset(sample, 'json', now).records;
describe('advisory ingestion and deterministic analysis', () => {
  it('loads matching JSON and CSV samples, preserving identifiers and nulls', () => {
    const json = validateDataset(sample, 'json', now);
    const csv = validateDataset(readFileSync('sample_water_advisories.csv', 'utf8'), 'csv', now);
    expect(json.errors).toEqual([]);
    expect(csv.errors).toEqual([]);
    expect(csv.records).toEqual(json.records);
    expect(json.records).toHaveLength(8);
    const missing = validateDataset('[{"record_id":"001"}]', 'json', now).records[0];
    expect(missing.record_id).toBe('001');
    expect(missing.is_sample).toBeNull();
    expect(missing.advisory_status).toBeNull();
  });
  it.each([
    '{}',
    '[]',
    'broken',
    '[{"record_id":12}]',
    '[{"record_id":"X","is_sample":"yes"}]',
    '[{"record_id":"X","advisory_status":"safe"}]',
    '[{"record_id":"X","date_issued":"2026-02-30"}]',
    '[{"record_id":"X","date_issued":"2027-01-01"}]',
    '[{"record_id":"X","date_issued":"2026-11-01","date_last_updated":"2026-10-01"}]',
    '[{"record_id":"X","unexpected":"value"}]',
  ])('rejects malformed input %s', (input) =>
    expect(validateDataset(input, 'json', now).errors.length).toBeGreaterThan(0),
  );
  it('handles CSV quoting and rejects malformed columns', () => {
    expect(parseCSV('record_id,notes\r\n"001","Two, fields\nand ""quotes"""')[0]).toEqual({
      record_id: '001',
      notes: 'Two, fields\nand "quotes"',
    });
    expect(() => parseCSV('record_id,record_id\nx,x')).toThrow();
    expect(() => parseCSV('record_id,notes\nx')).toThrow();
    expect(() => parseCSV('record_id\n"unclosed')).toThrow();
  });
  it('computes overlapping flags, completeness and geography from records', () => {
    const rows = parsed();
    const a = analyzeAdvisories(rows, now);
    expect(a.total).toBe(8);
    expect(a.statuses).toEqual({ active: 3, clear: 2, unknown: 3 });
    expect(a.flags.outdated).toBe(3);
    expect(a.flags.missing_update).toBe(2);
    expect(a.flags.missing_source).toBe(3);
    expect(a.followUp).toBe(7);
    expect(a.neighbourhoods.Unknown).toBe(2);
    expect(flagsFor(rows[2], now)).toEqual(
      expect.arrayContaining(['outdated', 'unknown_status', 'missing_source']),
    );
    expect(rows[2].advisory_status).toBe('unknown');
    expect(a.completePercent).toBeGreaterThan(0);
    expect(analyzeAdvisories([], now).completePercent).toBeNull();
    expect(() => analyzeAdvisories(rows, now, 0)).toThrow();
  });
  it('uses a strict, configurable UTC day threshold', () => {
    const row = { ...parsed()[0], date_last_updated: '2026-10-30' };
    expect(flagsFor(row, now, 30)).not.toContain('outdated');
    expect(flagsFor(row, now, 29)).toContain('outdated');
  });
  it('detects repeated imports without merging distinct IDs or revisions', async () => {
    const r = parsed()[0];
    const changed = { ...r, notes: 'Changed source note' };
    const different = { ...r, record_id: 'different' };
    const result = duplicateReview([r, changed, different, r], [r]);
    expect(result.repeated).toBe(2);
    expect(result.fresh).toEqual([changed, different]);
    expect(result.potential).toEqual([r.record_id, 'different']);
    expect(await fingerprint(r)).toHaveLength(64);
    expect(await fingerprint({ ...r })).toBe(await fingerprint(r));
    expect(await fingerprint(different)).not.toBe(await fingerprint(r));
    expect(canonical(changed)).not.toBe(canonical(r));
  });
});
it('derives participation from recorded histories and avoids invented zero response times', () => {
  const r = {
    id: 'r',
    created_at: '2026-11-01T10:00:00Z',
    category: 'clarification',
  } as CommunityRequest;
  const updates = [
    { id: 'u1', request_id: 'r', status: 'acknowledged', created_at: '2026-11-01T11:00:00Z' },
    { id: 'u2', request_id: 'r', status: 'under_review', created_at: '2026-11-01T12:00:00Z' },
    { id: 'u3', request_id: 'r', status: 'responded', created_at: '2026-11-01T14:00:00Z' },
    { id: 'u4', request_id: 'r', status: 'responded', created_at: '2026-11-01T15:00:00Z' },
  ] as RequestUpdate[];
  expect(participation([r], updates)).toMatchObject({
    acknowledgementRate: 100,
    responseRate: 100,
    meanResponseHours: 4,
    outstanding: 1,
    followUpActions: 4,
  });
  expect(participation([], []).responseRate).toBeNull();
  expect(participation([r], []).meanResponseHours).toBeNull();
});
