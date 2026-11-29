import { beforeEach, expect, it, vi } from 'vitest';
import { validateDataset } from '../src/lib/advisories';
const upsert = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/backend', () => ({ db: { from: () => ({ upsert }) } }));
import { importAdvisories } from '../src/lib/community-service';
const records = validateDataset(
  '[{"record_id":"compat-test","is_sample":true}]',
  'json',
  '2026-11-29',
).records;
const result = (data: unknown, error: unknown) => ({
  select: () => ({ abortSignal: () => Promise.resolve({ data, error }) }),
});
beforeEach(() => {
  vi.stubGlobal('navigator', { onLine: true });
  upsert.mockReset();
});
it('uses active-record uniqueness after migration', async () => {
  upsert.mockReturnValue(result([{ id: 'new' }], null));
  expect(await importAdvisories(records, 'test.json')).toEqual({ imported: 1, repeated: 0 });
  expect(upsert.mock.calls[0][1].onConflict).toBe('organization_id,fingerprint,deleted_at');
  expect(upsert.mock.calls[0][0][0]).not.toHaveProperty('deleted_at');
});
it('preserves imports on the old database only after an explicit missing deletion column error', async () => {
  upsert
    .mockReturnValueOnce(
      result(null, { code: '42703', message: 'column deleted_at does not exist' }),
    )
    .mockReturnValueOnce(result([{ id: 'new' }], null));
  expect(await importAdvisories(records, 'test.json')).toEqual({ imported: 1, repeated: 0 });
  expect(upsert.mock.calls[1][1].onConflict).toBe('organization_id,fingerprint');
});
it('does not mask denied or ambiguous failed writes', async () => {
  upsert.mockReturnValue(result(null, { code: '42501', message: 'Permission denied' }));
  await expect(importAdvisories(records, 'test.json')).rejects.toThrow('Permission denied');
  expect(upsert).toHaveBeenCalledTimes(1);
});
