import { describe, it, expect } from 'vitest';
import {
  addDays,
  scheduleStatus,
  systemSchema,
  qualitySchema,
  maintenanceSchema,
  issueSchema,
  csv,
  type System,
} from '../src/lib/domain';
const system = {
  name: 'Demo',
  system_identifier: 'TEST',
  location: 'Fictional',
  system_type: 'Filter',
  manufacturer: '',
  model: '',
  installation_date: '2026-01-01',
  maintenance_interval_days: 30,
  status: 'operational',
  notes: '',
  next_maintenance_date: '2026-11-28',
} as System;
describe('scheduling rules', () => {
  it('handles leap years and month boundaries', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('distinguishes overdue, due, operational and equipment status', () => {
    expect(scheduleStatus(system, '2026-11-29')).toBe('maintenance_overdue');
    expect(scheduleStatus(system, '2026-11-28')).toBe('maintenance_due');
    expect(scheduleStatus(system, '2026-11-21')).toBe('maintenance_due');
    expect(scheduleStatus(system, '2026-11-20')).toBe('operational');
    expect(scheduleStatus({ ...system, status: 'under_inspection' }, '2026-11-29')).toBe(
      'under_inspection',
    );
  });
  it('rejects zero intervals and impossible dates', () => {
    expect(systemSchema.safeParse({ ...system, maintenance_interval_days: 0 }).success).toBe(false);
    expect(systemSchema.safeParse({ ...system, installation_date: '2026-02-30' }).success).toBe(
      false,
    );
  });
});
describe('input validation', () => {
  const base = { system_id: '10000000-0000-4000-8000-000000000001' };
  it('rejects unreferenced verification and empty measurements', () => {
    const q = {
      ...base,
      testing_date: '2026-01-01',
      testing_location: 'Demo',
      ph: '',
      turbidity: '',
      total_dissolved_solids: '',
      chlorine: '',
      testing_method: 'Demo',
      testing_source: 'Demo',
      verification_status: 'unverified',
      verification_reference: '',
      notes: '',
    };
    expect(qualitySchema.safeParse(q).success).toBe(false);
    expect(qualitySchema.safeParse({ ...q, ph: 7, verification_status: 'verified' }).success).toBe(
      false,
    );
    expect(qualitySchema.safeParse({ ...q, ph: 15 }).success).toBe(false);
    expect(qualitySchema.parse({ ...q, ph: '7.2' }).ph).toBe(7.2);
  });
  it('requires resolution notes', () => {
    expect(
      issueSchema.safeParse({
        ...base,
        category: 'leak',
        description: 'Demo',
        reported_date: '2026-01-01',
        priority: 'low',
        status: 'resolved',
        resolution_notes: '',
      }).success,
    ).toBe(false);
  });
  it('rejects next service before completion', () => {
    expect(
      maintenanceSchema.safeParse({
        ...base,
        maintenance_date: '2026-01-02',
        maintenance_type: 'Demo',
        description: 'Demo',
        technician: '',
        parts_replaced: '',
        notes: '',
        next_service_date: '2026-01-01',
        status: 'completed',
      }).success,
    ).toBe(false);
  });
  it('escapes CSV quotes and neutralizes spreadsheet formula cells', () => {
    const result = csv([{ notes: '=SUM(A1)', location: 'a,"b"\nc' }]);
    expect(result).toContain('"\'=SUM(A1)"');
    expect(result).toContain('"a,""b""\nc"');
  });
});
