import { useState } from 'react';
import { Download } from 'lucide-react';
import { useData } from '../lib/store';
import { csv, label, today, type Table } from '../lib/domain';
import { Empty, PageHeader, SafetyNote } from '../components/ui';
import { recordDate } from './Records';
import CommunityAnalytics from '../components/CommunityAnalytics';
export default function Reports() {
  const { data } = useData();
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [table, setTable] = useState<Table>('maintenance_records');
  const invalid = Boolean(from && to && from > to);
  const within = (date: string) => (!from || date >= from) && (!to || date <= to) && !invalid;
  const maintenance = data.maintenance_records.filter((r) => within(r.maintenance_date));
  const quality = data.water_quality_records.filter((r) => within(r.testing_date));
  const issues = data.issue_reports.filter((r) => within(r.reported_date));
  const completed = maintenance.filter((r) => r.status === 'completed');
  const overdue = data.filtration_systems.filter(
    (s) => s.status !== 'inactive' && s.next_maintenance_date && s.next_maintenance_date < today(),
  );
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 5 + i);
    const key = d.toISOString().slice(0, 7);
    return {
      label: d.toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }),
      key,
      count: completed.filter((r) => r.maintenance_date.startsWith(key)).length,
    };
  });
  const max = Math.max(1, ...months.map((m) => m.count));
  const exportRows =
    table === 'filtration_systems'
      ? data.filtration_systems
      : data[table].filter((r) => within(recordDate(r)));
  const download = () => {
    const blob = new Blob([csv(exportRows as unknown as Record<string, unknown>[])], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hydroloo-fictional-${table}-${today()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <PageHeader
        title="Reports & insights"
        description="A practical view of recorded work. Every total comes from the shared database."
      />
      <div className="toolbar date-toolbar">
        <label>
          From
          <input
            aria-label="Report start date"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            aria-label="Report end date"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button
          className="button"
          onClick={() => {
            setFrom('');
            setTo('');
          }}
        >
          Clear dates
        </button>
        <span className="result-count">
          {from || to ? 'Filtered event records' : 'All event dates'}
        </span>
      </div>
      {invalid && (
        <p role="alert" className="field-error">
          The end date must be on or after the start date.
        </p>
      )}
      <div className="stats-grid reports-stats">
        {[
          [data.filtration_systems.length, 'Systems · current snapshot'],
          [completed.length, 'Completed maintenance · selected dates'],
          [quality.length, 'Quality records · selected dates'],
          [overdue.length, 'Overdue systems · current snapshot'],
        ].map(([n, title]) => (
          <div className="stat-card" key={title}>
            <span>{title}</span>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Completed maintenance</h2>
              <p>Last six calendar months, within your selected dates.</p>
            </div>
          </div>
          <div
            className="bar-chart"
            role="img"
            aria-label={months.map((m) => `${m.label}: ${m.count} completed`).join(', ')}
          >
            {months.map((m) => (
              <div className="bar-column" key={m.key}>
                <span>{m.count}</span>
                <div className="bar-track">
                  <div className="bar" style={{ height: `${(m.count / max) * 100}%` }} />
                </div>
                <small>{m.label}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Issue resolution</h2>
              <p>Issues reported within selected dates; current status.</p>
            </div>
          </div>
          {['open', 'in_progress', 'resolved'].map((status) => {
            const count = issues.filter((i) => i.status === status).length;
            return (
              <div className="report-row" key={status}>
                <div>
                  <span>{label(status)}</span>
                  <strong>{count}</strong>
                </div>
                <div className="progress-track">
                  <div style={{ width: `${issues.length ? (count / issues.length) * 100 : 0}%` }} />
                </div>
              </div>
            );
          })}
          {!issues.length && <p className="muted padded">No issue reports in this date range.</p>}
        </section>
      </div>
      <section className="panel export-panel">
        <div>
          <h2>Take your records with you</h2>
          <p>
            CSV exports include source fields and fictional-data labels. System exports always
            include all current systems.
          </p>
        </div>
        <div className="export-controls">
          <select
            aria-label="Export record type"
            value={table}
            onChange={(e) => setTable(e.target.value as Table)}
          >
            {Object.keys(data).map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </select>
          <button
            className="button primary"
            disabled={!exportRows.length || invalid}
            onClick={download}
          >
            <Download size={18} />
            Export CSV ({exportRows.length})
          </button>
        </div>
      </section>
      {!data.filtration_systems.length && <Empty title="Your reports start with your records" />}
      <CommunityAnalytics />
      <SafetyNote />
    </>
  );
}
