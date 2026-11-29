import { beforeEach, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/backend', () => ({ db: { rpc } }));
import { deleteAdvisories } from '../src/lib/community-service';
beforeEach(() => {
  vi.stubGlobal('navigator', { onLine: true });
  rpc.mockReset();
});
it('does not contact the backend without explicit confirmation', async () => {
  await expect(deleteAdvisories(['id'], false)).rejects.toThrow('Confirm deletion');
  expect(rpc).not.toHaveBeenCalled();
});
it('requires a nonempty distinct selection', async () => {
  await expect(deleteAdvisories([], true)).rejects.toThrow('Select');
  await expect(deleteAdvisories(['id', 'id'], true)).rejects.toThrow('Select');
  expect(rpc).not.toHaveBeenCalled();
});
it('requires an online connection', async () => {
  vi.stubGlobal('navigator', { onLine: false });
  await expect(deleteAdvisories(['id'], true)).rejects.toThrow('offline');
  expect(rpc).not.toHaveBeenCalled();
});
it('sends exactly the confirmed IDs and accepts only the exact confirmed count', async () => {
  rpc.mockReturnValue({ abortSignal: () => Promise.resolve({ data: 2, error: null }) });
  expect(await deleteAdvisories(['one', 'two'], true)).toBe(2);
  expect(rpc).toHaveBeenCalledWith('delete_demo_advisories', {
    record_ids: ['one', 'two'],
    confirm_deletion: true,
  });
  rpc.mockReturnValue({ abortSignal: () => Promise.resolve({ data: 1, error: null }) });
  await expect(deleteAdvisories(['one', 'two'], true)).rejects.toThrow('did not confirm');
});
it('propagates server failures rather than reporting success', async () => {
  rpc.mockReturnValue({
    abortSignal: () => Promise.resolve({ data: null, error: { message: 'Deletion denied' } }),
  });
  await expect(deleteAdvisories(['one'], true)).rejects.toThrow('Deletion denied');
});
