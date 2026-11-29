import { Link } from 'react-router-dom';
import { useData } from '../lib/store';
import { analyzeAdvisories, participation } from '../lib/advisories';
import { label, today } from '../lib/domain';
export function Distribution({
  title,
  values,
  onSelect,
  selectedKey,
  formatLabel = label,
}: {
  title: string;
  values: Record<string, number>;
  onSelect?: (key: string) => void;
  selectedKey?: string;
  formatLabel?: (key: string) => string;
}) {
  const max = Math.max(1, ...Object.values(values));
  return (
    <section className="panel intelligence-panel" aria-label={title}>
      <h3>{title}</h3>
      {onSelect && (
        <p>
          All saved advisories. Choose a type to show its records and clear other table filters.
        </p>
      )}
      {Object.keys(values).length ? (
        Object.entries(values)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, n]) =>
            onSelect ? (
              <button
                type="button"
                className="distribution-row distribution-filter"
                key={key}
                aria-label={`${formatLabel(key)}: ${n} records; filter advisories`}
                aria-pressed={selectedKey === key}
                onClick={() => onSelect(key)}
              >
                <span>{formatLabel(key)}</span>
                <meter min={0} max={max} value={n} aria-hidden="true" />
                <strong>{n}</strong>
              </button>
            ) : (
              <div className="distribution-row" key={key}>
                <span>{label(key)}</span>
                <meter min={0} max={max} value={n} aria-label={`${label(key)}: ${n}`} />
                <strong>{n}</strong>
              </div>
            ),
          )
      ) : (
        <p>No records yet.</p>
      )}
    </section>
  );
}
export function Metrics({ items }: { items: [string, string | number][] }) {
  return (
    <div className="stats-grid community-stats">
      {items.map(([title, value]) => (
        <div className="stat-card" key={title}>
          <span className="stat-label">{title}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export default function CommunityAnalytics() {
  const { data } = useData();
  const a = analyzeAdvisories(data.water_advisories, today());
  const p = participation(data.community_requests, data.request_updates);
  const percent = (n: number | null) => (n === null ? 'No requests' : `${n.toFixed(1)}%`);
  return (
    <section className="community-overview">
      <div className="panel-heading">
        <div>
          <h2>Community water intelligence</h2>
          <p>All saved records · SDG Target 6.b participation workflows</p>
        </div>
        <Link to="/app/advisories">Water Advisories</Link>
      </div>
      <Metrics
        items={[
          ['Advisory records', a.total],
          ['Records needing follow-up', a.followUp],
          ['Outstanding requests', p.outstanding],
          ['Documented follow-up actions', p.followUpActions],
          ['Acknowledgement rate', percent(p.acknowledgementRate)],
          ['Response rate', percent(p.responseRate)],
          [
            'Mean first response',
            p.meanResponseHours === null ? 'Not available' : `${p.meanResponseHours.toFixed(2)} h`,
          ],
        ]}
      />
      <div className="intelligence-grid">
        <Distribution
          title="Recorded advisory statuses"
          values={{
            active: a.statuses.active || 0,
            clear: a.statuses.clear || 0,
            unknown: a.statuses.unknown || 0,
          }}
        />
        <Distribution
          title="Information gaps · records may overlap"
          values={{
            outdated: a.flags.outdated,
            missing_update_date: a.flags.missing_update,
            missing_source: a.flags.missing_source,
            unknown_status: a.flags.unknown_status,
          }}
        />
        <Distribution title="Community requests by status" values={p.statuses} />
        <Distribution title="Community requests by category" values={p.categories} />
      </div>
      <p className="analytics-caption">
        Rates use all submitted requests; response time runs from submission to first documented
        Responded update. Outstanding means not Resolved. Follow-up actions count saved operator
        updates. Freshness uses an application-defined 30-day review threshold, not a regulatory
        standard. These demo metrics do not measure UN Indicator 6.b.1 or drinking-water safety.
      </p>
      <Link className="button" to="/app/community">
        Open Community Action Centre
      </Link>
    </section>
  );
}
