import { InstallInstructions } from '../components/InstallInstructions';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Wrench,
  FlaskConical,
  ClipboardList,
  ShieldCheck,
  Smartphone,
  Monitor,
  Copy,
  Check,
} from 'lucide-react';
import { PageHeader, Notice, SafetyNote } from '../components/ui';
import { useData } from '../lib/store';
export const learning = [
  {
    icon: Wrench,
    title: 'Maintenance starts with the equipment',
    text: 'Record each system’s manufacturer, model, installation date, and service interval. Follow the manufacturer’s instructions and the recommendations of qualified service professionals. Intervals vary by equipment, use, and local conditions.',
  },
  {
    icon: ClipboardList,
    title: 'Make every service visit traceable',
    text: 'Record what was done, when it happened, who performed it, and which parts were replaced. Keep observations and the next recommended service date together so the next operator has context. A complete service history supports planning and accountability.',
  },
  {
    icon: FlaskConical,
    title: 'Measurements need context',
    text: 'A result belongs with its sampling date, location, method, units, and source. pH, turbidity, dissolved solids, and chlorine each describe only part of the picture. These records cannot rule out all microbial, chemical, or other hazards.',
  },
  {
    icon: ShieldCheck,
    title: 'Filtration is not verification',
    text: 'Filtration equipment performs a treatment function. Water-quality verification requires appropriate sampling, testing, interpretation, and qualified oversight. A recently serviced filter or a single measurement is not proof that water is safe to drink.',
  },
  {
    icon: BookOpen,
    title: 'Know what a label means',
    text: 'Unverified means the information has not been confirmed. Documented means a source and method are recorded. Verified means the record identifies a qualified source and report reference; Hydroloo does not independently authenticate it. Fictional demo labels never represent real verification.',
  },
  {
    icon: ClipboardList,
    title: 'Use Hydroloo within its limits',
    text: 'Hydroloo is a record-management tool. It is not a purification device, laboratory, certification authority, or replacement for qualified professionals. It does not determine whether water is safe or provide operational treatment instructions.',
  },
];
export function Education() {
  return (
    <>
      <PageHeader
        eyebrow="KNOWLEDGE & CONTEXT"
        title="Better records. Informed decisions."
        description="A practical introduction to responsible infrastructure management."
      />
      <div className="learning-grid">
        {learning.map(({ icon: Icon, title, text }) => (
          <article className="panel learning-card" key={title}>
            <span className="feature-icon">
              <Icon size={24} />
            </span>
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <section className="panel resource-panel">
        <h2>Explore authoritative resources</h2>
        <a
          href="https://www.who.int/publications/i/item/9789240045064"
          target="_blank"
          rel="noreferrer"
        >
          WHO · Guidelines for drinking-water quality
        </a>
        <p>Guidance on risk management, water safety planning, and independent surveillance.</p>
        <a href="https://sdgs.un.org/goals/goal6" target="_blank" rel="noreferrer">
          United Nations · Sustainable Development Goal 6
        </a>
        <p>The global goal, targets, and indicators for water and sanitation.</p>
      </section>
      <SafetyNote />
    </>
  );
}
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function Settings() {
  const { lastSync, error, refresh } = useData();
  const [copied, setCopied] = useState(false),
    [copyError, setCopyError] = useState(''),
    [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  return (
    <>
      <PageHeader
        title="Workspace settings"
        description="Access, synchronization, and the mobile experience."
      />
      <section className="panel settings-panel">
        <h2>Public demonstration workspace</h2>
        <p>
          This workspace is open to everyone. All records, including newly created ones, are
          labelled fictional. Do not enter personal, confidential, or real operational information.
        </p>
        <dl className="detail-grid">
          <div>
            <dt>Access</dt>
            <dd>No account required</dd>
          </div>
          <div>
            <dt>Storage</dt>
            <dd>Shared Supabase database</dd>
          </div>
          <div>
            <dt>Last successful refresh</dt>
            <dd>{lastSync?.toLocaleString() || 'Not connected yet'}</dd>
          </div>
          <div>
            <dt>Connection</dt>
            <dd>{error ? 'Needs attention' : lastSync ? 'Connected' : 'Connecting'}</dd>
          </div>
        </dl>
        <p>
          Changes refresh after saves, on returning to the app, and every 30 seconds while visible.
          Realtime updates are used when available. Concurrent edits are checked before saving.
        </p>
        <button className="button" onClick={() => void refresh()}>
          Refresh records
        </button>
      </section>
      <section className="panel settings-panel">
        <h2>Open the same workspace on another device</h2>
        <p>
          Share this app URL, then open it on your phone or laptop. Records are stored in the
          backend and are shared across browsers.
        </p>
        <div className="share-row">
          <code>{window.location.origin}/app</code>
          <button
            className="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${window.location.origin}/app`);
                setCopied(true);
                setCopyError('');
              } catch {
                setCopyError('Copy the displayed URL using your browser.');
              }
            }}
          >
            {copied ? <Check size={17} /> : <Copy size={17} />} {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
        {copyError && <p>{copyError}</p>}
      </section>
      <section className="panel settings-panel">
        <h2>Hydroloo on your Home Screen</h2>
        <p>
          No app store or download account is needed. Installation availability depends on your
          browser. An internet connection is required to read and save shared records.
        </p>
        {install && (
          <button
            className="button primary"
            onClick={async () => {
              await install.prompt();
              await install.userChoice;
              setInstall(null);
            }}
          >
            Install Hydroloo
          </button>
        )}
        <InstallInstructions />
      </section>
      <Notice>
        <strong>Demo reset:</strong> a project administrator can restore the sample workspace using
        the reset instructions supplied with the project. Public visitors cannot trigger a
        workspace-wide reset.
      </Notice>
      <p className="muted">
        Maintenance due means a service date falls within the next 7 days. Overdue means the date
        has passed. Inactive systems are excluded from scheduling totals. Date rules use UTC
        calendar days. These statuses do not describe water safety.
      </p>
      <SafetyNote />
      <Link to="/">Return to the public website</Link>
    </>
  );
}
