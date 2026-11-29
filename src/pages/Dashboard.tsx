import { Link } from 'react-router-dom';
import {
  Cylinder,
  Wrench,
  FlaskConical,
  TriangleAlert,
  CalendarDays,
  MapPin,
  CircleCheck,
} from 'lucide-react';
import { useData } from '../lib/store';
import { formatDate, scheduleStatus, today, addDays } from '../lib/domain';
import { Badge, Empty, PageHeader, SafetyNote } from '../components/ui';
import CommunityAnalytics from '../components/CommunityAnalytics';
export default function Dashboard() {
  const { data } = useData();
  const systems = data.filtration_systems;
  const due = systems.filter(
    (s) =>
      s.status !== 'inactive' &&
      s.next_maintenance_date &&
      s.next_maintenance_date <= addDays(today(), 7),
  );
  const open = data.issue_reports.filter((i) => i.status !== 'resolved');
  const recent = [...data.maintenance_records]
    .filter((r) => r.status === 'completed')
    .sort((a, b) => b.maintenance_date.localeCompare(a.maintenance_date))
    .slice(0, 4);
  const upcoming = [...systems]
    .filter((s) => s.status !== 'inactive' && s.next_maintenance_date)
    .sort((a, b) => a.next_maintenance_date!.localeCompare(b.next_maintenance_date!))
    .slice(0, 4);
  const quality = [...data.water_quality_records]
    .sort((a, b) => b.testing_date.localeCompare(a.testing_date))
    .slice(0, 3);
  return (
    <>
      <PageHeader
        eyebrow="YOUR WATER INFRASTRUCTURE, CONNECTED"
        title="Workspace overview"
        description="A clearer picture of your systems, service schedules, and records."
        action={
          <Link className="button primary" to="/app/maintenance">
            {' '}
            <Wrench size={17} />
            Log maintenance
          </Link>
        }
      />
      <div className="stats-grid">
        {[
          [systems.length, 'Systems managed', 'Across your workspace', Cylinder, 'blue'],
          [due.length, 'Maintenance due', 'Overdue or due within 7 days', Wrench, 'amber'],
          [
            data.water_quality_records.length,
            'Quality records',
            'Recorded measurements',
            FlaskConical,
            'cyan',
          ],
          [open.length, 'Open issues', 'Awaiting resolution', TriangleAlert, 'purple'],
        ].map(([value, title, hint, Icon, tone]) => {
          const Component = Icon as typeof Cylinder;
          return (
            <div className="stat-card" key={String(title)}>
              <div className={`stat-icon ${tone}`}>
                <Component size={21} />
              </div>
              <span className="stat-label">{String(title)}</span>
              <strong>{String(value)}</strong>
              <small>{String(hint)}</small>
            </div>
          );
        })}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Maintenance on the horizon</h2>
              <p>Prioritize the next service visit.</p>
            </div>
            <Link to="/app/maintenance">View schedule</Link>
          </div>
          {upcoming.length ? (
            <div className="schedule-list">
              {upcoming.map((s) => (
                <Link className="schedule-row" to={`/app/systems/${s.id}`} key={s.id}>
                  <div className="row-icon">
                    <CalendarDays size={20} />
                  </div>
                  <div className="row-main">
                    <strong>{s.name}</strong>
                    <small>{s.location}</small>
                  </div>
                  <div className="row-end">
                    <strong>{formatDate(s.next_maintenance_date)}</strong>
                    <Badge
                      value={
                        s.next_maintenance_date! < today()
                          ? 'maintenance_overdue'
                          : s.next_maintenance_date! <= addDays(today(), 7)
                            ? 'maintenance_due'
                            : 'scheduled'
                      }
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <Empty title="No upcoming service dates" />
          )}
          <div className="panel-note">
            Dates reflect recorded maintenance intervals, not water-safety assessments.
          </div>
        </section>
        <section className="panel status-panel">
          <div className="panel-heading">
            <div>
              <h2>System overview</h2>
              <p>Equipment & scheduling status</p>
            </div>
            <Cylinder size={22} />
          </div>
          {systems.length ? (
            systems.map((s) => (
              <Link key={s.id} className="system-status-row" to={`/app/systems/${s.id}`}>
                <div>
                  <strong>{s.system_identifier}</strong>
                  <small>
                    <MapPin size={12} />
                    {s.location}
                  </small>
                </div>
                <Badge value={scheduleStatus(s)} />
              </Link>
            ))
          ) : (
            <Empty title="No systems yet" />
          )}
          <Link className="panel-bottom-link" to="/app/systems">
            Manage systems
          </Link>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Recent maintenance</h2>
              <p>The latest completed service records.</p>
            </div>
            <Link to="/app/maintenance">View history</Link>
          </div>
          {recent.length ? (
            recent.map((r) => (
              <div className="activity-row" key={r.id}>
                <span className="activity-icon">
                  <CircleCheck size={19} />
                </span>
                <div>
                  <strong>{r.maintenance_type}</strong>
                  <small>{systems.find((s) => s.id === r.system_id)?.name}</small>
                </div>
                <time>{formatDate(r.maintenance_date)}</time>
              </div>
            ))
          ) : (
            <Empty title="No completed maintenance" />
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Latest quality records</h2>
              <p>Measurements with source context.</p>
            </div>
            <Link to="/app/quality">View all</Link>
          </div>
          {quality.length ? (
            quality.map((q) => (
              <div className="quality-summary" key={q.id}>
                <div>
                  <strong>{systems.find((s) => s.id === q.system_id)?.system_identifier}</strong>
                  <time>{formatDate(q.testing_date)}</time>
                </div>
                <div>
                  <span>
                    pH <b>{q.ph ?? '—'}</b> · Turbidity <b>{q.turbidity ?? '—'}</b> NTU
                  </span>
                  <Badge value={q.verification_status} />
                </div>
              </div>
            ))
          ) : (
            <Empty title="No quality records" />
          )}
        </section>
      </div>
      <div className="education-callout">
        <BookMark />
        <div>
          <h3>Good records support better decisions.</h3>
          <p>Understand maintenance, testing, and the limits of recorded information.</p>
        </div>
        <Link className="button" to="/app/education">
          Explore resources
        </Link>
      </div>
      <CommunityAnalytics />
      <SafetyNote />
    </>
  );
}
function BookMark() {
  return (
    <div className="large-icon">
      <FlaskConical size={28} />
    </div>
  );
}
