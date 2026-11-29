import { expect, it } from 'vitest';
import { advisoryRequestDescription, advisorySchema, statusFor } from '../src/lib/advisories';
it('builds a dated-information request from the advisory without inventing missing values', () => {
  const sample = advisorySchema.parse({ record_id: 'SAMPLE-003', is_sample: true });
  expect(advisoryRequestDescription(sample)).toContain('record SAMPLE-003 at Unknown location');
  expect(advisoryRequestDescription(sample)).toContain('Recorded advisory type: Unknown');
  expect(advisoryRequestDescription(sample)).toContain('Recorded status: unknown');
  expect(advisoryRequestDescription(sample)).toContain('Last recorded update: unknown');
  expect(statusFor('new-request', [])).toBe('submitted');
});
it('bounds automated descriptions to the database limit and preserves explicit None', () => {
  const sample = advisorySchema.parse({
    record_id: 'x'.repeat(160),
    location_name: 'l'.repeat(4000),
    municipality: 'm'.repeat(4000),
    advisory_type: 'None',
  });
  expect(advisoryRequestDescription(sample).length).toBeLessThan(4000);
  expect(advisoryRequestDescription(sample)).toContain('Recorded advisory type: None');
});
