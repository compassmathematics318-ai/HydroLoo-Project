import { useState } from 'react';
import { z } from 'zod';
import { addDays, label, schemas, today, type RecordRow, type Table } from '../lib/domain';
import { saveRecord } from '../lib/backend';
import { useData } from '../lib/store';
import { Modal, Notice } from './ui';
type Field = {
  key: string;
  title: string;
  type?: string;
  options?: string[];
  required?: boolean;
  hint?: string;
  min?: number;
  max?: number;
};
const fields: Record<Table, Field[]> = {
  filtration_systems: [
    { key: 'name', title: 'System name', required: true },
    { key: 'system_identifier', title: 'Unique identifier', required: true },
    { key: 'location', title: 'Location', required: true },
    { key: 'system_type', title: 'System type', required: true },
    { key: 'manufacturer', title: 'Manufacturer' },
    { key: 'model', title: 'Model' },
    { key: 'installation_date', title: 'Installation date', type: 'date', required: true },
    {
      key: 'maintenance_interval_days',
      title: 'Maintenance interval (days)',
      type: 'number',
      required: true,
      min: 1,
      max: 3650,
    },
    {
      key: 'status',
      title: 'Equipment status',
      options: ['operational', 'under_inspection', 'inactive'],
    },
    { key: 'notes', title: 'Notes', type: 'textarea' },
  ],
  maintenance_records: [
    { key: 'system_id', title: 'Filtration system', required: true },
    { key: 'maintenance_date', title: 'Maintenance date', type: 'date', required: true },
    { key: 'maintenance_type', title: 'Maintenance type', required: true },
    { key: 'status', title: 'Completion status', options: ['scheduled', 'completed', 'cancelled'] },
    { key: 'description', title: 'Description', type: 'textarea', required: true },
    { key: 'technician', title: 'Service provider / technician' },
    { key: 'parts_replaced', title: 'Parts replaced' },
    {
      key: 'next_service_date',
      title: 'Next recommended service',
      type: 'date',
      hint: 'Leave blank to use the configured maintenance interval.',
    },
    { key: 'notes', title: 'Notes', type: 'textarea' },
  ],
  water_quality_records: [
    { key: 'system_id', title: 'Filtration system', required: true },
    { key: 'testing_date', title: 'Testing date', type: 'date', required: true },
    { key: 'testing_location', title: 'Testing location', required: true },
    { key: 'ph', title: 'pH', type: 'number', min: 0, max: 14 },
    { key: 'turbidity', title: 'Turbidity (NTU)', type: 'number', min: 0 },
    {
      key: 'total_dissolved_solids',
      title: 'Total dissolved solids (mg/L)',
      type: 'number',
      min: 0,
    },
    { key: 'chlorine', title: 'Free chlorine (mg/L)', type: 'number', min: 0 },
    { key: 'testing_method', title: 'Testing method', required: true },
    { key: 'testing_source', title: 'Testing organization / source', required: true },
    {
      key: 'verification_status',
      title: 'Verification status',
      options: ['unverified', 'documented', 'verified'],
      hint: 'Verified means an identified qualified source is recorded; Hydroloo does not authenticate reports.',
    },
    {
      key: 'verification_reference',
      title: 'Qualified verifier and report reference',
      hint: 'Required when selecting Verified.',
    },
    { key: 'notes', title: 'Notes', type: 'textarea' },
  ],
  issue_reports: [
    { key: 'system_id', title: 'Filtration system', required: true },
    {
      key: 'category',
      title: 'Issue category',
      options: [
        'maintenance_concern',
        'equipment_malfunction',
        'leak',
        'unusual_observation',
        'testing_concern',
        'other',
      ],
    },
    { key: 'reported_date', title: 'Date reported', type: 'date', required: true },
    { key: 'priority', title: 'Priority', options: ['low', 'medium', 'high', 'urgent'] },
    { key: 'status', title: 'Issue status', options: ['open', 'in_progress', 'resolved'] },
    { key: 'description', title: 'Description', type: 'textarea', required: true },
    {
      key: 'resolution_notes',
      title: 'Resolution notes',
      type: 'textarea',
      hint: 'Required when an issue is resolved.',
    },
  ],
};
export const singular: Record<Table, string> = {
  filtration_systems: 'system',
  maintenance_records: 'maintenance record',
  water_quality_records: 'water-quality record',
  issue_reports: 'issue report',
};
export function RecordForm({
  table,
  record,
  systemId,
  onClose,
}: {
  table: Table;
  record?: RecordRow;
  systemId?: string;
  onClose: () => void;
}) {
  const { data, refresh, online } = useData();
  const [values, setValues] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(
      fields[table].map((f) => [
        f.key,
        record
          ? ((record as unknown as Record<string, unknown>)[f.key] ?? '')
          : f.key === 'system_id'
            ? systemId || data.filtration_systems[0]?.id || ''
            : f.key === 'maintenance_interval_days'
              ? 90
              : f.type === 'date' && f.key !== 'next_service_date'
                ? today()
                : f.options?.[0] || '',
      ]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({}),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const system = data.filtration_systems.find((s) => s.id === values.system_id);
  const next =
    system && values.maintenance_date
      ? addDays(String(values.maintenance_date), system.maintenance_interval_days)
      : null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setErrors({});
    const parsed = schemas[table].safeParse(values);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((x) => [String(x.path[0]), x.message])));
      return;
    }
    setBusy(true);
    try {
      await saveRecord(table, values, record?.id, record?.updated_at);
      await refresh();
      onClose();
    } catch (e) {
      setError(e instanceof z.ZodError ? e.issues[0].message : (e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal title={`${record ? 'Edit' : 'Add'} ${singular[table]}`} onClose={onClose} busy={busy}>
      <form onSubmit={submit}>
        <div className="modal-body">
          <div className="form-notice">
            Fictional public demo • Use sample information only. Changes are visible to everyone.
          </div>
          {error && <Notice error>{error}</Notice>}
          <div className="form-grid">
            {fields[table].map((f) => (
              <label
                className={f.type === 'textarea' ? 'field wide' : 'field'}
                key={f.key}
                htmlFor={`field-${f.key}`}
              >
                <span>
                  {f.title}
                  {f.required && <span aria-hidden="true"> *</span>}
                </span>
                {f.key === 'system_id' ? (
                  <select
                    id={`field-${f.key}`}
                    value={String(values[f.key])}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                    required
                  >
                    <option value="">Select a system</option>
                    {data.filtration_systems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : f.options ? (
                  <select
                    id={`field-${f.key}`}
                    value={String(values[f.key])}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  >
                    {f.options.map((o) => (
                      <option key={o} value={o}>
                        {label(o)}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea
                    id={`field-${f.key}`}
                    value={String(values[f.key] ?? '')}
                    maxLength={4000}
                    required={f.required}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                ) : (
                  <input
                    id={`field-${f.key}`}
                    type={f.type || 'text'}
                    value={String(values[f.key] ?? '')}
                    min={f.min}
                    max={f.max}
                    maxLength={f.key === 'description' ? 4000 : 1000}
                    step={f.key === 'maintenance_interval_days' ? 1 : 'any'}
                    required={f.required}
                    aria-invalid={Boolean(errors[f.key])}
                    aria-describedby={errors[f.key] ? `error-${f.key}` : undefined}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  />
                )}{' '}
                {f.hint && <small>{f.hint}</small>}
                {errors[f.key] && (
                  <small className="field-error" id={`error-${f.key}`}>
                    {errors[f.key]}
                  </small>
                )}
              </label>
            ))}
          </div>
          {table === 'maintenance_records' && next && (
            <p className="form-notice">
              Calculated next service: <strong>{next}</strong>. A specific recommended date
              overrides this calculation. Only completed records update the system schedule.
            </p>
          )}
          {table === 'filtration_systems' && (
            <p className="form-notice">
              Last service comes from completed maintenance records. Next service uses that record
              or the installation date, plus the interval.
            </p>
          )}
          {table === 'water_quality_records' && (
            <p className="safety-note">
              Enter at least one measurement. These measurements alone cannot establish
              drinking-water safety. Demo verification references are fictional.
            </p>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={busy || !online}>
            {busy ? 'Saving to database…' : !online ? 'Offline — cannot save' : 'Save record'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
