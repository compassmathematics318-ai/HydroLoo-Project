import { z } from 'zod';
export const DEMO_ORG = '00000000-0000-4000-8000-000000000001';
import type { Advisory, CommunityRequest, RequestUpdate } from './advisories';
const text = (max = 4000) => z.string().trim().max(max);
const required = (max = 160) => text(max).min(1, 'This field is required');
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date')
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    'Choose a real calendar date',
  );
const optionalDate = z
  .union([date, z.literal('')])
  .nullable()
  .transform((v) => v || null);
const measurement = (max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null ? null : Number(v)),
    z.number().finite().min(0).max(max).nullable(),
  );
export const systemSchema = z.object({
  name: required(),
  system_identifier: required(80),
  location: required(250),
  system_type: required(100),
  manufacturer: text(160),
  model: text(160),
  installation_date: date,
  maintenance_interval_days: z.coerce.number().int().min(1).max(3650),
  status: z.enum(['operational', 'under_inspection', 'inactive']),
  notes: text(),
});
export const maintenanceSchema = z
  .object({
    system_id: z.string().uuid(),
    maintenance_date: date,
    maintenance_type: required(120),
    description: required(4000),
    technician: text(160),
    parts_replaced: text(1000),
    notes: text(),
    next_service_date: optionalDate,
    status: z.enum(['scheduled', 'completed', 'cancelled']),
  })
  .refine((v) => !v.next_service_date || v.next_service_date > v.maintenance_date, {
    message: 'Next service must be after the maintenance date',
    path: ['next_service_date'],
  })
  .refine((v) => v.status !== 'completed' || v.maintenance_date <= today(), {
    message: 'Completed maintenance cannot be in the future',
    path: ['maintenance_date'],
  });
export const qualitySchema = z
  .object({
    system_id: z.string().uuid(),
    testing_date: date,
    testing_location: required(250),
    ph: measurement(14),
    turbidity: measurement(1000000),
    total_dissolved_solids: measurement(1000000),
    chlorine: measurement(1000000),
    testing_method: required(250),
    testing_source: required(250),
    verification_status: z.enum(['unverified', 'documented', 'verified']),
    verification_reference: text(1000),
    notes: text(),
  })
  .refine(
    (v) => [v.ph, v.turbidity, v.total_dissolved_solids, v.chlorine].some((x) => x !== null),
    { message: 'Enter at least one measurement', path: ['ph'] },
  )
  .refine((v) => v.verification_status !== 'verified' || v.verification_reference.length > 0, {
    message: 'Identify the qualified verifier and report reference',
    path: ['verification_reference'],
  })
  .refine((v) => v.testing_date <= today(), {
    message: 'Testing date cannot be in the future',
    path: ['testing_date'],
  });
export const issueSchema = z
  .object({
    system_id: z.string().uuid(),
    category: z.enum([
      'maintenance_concern',
      'equipment_malfunction',
      'leak',
      'unusual_observation',
      'testing_concern',
      'other',
    ]),
    description: required(4000),
    reported_date: date,
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    status: z.enum(['open', 'in_progress', 'resolved']),
    resolution_notes: text(),
  })
  .refine((v) => v.status !== 'resolved' || v.resolution_notes.length > 0, {
    message: 'Describe the resolution',
    path: ['resolution_notes'],
  })
  .refine((v) => v.reported_date <= today(), {
    message: 'Reported date cannot be in the future',
    path: ['reported_date'],
  });
export const schemas = {
  filtration_systems: systemSchema,
  maintenance_records: maintenanceSchema,
  water_quality_records: qualitySchema,
  issue_reports: issueSchema,
};
export type Table = keyof typeof schemas;
export type BaseRow = {
  id: string;
  organization_id: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
};
export type System = z.output<typeof systemSchema> &
  BaseRow & { last_maintenance_date: string | null; next_maintenance_date: string | null };
export type Maintenance = z.output<typeof maintenanceSchema> & BaseRow;
export type Quality = z.output<typeof qualitySchema> & BaseRow;
export type Issue = z.output<typeof issueSchema> & BaseRow;
export type RecordRow = System | Maintenance | Quality | Issue;
export type Data = {
  archived_water_advisories: Advisory[];
  water_advisories: Advisory[];
  community_requests: CommunityRequest[];
  request_updates: RequestUpdate[];
  filtration_systems: System[];
  maintenance_records: Maintenance[];
  water_quality_records: Quality[];
  issue_reports: Issue[];
};
export const emptyData: Data = {
  archived_water_advisories: [],
  water_advisories: [],
  community_requests: [],
  request_updates: [],
  filtration_systems: [],
  maintenance_records: [],
  water_quality_records: [],
  issue_reports: [],
};
export function today() {
  return new Date().toISOString().slice(0, 10);
}
export function addDays(value: string, days: number) {
  const d = new Date(`${value}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function label(value: string) {
  return value.replaceAll('_', ' ').replace(/^./, (x) => x.toUpperCase());
}
export function formatDate(value: string | null | undefined) {
  return value
    ? new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(`${value.slice(0, 10)}T12:00:00`),
      )
    : 'Not recorded';
}
export function scheduleStatus(system: System, now = today()) {
  if (system.status !== 'operational') return system.status;
  if (!system.next_maintenance_date) return 'not_scheduled';
  if (system.next_maintenance_date < now) return 'maintenance_overdue';
  if (system.next_maintenance_date <= addDays(now, 7)) return 'maintenance_due';
  return 'operational';
}
export function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    let s = String(v ?? '');
    if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    '\uFEFF' +
    [
      keys.map(cell).join(','),
      ...rows.map((row) => keys.map((key) => cell(row[key])).join(',')),
    ].join('\r\n')
  );
}
