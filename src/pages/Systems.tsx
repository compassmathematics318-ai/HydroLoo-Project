import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search, MapPin, Cylinder, Pencil, Trash2, Wrench } from 'lucide-react';
import { useData } from '../lib/store';
import { deleteRecord } from '../lib/backend';
import { formatDate, label, scheduleStatus, type System } from '../lib/domain';
import { AddButton, Badge, DeleteDialog, Empty, PageHeader, SafetyNote } from '../components/ui';
import { RecordForm } from '../components/RecordForm';
import { RecordList } from './Records';
export default function Systems() {
  const { data, refresh } = useData();
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState('all'),
    [editing, setEditing] = useState<System | true | null>(null),
    [deleting, setDeleting] = useState<System | null>(null);
  const systems = data.filtration_systems.filter(
    (s) =>
      `${s.name} ${s.system_identifier} ${s.location}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (status === 'all' || scheduleStatus(s) === status),
  );
  return (
    <>
      <PageHeader
        title="Filtration systems"
        description="Your infrastructure, organized in one place."
        action={<AddButton onClick={() => setEditing(true)}>Add system</AddButton>}
      />
      <div className="toolbar">
        <label className="search-box">
          <Search size={18} />
          <input
            aria-label="Search systems"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, identifier, or location…"
          />
        </label>
        <select
          aria-label="Filter systems by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {[
            'all',
            'operational',
            'maintenance_due',
            'maintenance_overdue',
            'under_inspection',
            'inactive',
          ].map((x) => (
            <option key={x} value={x}>
              {x === 'all' ? 'All statuses' : label(x)}
            </option>
          ))}
        </select>
        <span className="result-count">{systems.length} systems</span>
      </div>
      <div className="systems-grid">
        {systems.map((s) => (
          <article className="system-card" key={s.id}>
            <div className="system-card-top">
              <span className="equipment-icon">
                <Cylinder size={25} />
              </span>
              <Badge value={scheduleStatus(s)} />
            </div>
            <span className="record-label">{s.system_identifier} · FICTIONAL DEMO</span>
            <h2>
              <Link to={`/app/systems/${s.id}`}>{s.name}</Link>
            </h2>
            <p className="location">
              <MapPin size={15} />
              {s.location}
            </p>
            <div className="system-meta">
              <div>
                <span>System type</span>
                <strong>{s.system_type}</strong>
              </div>
              <div>
                <span>Next maintenance</span>
                <strong>{formatDate(s.next_maintenance_date)}</strong>
              </div>
              <div>
                <span>Service interval</span>
                <strong>{s.maintenance_interval_days} days</strong>
              </div>
            </div>
            <div className="card-actions">
              <Link className="button" to={`/app/systems/${s.id}`}>
                View system
              </Link>
              <button
                className="icon-button"
                aria-label={`Edit ${s.name}`}
                onClick={() => setEditing(s)}
              >
                <Pencil size={18} />
              </button>
              <button
                className="icon-button delete"
                aria-label={`Delete ${s.name}`}
                onClick={() => setDeleting(s)}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!systems.length && (
        <Empty title={search || status !== 'all' ? 'No matching systems' : 'No systems yet'}>
          {search || status !== 'all'
            ? 'Try another search or status filter.'
            : 'Add a fictional filtration system to begin tracking its service history.'}
        </Empty>
      )}
      {editing && (
        <RecordForm
          table="filtration_systems"
          record={editing === true ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}{' '}
      {deleting && (
        <DeleteDialog
          name={deleting.name}
          cascade
          onClose={() => setDeleting(null)}
          onDelete={async () => {
            await deleteRecord('filtration_systems', deleting.id, deleting.updated_at);
            await refresh();
          }}
        />
      )}
      <SafetyNote />
    </>
  );
}
export function SystemDetails() {
  const { id } = useParams();
  const { data } = useData();
  const system = data.filtration_systems.find((s) => s.id === id);
  const [tab, setTab] = useState<'maintenance_records' | 'water_quality_records' | 'issue_reports'>(
      'maintenance_records',
    ),
    [edit, setEdit] = useState(false),
    [add, setAdd] = useState(false);
  if (!system)
    return (
      <>
        <Link to="/app/systems">Back to systems</Link>
        <Empty title="System not found">It may have been deleted by another demo visitor.</Empty>
      </>
    );
  return (
    <>
      <Link className="back-link" to="/app/systems">
        All systems
      </Link>
      <PageHeader
        eyebrow={`${system.system_identifier} · FICTIONAL DEMO`}
        title={system.name}
        description={system.location}
        action={
          <button className="button" onClick={() => setEdit(true)}>
            <Pencil size={17} />
            Edit system
          </button>
        }
      />
      <section className="panel detail-panel">
        <div className="detail-heading">
          <Cylinder size={28} />
          <Badge value={scheduleStatus(system)} />
        </div>
        <dl className="detail-grid">
          {[
            ['Type', system.system_type],
            ['Manufacturer', system.manufacturer || 'Not recorded'],
            ['Model', system.model || 'Not recorded'],
            ['Installed', formatDate(system.installation_date)],
            ['Interval', `${system.maintenance_interval_days} days`],
            ['Last maintenance', formatDate(system.last_maintenance_date)],
            ['Next maintenance', formatDate(system.next_maintenance_date)],
            ['Equipment status', label(system.status)],
          ].map(([a, b]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
        {system.notes && <p className="detail-notes">{system.notes}</p>}
      </section>
      <div className="section-toolbar">
        <div className="tabs" aria-label="System record categories">
          {[
            ['maintenance_records', 'Maintenance'],
            ['water_quality_records', 'Water quality'],
            ['issue_reports', 'Issues'],
          ].map(([key, name]) => (
            <button
              className={tab === key ? 'active' : ''}
              key={key}
              onClick={() => setTab(key as typeof tab)}
            >
              {name}
            </button>
          ))}
        </div>
        <AddButton onClick={() => setAdd(true)}>Add record</AddButton>
      </div>
      <RecordList table={tab} systemId={id} />
      {edit && (
        <RecordForm table="filtration_systems" record={system} onClose={() => setEdit(false)} />
      )}{' '}
      {add && <RecordForm table={tab} systemId={id} onClose={() => setAdd(false)} />}
      <SafetyNote />
    </>
  );
}
