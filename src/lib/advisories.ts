import { z } from 'zod';

// Normalize transport spelling before Zod checks the allowed values. Never coerce
// IDs, narrative text, numbers or arbitrary truthy strings into another meaning.
const missingToNull = (v: unknown) =>
  v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v;
const normalizeEnum = (v: unknown) => {
  const value = missingToNull(v);
  return typeof value === 'string'
    ? value
        .trim()
        .toLowerCase()
        .replace(/[\s_-]+/g, '_')
    : value;
};
const normalizeBoolean = (v: unknown) => {
  const value = missingToNull(v);
  if (typeof value !== 'string') return value;
  // The original feed_in_data dictionary defines "Sample" as its fictional marker.
  if (['true', 'sample'].includes(value.trim().toLowerCase())) return true;
  if (value.trim().toLowerCase() === 'false') return false;
  return value; // Invalid values remain invalid; "false" must never become true.
};
const optionalText = z.preprocess(missingToNull, z.string().max(4000).nullable());
const calendar = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) => Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    'Expected a real YYYY-MM-DD date',
  );
const optionalDate = z.preprocess(
  (v) => (typeof v === 'string' ? missingToNull(v.trim()) : missingToNull(v)),
  calendar.nullable(),
);
export const advisorySchema = z
  .object({
    record_id: z
      .string()
      .min(1)
      .max(160)
      .refine((v) => v.trim().length > 0, 'Record ID cannot be blank'),
    location_name: optionalText,
    municipality: optionalText,
    province: optionalText,
    neighbourhood: optionalText,
    advisory_status: z.preprocess(normalizeEnum, z.enum(['active', 'clear', 'unknown']).nullable()),
    advisory_type: z.preprocess(
      normalizeEnum,
      z.enum(['boil_water', 'do_not_drink', 'do_not_use', 'none', 'other', 'unknown']).nullable(),
    ),
    date_issued: optionalDate,
    date_last_updated: optionalDate,
    source_agency: optionalText,
    notes: optionalText,
    is_sample: z.preprocess(normalizeBoolean, z.boolean().nullable()),
  })
  .strict()
  .refine((v) => !v.date_issued || !v.date_last_updated || v.date_last_updated >= v.date_issued, {
    path: ['date_last_updated'],
    message: 'Update date precedes issue date',
  });
export type AdvisoryInput = z.output<typeof advisorySchema>;
export type Advisory = AdvisoryInput & {
  deleted_at: string | null;
  id: string;
  organization_id: string;
  created_at: string;
  fingerprint: string;
  source_file: string;
};
export const advisoryFields = Object.keys(advisorySchema.shape) as (keyof AdvisoryInput)[];
export const advisoryTypeLabels = {
  boil_water: 'Boil Water',
  do_not_drink: 'Do Not Drink',
  do_not_use: 'Do Not Use',
  other: 'Other',
  none: 'None',
  unknown: 'Unknown',
} as const;
export const advisoryTypeKey = (value: AdvisoryInput['advisory_type']) => value || 'unknown';
export const advisoryTypeLabel = (value: AdvisoryInput['advisory_type']) =>
  advisoryTypeLabels[advisoryTypeKey(value)];
export function advisoryRequestDescription(record: AdvisoryInput) {
  return `Please provide current, dated advisory information and an authoritative source for record ${record.record_id} at ${(record.location_name || 'Unknown location').slice(0, 800)}${record.municipality ? `, ${record.municipality.slice(0, 400)}` : ''}. Recorded advisory type: ${advisoryTypeLabel(record.advisory_type)}. Recorded status: ${record.advisory_status || 'unknown'}. Last recorded update: ${record.date_last_updated || 'unknown'}. This is a simulated community information request; the recorded information does not establish current water safety.`;
}

// RFC-style CSV, including escaped quotes, embedded newlines and a UTF-8 BOM.
export function parseCSV(text: string): Record<string, unknown>[] {
  const rows: string[][] = [];
  let row: string[] = [],
    value = '',
    quoted = false,
    closed = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"') {
        if (input[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else value += c;
    } else if (c === '"') {
      if (value || closed) throw new Error('Malformed CSV quoting');
      quoted = true;
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(value);
      value = '';
      closed = false;
      if (c !== ',') {
        if (row.some((x) => x !== '')) rows.push(row);
        row = [];
        if (c === '\r' && input[i + 1] === '\n') i++;
      }
    } else {
      if (closed) throw new Error('Unexpected text after a closing CSV quote');
      value += c;
    }
  }
  if (quoted) throw new Error('Unclosed CSV quote');
  if (value || row.length || closed) {
    row.push(value);
    rows.push(row);
  }
  const headers = rows.shift()?.map((h) => h.trim());
  if (!headers?.length || new Set(headers).size !== headers.length || headers.some((h) => !h))
    throw new Error('CSV requires unique, nonempty column headers');
  return rows.map((cells, i) => {
    if (cells.length !== headers.length)
      throw new Error(
        `CSV row ${i + 2}: expected ${headers.length} columns, found ${cells.length}`,
      );
    // Both formats go through exactly the same schema preprocessing.
    return Object.fromEntries(headers.map((h, j) => [h, cells[j]]));
  });
}
export function validateDataset(text: string, format: 'json' | 'csv', now: string) {
  const errors: string[] = [];
  const records: AdvisoryInput[] = [];
  try {
    const raw: unknown =
      format === 'csv' ? parseCSV(text) : JSON.parse(text.replace(/^\uFEFF/, ''));
    if (!Array.isArray(raw) || !raw.length)
      throw new Error('Select a nonempty array of advisory records');
    if (raw.length > 2000) throw new Error('Import up to 2,000 records at a time');
    raw.forEach((item, i) => {
      const result = advisorySchema.safeParse(item);
      if (!result.success)
        result.error.issues.forEach((e) =>
          errors.push(`Record ${i + 1}, ${e.path.join('.') || 'record'}: ${e.message}`),
        );
      else if ([result.data.date_issued, result.data.date_last_updated].some((d) => d && d > now))
        errors.push(`Record ${i + 1}: dates cannot be in the future`);
      else records.push(result.data);
    });
  } catch (e) {
    errors.push((e as Error).message);
  }
  return { records, errors };
}
export const canonical = (r: AdvisoryInput) => JSON.stringify(advisoryFields.map((k) => r[k]));
export async function fingerprint(r: AdvisoryInput) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(r)))),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
}
export function duplicateReview(records: AdvisoryInput[], existing: AdvisoryInput[]) {
  const seen = new Set(existing.map(canonical));
  const all = [...existing];
  let repeated = 0;
  const potential: string[] = [];
  const fresh: AdvisoryInput[] = [];
  for (const r of records) {
    const key = canonical(r);
    if (seen.has(key)) {
      repeated++;
      continue;
    }
    if (
      all.some(
        (x) =>
          x.record_id === r.record_id ||
          (r.location_name &&
            r.municipality &&
            x.location_name === r.location_name &&
            x.municipality === r.municipality &&
            x.advisory_type === r.advisory_type &&
            x.date_issued === r.date_issued),
      )
    )
      potential.push(r.record_id);
    seen.add(key);
    all.push(r);
    fresh.push(r);
  }
  return { fresh, repeated, potential };
}
export const flagMessages = {
  outdated: 'Request current information; the recorded update exceeds the review threshold.',
  unknown_status: 'Request clarification of the recorded advisory status.',
  missing_source: 'Request source verification: source agency (source_agency) is missing.',
  active: 'Review current authoritative information for this recorded active advisory.',
  missing_update: 'Request dated confirmation: last update date (date_last_updated) is missing.',
  missing_details: 'Request missing location, type or issue-date information.',
  conflicting_type: 'Request clarification: the record says active but lists no advisory type.',
};
export type Flag = keyof typeof flagMessages;
export function missingAdvisoryDetails(r: AdvisoryInput) {
  const fields: [keyof AdvisoryInput, string][] = [
    ['location_name', 'location name (location_name)'],
    ['municipality', 'municipality'],
    ['province', 'province'],
    ['advisory_type', 'advisory type (advisory_type)'],
    ['date_issued', 'issue date (date_issued)'],
  ];
  return fields
    .filter(
      ([key]) => !String(r[key] ?? '').trim() || (key === 'advisory_type' && r[key] === 'unknown'),
    )
    .map(([, name]) => name);
}
export function recommendationsFor(r: AdvisoryInput, now: string, threshold = 30) {
  return flagsFor(r, now, threshold).map((flag) =>
    flag === 'missing_details'
      ? `Request confirmation of missing or unknown fields: ${missingAdvisoryDetails(r).join(', ')}.`
      : flagMessages[flag],
  );
}
export function flagsFor(r: AdvisoryInput, now: string, threshold = 30): Flag[] {
  const flags: Flag[] = [];
  if (
    r.date_last_updated &&
    (Date.parse(now) - Date.parse(r.date_last_updated)) / 86400000 > threshold
  )
    flags.push('outdated');
  if (!r.advisory_status || r.advisory_status === 'unknown') flags.push('unknown_status');
  if (!r.source_agency?.trim()) flags.push('missing_source');
  if (r.advisory_status === 'active') flags.push('active');
  if (r.advisory_status === 'active' && r.advisory_type === 'none') flags.push('conflicting_type');
  if (!r.date_last_updated) flags.push('missing_update');
  if (missingAdvisoryDetails(r).length) flags.push('missing_details');
  return flags;
}
export const countBy = <T>(rows: T[], key: (r: T) => string | null) => {
  const counts: Record<string, number> = Object.create(null);
  rows.forEach((r) => {
    const k = key(r)?.trim() || 'Unknown';
    counts[k] = (counts[k] || 0) + 1;
  });
  return counts;
};
export function analyzeAdvisories(records: AdvisoryInput[], now: string, threshold = 30) {
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 3650)
    throw new Error('Review threshold must be 1–3650 days');
  calendar.parse(now);
  const flags = records.map((r) => flagsFor(r, now, threshold));
  const complete = (v: unknown) =>
    v !== null &&
    v !== undefined &&
    v !== '' &&
    v !== 'unknown' &&
    (typeof v !== 'string' || v.trim() !== '');
  const completeness = Object.fromEntries(
    advisoryFields.map((k) => [k, records.filter((r) => complete(r[k])).length]),
  );
  return {
    total: records.length,
    statuses: countBy(records, (r) => r.advisory_status || 'unknown'),
    types: countBy(records, (r) => advisoryTypeKey(r.advisory_type)),
    municipalities: countBy(records, (r) => r.municipality),
    neighbourhoods: countBy(records, (r) => r.neighbourhood),
    flags: Object.fromEntries(
      Object.keys(flagMessages).map((k) => [k, flags.filter((f) => f.includes(k as Flag)).length]),
    ),
    followUp: flags.filter((f) => f.length).length,
    completeness,
    completePercent: records.length
      ? (100 * Object.values(completeness).reduce((a, b) => a + b, 0)) /
        (records.length * advisoryFields.length)
      : null,
  };
}

export const requestStatuses = [
  'submitted',
  'acknowledged',
  'under_review',
  'responded',
  'resolved',
] as const;
export type RequestStatus = (typeof requestStatuses)[number];
export const categories = [
  'water_concern',
  'updated_information',
  'clarification',
  'source_verification',
  'infrastructure',
  'maintenance',
] as const;
export type CommunityRequest = {
  id: string;
  organization_id: string;
  advisory_id: string | null;
  category: (typeof categories)[number];
  description: string;
  created_at: string;
  is_simulated: true;
};
export type RequestUpdate = {
  id: string;
  organization_id: string;
  request_id: string;
  status: RequestStatus;
  message: string;
  created_at: string;
  is_simulated: true;
  system_id: string | null;
  maintenance_id: string | null;
  quality_id: string | null;
};
export const historyFor = (id: string, updates: RequestUpdate[]) =>
  updates
    .filter((u) => u.request_id === id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
export const statusFor = (id: string, updates: RequestUpdate[]): RequestStatus =>
  historyFor(id, updates).at(-1)?.status || 'submitted';
export function participation(requests: CommunityRequest[], updates: RequestUpdate[]) {
  const ack = requests.filter((r) =>
    historyFor(r.id, updates).some((u) => u.status === 'acknowledged'),
  ).length;
  const times = requests.flatMap((r) => {
    const u = historyFor(r.id, updates).find((u) => u.status === 'responded');
    return u ? [Math.max(0, (Date.parse(u.created_at) - Date.parse(r.created_at)) / 3600000)] : [];
  });
  return {
    total: requests.length,
    outstanding: requests.filter((r) => statusFor(r.id, updates) !== 'resolved').length,
    acknowledged: ack,
    responded: times.length,
    acknowledgementRate: requests.length ? (100 * ack) / requests.length : null,
    responseRate: requests.length ? (100 * times.length) / requests.length : null,
    meanResponseHours: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
    followUpActions: updates.length,
    statuses: countBy(requests, (r) => statusFor(r.id, updates)),
    categories: countBy(requests, (r) => r.category),
  };
}
