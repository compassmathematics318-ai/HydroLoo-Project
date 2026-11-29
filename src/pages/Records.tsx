import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2, CalendarDays, Search } from 'lucide-react';
import { useData } from '../lib/store';
import { deleteRecord } from '../lib/backend';
import {
  formatDate,
  label,
  today,
  type RecordRow,
  type Table,
  type Maintenance,
  type Quality,
  type Issue,
} from '../lib/domain';
import {
  AddButton,
  Badge,
  DeleteDialog,
  Empty,
  Notice,
  PageHeader,
  SafetyNote,
} from '../components/ui';
import { RecordForm, singular } from '../components/RecordForm';
type ChildTable = Exclude<Table, 'filtration_systems'>;
const titles = {
  maintenance_records: ['Maintenance', 'Keep service schedules and completed work connected.'],
  water_quality_records: [
    'Water-quality records',
    'Measurements, methods, and sources in their proper context.',
  ],
  issue_reports: ['Issue reports', 'Track observations from first report through resolution.'],
};
export default function Records({ table }: { table: ChildTable }) {
  const { data } = useData();
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState('all');
  const scheduled = data.filtration_systems
    .filter(
      (s) =>
        s.status !== 'inactive' &&
        s.next_maintenance_date &&
        (view === 'overdue'
          ? s.next_maintenance_date < today()
          : s.next_maintenance_date >= today()),
    )
    .sort((a, b) => a.next_maintenance_date!.localeCompare(b.next_maintenance_date!));
  return (
    <>
      <PageHeader
        title={titles[table][0]}
        description={titles[table][1]}
        action={<AddButton onClick={() => setAdding(true)}>Add {singular[table]}</AddButton>}
      />
      {table === 'water_quality_records' && (
        <Notice>
          <strong>Records, not safety certification.</strong> Unverified: source not confirmed.
          Documented: a method and source are recorded. Verified: an identified qualified source and
          report reference are recorded. Hydroloo does not independently authenticate either. Every
          demo result is fictional.
        </Notice>
      )}
      {table === 'maintenance_records' && (
        <>
          <div className="tabs page-tabs">
            {[
              ['all', 'All records'],
              ['upcoming', 'Upcoming'],
              ['overdue', 'Overdue'],
              ['completed', 'Completed'],
            ].map(([key, title]) => (
              <button
                key={key}
                className={view === key ? 'active' : ''}
                onClick={() => setView(key)}
              >
                {title}
              </button>
            ))}
          </div>
          {['upcoming', 'overdue'].includes(view) && (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>{view === 'overdue' ? 'Overdue systems' : 'Upcoming system service'}</h2>
                  <p>Calculated from each system’s recorded service history.</p>
                </div>
              </div>
              {scheduled.map((s) => (
                <Link className="schedule-row" to={`/app/systems/${s.id}`} key={s.id}>
                  <CalendarDays size={22} />
                  <div className="row-main">
                    <strong>{s.name}</strong>
                    <small>{s.location}</small>
                  </div>
                  <strong>{formatDate(s.next_maintenance_date)}</strong>
                </Link>
              ))}
              {!scheduled.length && <Empty title="No systems in this schedule" />}
            </section>
          )}
        </>
      )}
      {!data.filtration_systems.length && (
        <Notice>
          Add a <Link to="/app/systems">filtration system</Link> before creating associated records.
        </Notice>
      )}
      <RecordList table={table} view={view} />
      {adding && <RecordForm table={table} onClose={() => setAdding(false)} />}
      <SafetyNote />
    </>
  );
}
export function RecordList({
  table,
  systemId,
  view = 'all',
}: {
  table: ChildTable;
  systemId?: string;
  view?: string;
}) {
  const { data, refresh } = useData();
  const [editing, setEditing] = useState<RecordRow | null>(null),
    [deleting, setDeleting] = useState<RecordRow | null>(null),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all');
  const systemName = (id: string) =>
    data.filtration_systems.find((s) => s.id === id)?.name || 'Deleted system';
  const rows = data[table]
    .filter((r) => !systemId || r.system_id === systemId)
    .filter(
      (r) =>
        JSON.stringify(r).toLowerCase().includes(search.toLowerCase()) ||
        systemName(r.system_id).toLowerCase().includes(search.toLowerCase()),
    )
    .filter(
      (r) =>
        filter === 'all' ||
        ('verification_status' in r ? r.verification_status : r.status) === filter,
    )
    .filter(
      (r) =>
        table !== 'maintenance_records' ||
        view === 'all' ||
        (view === 'completed'
          ? 'status' in r && r.status === 'completed'
          : 'status' in r &&
            r.status === 'scheduled' &&
            'maintenance_date' in r &&
            (view === 'overdue' ? r.maintenance_date < today() : r.maintenance_date >= today())),
    )
    .sort((a, b) => recordDate(b).localeCompare(recordDate(a)));
  const options =
    table === 'maintenance_records'
      ? ['scheduled', 'completed', 'cancelled']
      : table === 'water_quality_records'
        ? ['unverified', 'documented', 'verified']
        : ['open', 'in_progress', 'resolved'];
  return (
    <>
      <div className="toolbar">
        <label className="search-box">
          <Search size={18} />
          <input
            aria-label="Search records"
            placeholder="Search records…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter records by status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          {options.map((x) => (
            <option key={x} value={x}>
              {label(x)}
            </option>
          ))}
        </select>
        <span className="result-count">{rows.length} records</span>
      </div>
      <div className="records-list">
        {rows.map((r) => (
          <article className="record-card" key={r.id}>
            <div className="record-card-heading">
              <div>
                <span className="record-label">FICTIONAL DEMO · {formatDate(recordDate(r))}</span>
                <h3>
                  {'maintenance_type' in r
                    ? r.maintenance_type
                    : 'category' in r
                      ? label(r.category)
                      : r.testing_location}
                </h3>
                <Link className="system-reference" to={`/app/systems/${r.system_id}`}>
                  {systemName(r.system_id)}
                </Link>
              </div>
              <div className="record-badges">
                {'priority' in r && <Badge value={r.priority} />}
                <Badge value={'verification_status' in r ? r.verification_status : r.status} />
              </div>
            </div>
            {'description' in r && <p className="record-description">{r.description}</p>}
            {'ph' in r && (
              <div className="measurements">
                {[
                  ['pH', r.ph, ''],
                  ['Turbidity', r.turbidity, 'NTU'],
                  ['Dissolved solids', r.total_dissolved_solids, 'mg/L'],
                  ['Free chlorine', r.chlorine, 'mg/L'],
                ].map(([name, value, unit]) => (
                  <div key={String(name)}>
                    <small>{name}</small>
                    <strong>
                      {value ?? '—'} <span>{value !== null ? unit : ''}</span>
                    </strong>
                  </div>
                ))}
              </div>
            )}
            <div className="record-footer">
              <details>
                <summary>Record details</summary>
                <dl className="record-details">
                  {Object.entries(r)
                    .filter(
                      ([key]) =>
                        ![
                          'id',
                          'organization_id',
                          'system_id',
                          'is_demo',
                          'created_at',
                          'updated_at',
                          'description',
                        ].includes(key),
                    )
                    .map(([key, value]) => (
                      <div key={key}>
                        <dt>{label(key)}</dt>
                        <dd>
                          {value === null || value === ''
                            ? 'Not recorded'
                            : typeof value === 'string' && key.endsWith('_date')
                              ? formatDate(value)
                              : String(value)}
                        </dd>
                      </div>
                    ))}
                </dl>
              </details>
              <div className="record-actions">
                <button className="button small" onClick={() => setEditing(r)}>
                  <Pencil size={15} />
                  Edit
                </button>
                <button
                  className="icon-button delete"
                  aria-label="Delete record"
                  onClick={() => setDeleting(r)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && (
        <Empty title="No matching records">Add a record or adjust the filters to see more.</Empty>
      )}
      {editing && (
        <RecordForm
          key={editing.id}
          table={table}
          record={editing}
          onClose={() => setEditing(null)}
        />
      )}{' '}
      {deleting && (
        <DeleteDialog
          name={singular[table]}
          onClose={() => setDeleting(null)}
          onDelete={async () => {
            await deleteRecord(table, deleting.id, deleting.updated_at);
            await refresh();
          }}
        />
      )}
    </>
  );
}
export function recordDate(r: Maintenance | Quality | Issue) {
  return 'maintenance_date' in r
    ? r.maintenance_date
    : 'testing_date' in r
      ? r.testing_date
      : r.reported_date;
}
