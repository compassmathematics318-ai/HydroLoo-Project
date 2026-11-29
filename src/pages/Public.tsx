import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Cylinder,
  Wrench,
  FlaskConical,
  ClipboardList,
  ChartNoAxesCombined,
  BookOpen,
  Menu,
  X,
  Droplets,
  Smartphone,
  Check,
  CircleCheck,
  CalendarDays,
} from 'lucide-react';
import { Logo, SafetyNote } from '../components/ui';
import { InstallInstructions } from '../components/InstallInstructions';
export function PublicLayout() {
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <div className="public-site">
      <header className="public-header">
        <Logo />
        <button
          className="icon-button mobile-only"
          aria-label="Toggle website navigation"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        <nav className={menu ? 'open' : ''} aria-label="Website">
          <NavLink to="/about">About</NavLink>
          <NavLink to="/features">Features</NavLink>
          <NavLink to="/impact">SDG 6</NavLink>
          <NavLink to="/access">Mobile app</NavLink>
          <NavLink to="/demo">Demo</NavLink>
          <Link className="button primary" to="/app">
            Launch Hydroloo
          </Link>
        </nav>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="public-footer">
        <div>
          <Logo />
          <p>Smarter Water. Stronger Communities.</p>
        </div>
        <div>
          <Link to="/about">About Hydroloo</Link>
          <Link to="/impact">Our SDG 6 connection</Link>
          <Link to="/access">Get the mobile experience</Link>
        </div>
        <div>
          <Link to="/demo">Try the public demo</Link>
          <Link to="/app/education">Educational resources</Link>
          <Link to="/app">Launch application</Link>
        </div>
        <SafetyNote />
        <small>
          Hydroloo · An independent project supporting responsible water infrastructure management.
          Not affiliated with the United Nations.
        </small>
      </footer>
    </div>
  );
}
const features = [
  { icon: Droplets, title: 'Understand water advisories', text: 'Upload JSON or CSV, review validation and duplicates, and explore recorded statuses, information gaps and geographic breakdowns.' },
  { icon: ClipboardList, title: 'Make community participation practical', text: 'Raise concerns, request updated information or source verification, and associate requests with advisory records.' },
  { icon: ChartNoAxesCombined, title: 'Follow every response', text: 'Track Submitted, Acknowledged, Under Review, Responded and Resolved requests, with dated histories and clearly simulated operator responses.' },
  {
    icon: Cylinder,
    title: 'Know your infrastructure',
    text: 'Keep system locations, equipment details, and service intervals in a single organized register.',
  },
  {
    icon: Wrench,
    title: 'Stay ahead of maintenance',
    text: 'Plan service, record completed work, and see the next maintenance date update automatically.',
  },
  {
    icon: FlaskConical,
    title: 'Keep measurements in context',
    text: 'Store water-quality measurements alongside their methods, sources, and verification references.',
  },
  {
    icon: ClipboardList,
    title: 'Follow issues to resolution',
    text: 'Log equipment concerns, set priorities, and keep a clear record of what was resolved.',
  },
  {
    icon: ChartNoAxesCombined,
    title: 'See the work behind the numbers',
    text: 'Review recorded activity and export your records without inventing outcomes or impact.',
  },
  {
    icon: BookOpen,
    title: 'Build understanding',
    text: 'Learn why maintenance, testing, and good recordkeeping play different, complementary roles.',
  },
];
function Launch() {
  return (
    <Link className="button primary" to="/app">
      Launch Hydroloo
    </Link>
  );
}
export function Home() {
  return (
    <>
      <section className="hero public-container">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" />
            COMMUNITY WATER INTELLIGENCE
          </div>
          <h1>
            Smarter Water.
            <br />
            <span>Stronger Communities.</span>
          </h1>
          <p>
            Turn water advisory information and community concerns into actionable, traceable workflows. Identify information gaps, request clarification, and track documented responses.
          </p>
          <div className="hero-actions">
            <Launch />
            <Link className="button" to="/app/advisories">Explore Water Advisories</Link>
            <Link className="button" to="/app/community">Community Action Centre</Link>
            <Link className="button" to="/about">
              Explore the platform
            </Link>
          </div>
          <div className="hero-facts">
            <span>
              <Check size={16} />
              Works on your phone
            </span>
            <span>
              <Check size={16} />
              No account needed for demo
            </span>
          </div>
        </div>
        <PlatformVisual />
      </section>
      <div className="mission-strip">
        <span>
          <Droplets size={23} />
          Built for the people who care for water infrastructure.
        </span>
        <Link to="/impact">Aligned with SDG 6</Link>
      </div>
      <section className="public-section public-container">
        <div className="section-intro">
          <div>
            <div className="eyebrow">LESS FRAGMENTATION. MORE CLARITY.</div>
            <h2>
              A connected view of
              <br />
              the work that matters.
            </h2>
          </div>
          <p>
            Service notes shouldn’t get lost between spreadsheets, paper logs, and people. Hydroloo
            puts the information your team needs in one accessible place.
          </p>
        </div>
        <div className="feature-grid">
          {features.slice(0, 3).map(({ icon: Icon, title, text }) => (
            <article key={title}>
              <span className="feature-icon">
                <Icon size={25} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <Link className="text-link" to="/features">
          Explore all features
        </Link>
      </section>
      <section className="public-section pale-section">
        <div className="public-container field-section">
          <div className="field-graphic">
            <div className="field-ring">
              <Droplets size={64} />
            </div>
            <div className="field-note">
              <Smartphone size={21} />
              <span>
                At the facility.
                <br />
                <strong>Or at your desk.</strong>
              </span>
            </div>
          </div>
          <div>
            <div className="eyebrow">ONE WORKSPACE. EVERY SCREEN.</div>
            <h2>
              From the service visit
              <br />
              to the bigger picture.
            </h2>
            <p>
              Record maintenance on a phone. Review the same history on a laptop. Hydroloo’s mobile
              and desktop experiences share one persistent database, so your information stays
              together.
            </p>
            <Link className="button" to="/access">
              Meet the mobile app
            </Link>
          </div>
        </div>
      </section>
      <section className="public-section public-container impact-teaser">
        <div className="sdg-tile">
          <strong>6</strong>
          <span>
            CLEAN WATER
            <br />
            AND SANITATION
          </span>
          <Droplets size={55} />
        </div>
        <div>
          <div className="eyebrow">PURPOSE BEYOND THE PLATFORM</div>
          <h2>
            Better information.
            <br />
            More responsible stewardship.
          </h2>
          <p>
            Hydroloo supports Target 6.b through community concerns, requests for information, and traceable responses. Participation metrics describe application activity; they do not measure official UN Indicator 6.b.1 or water safety.
          </p>
          <Link className="text-link" to="/impact">
            Understand our SDG 6 connection
          </Link>
        </div>
      </section>
      <section className="public-container">
        <div className="cta-panel">
          <div>
            <div className="eyebrow">TAKE A LOOK INSIDE</div>
            <h2>Meet your next workspace.</h2>
            <p>
              Explore fictional systems, log a service visit, and see your changes on another
              device.
            </p>
          </div>
          <Link className="button white" to="/demo">
            Try the working demo
          </Link>
        </div>
      </section>
    </>
  );
}
function PlatformVisual() {
  return (
    <div className="platform-visual" aria-label="Illustration of connected filtration management">
      <div className="visual-top">
        <span className="visual-brand">
          <Droplets size={19} />
          hydroloo
        </span>
        <span>CONNECTED WORKSPACE</span>
      </div>
      <div className="visual-canvas">
        <svg
          viewBox="0 0 480 260"
          role="img"
          aria-label="Filtration equipment linked to a service record"
        >
          <defs>
            <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M24 0H0V24" fill="none" stroke="#dceaf4" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="480" height="260" fill="url(#grid)" />
          <path
            d="M28 120h75m195 0h150M135 76V50h130v26M135 203v27h130v-27"
            fill="none"
            stroke="#8bb5d1"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <rect
            x="104"
            y="76"
            width="65"
            height="128"
            rx="25"
            fill="#fff"
            stroke="#1677c8"
            strokeWidth="3"
          />
          <rect
            x="232"
            y="76"
            width="65"
            height="128"
            rx="25"
            fill="#fff"
            stroke="#1677c8"
            strokeWidth="3"
          />
          <rect x="114" y="112" width="45" height="55" rx="8" fill="#eaf6ff" />
          <rect x="242" y="112" width="45" height="55" rx="8" fill="#eaf6ff" />
          <path d="M169 140h63" stroke="#8bb5d1" strokeWidth="10" />
          <circle cx="201" cy="140" r="19" fill="#102a43" />
          <path d="M192 140l6 6 12-13" stroke="#38bdf8" strokeWidth="3" fill="none" />
          <path d="M41 120h33m265 0h33" stroke="#1677c8" strokeWidth="4" strokeLinecap="round" />
          <circle cx="399" cy="120" r="21" fill="white" stroke="#1677c8" strokeWidth="3" />
          <path d="M399 120l10-9" stroke="#1677c8" strokeWidth="3" />
        </svg>
        <div className="visual-record">
          <div className="visual-record-icon">
            <Wrench size={21} />
          </div>
          <div>
            <strong>Maintenance, documented.</strong>
            <small>System · Service history · Next visit</small>
          </div>
          <CircleCheck size={22} />
        </div>
      </div>
      <div className="visual-footer">
        <span>Systems</span>
        <span>Maintenance</span>
        <span>Quality records</span>
      </div>
      <small className="illustration-label">
        Platform illustration · Explore real functionality in the demo
      </small>
    </div>
  );
}
function PublicTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <section className="public-page-title public-container">
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <p>{text}</p>
    </section>
  );
}
export function About() {
  return (
    <>
      <PublicTitle
        eyebrow="ABOUT HYDROLOO"
        title="Care for infrastructure starts with clarity."
        text="Hydroloo connects local communities with water information: analyze advisory datasets, raise concerns, and track documented follow-up, supported by filtration and maintenance records."
      />
      <section className="public-container prose-grid">
        <article>
          <h2>The problem we address</h2>
          <p>
            Equipment needs ongoing attention. When service records and test results are spread
            across notebooks and spreadsheets, operators can lose the context they need to plan the
            next visit or follow up on a concern.
          </p>
          <h2>A practical management tool</h2>
          <p>
            Hydroloo brings system details, maintenance dates, source-attributed measurements, and
            issue histories into a shared workspace. Facility operators, schools, community
            organizations, and service teams can use this structure to keep information organized.
          </p>
          <h2>Why organized records matter</h2>
          <p>
            A service history makes it easier to understand what was recorded, identify overdue
            work, and hand information to the next person. Hydroloo demonstrates this workflow with
            a public, editable fictional workspace.
          </p>
        </article>
        <aside className="panel limitations">
          <ShieldIcon />
          <h2>Clear about our role</h2>
          <p>
            Hydroloo is not a water purification device, laboratory testing service, or official
            certification authority.
          </p>
          <p>
            It does not independently verify water safety or replace qualified water treatment
            professionals. Completing maintenance does not mean water is safe to drink.
          </p>
          <Link className="button" to="/app/education">
            Read the educational guide
          </Link>
        </aside>
      </section>
    </>
  );
}
function ShieldIcon() {
  return <FlaskConical size={32} />;
}
export function Features() {
  return (
    <>
      <PublicTitle
        eyebrow="THE PLATFORM"
        title="One place for every part of the record."
        text="From water advisory analysis to community participation, response tracking and supporting infrastructure records."
      />
      <section className="public-container feature-grid all-features">
        {features.map(({ icon: Icon, title, text }) => (
          <article key={title}>
            <span className="feature-icon">
              <Icon size={27} />
            </span>
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <section className="public-container">
        <div className="cta-panel">
          <div>
            <h2>Built to stay connected.</h2>
            <p>
              Desktop and mobile use the same records, with automatic refresh and a shared database.
            </p>
          </div>
          <Launch />
            <Link className="button" to="/app/advisories">Explore Water Advisories</Link>
            <Link className="button" to="/app/community">Community Action Centre</Link>
        </div>
      </section>
    </>
  );
}
export function Impact() {
  return (
    <>
      <PublicTitle
        eyebrow="SDG 6 · CLEAN WATER AND SANITATION"
        title="A small, practical contribution to a shared goal."
        text="Hydroloo connects responsible information management to the broader ambition of sustainable water and sanitation services."
      />
      <section className="public-container prose-grid">
        <article>
          <h2>What SDG 6 calls for</h2>
          <p>
            The United Nations’ Sustainable Development Goal 6 addresses water and sanitation for
            all. Target 6.b supports and strengthens local community participation in improving water and sanitation management. Indicator 6.b.1 concerns the share of local administrative units whose policies and procedures for community participation are established and operational.
          </p>
          <a href="https://sdgs.un.org/goals/goal6" target="_blank" rel="noreferrer">
            Read the UN’s official targets and indicators
          </a>
          <h2>Where Hydroloo can help</h2>
          <p>
            Hydroloo turns advisory gaps into community requests, records acknowledgements and responses, and makes follow-up traceable. Filtration systems, maintenance and water-quality records remain supporting capabilities. Requests are not transmitted to real authorities; operator mode is a labelled hackathon simulation.
          </p>
          <h2>Potential contribution, not measured impact</h2>
          <p>
            Hydroloo has not measured changes in water access, water quality, or public health. Its
            record totals are not SDG indicators. The fictional demo is not evidence of real-world
            impact, and Hydroloo is not affiliated with or certified by the United Nations.
          </p>
        </article>
        <aside className="impact-aside">
          <div className="sdg-tile">
            <strong>6</strong>
            <span>
              CLEAN WATER
              <br />
              AND SANITATION
            </span>
            <Droplets size={65} />
          </div>
          <p>
            Maintain infrastructure.
            <br />
            Preserve context.
            <br />
            Support informed follow-up.
          </p>
        </aside>
      </section>
    </>
  );
}
export function Access() {
  return (
    <>
      <PublicTitle
        eyebrow="YOUR WORKSPACE, WHEREVER YOU ARE"
        title="A mobile app. Without the app store."
        text="Open Hydroloo in your browser on a phone, tablet, or laptop. Add it to your Home Screen where supported for an app-like experience."
      />
      <section className="public-container">
        <Launch />
            <Link className="button" to="/app/advisories">Explore Water Advisories</Link>
            <Link className="button" to="/app/community">Community Action Centre</Link>
        <InstallInstructions />
        <div className="panel access-note">
          <h2>One URL. The same information.</h2>
          <p>
            Save a fictional record on your phone and retrieve it on your laptop. Both devices use
            the same backend. An internet connection is required for shared data; offline changes
            are never reported as saved.
          </p>
          <p>
            Installation options vary by browser and operating system. Hydroloo remains usable in
            your browser even when installation is unavailable.
          </p>
        </div>
      </section>
    </>
  );
}
export function Demo() {
  return (
    <>
      <PublicTitle
        eyebrow="EXPLORE THE WORKING PRODUCT"
        title="Try Hydroloo for yourself."
        text="No registration, payment, or personal API key. The shared public workspace starts with clearly labelled fictional systems and records."
      />
      <section className="public-container prose-grid">
        <article>
          <h2>Make it a hands-on visit</h2>
          <ol className="demo-steps">
            <li>Open Water Advisories, choose Load fictional sample, review the preview, then Confirm import.</li>
            <li>Inspect an advisory and select Submit community request.</li>
            <li>In Community Action Centre, enable Simulated operator mode and record the response lifecycle.</li>
            <li>Track the saved request on another device. Explore dashboard metrics and export CSV results.</li>
          </ol>
          <Launch />
            <Link className="button" to="/app/advisories">Explore Water Advisories</Link>
            <Link className="button" to="/app/community">Community Action Centre</Link>
        </article>
        <aside className="panel limitations">
          <CalendarDays size={30} />
          <h2>A real shared workspace, with fictional data</h2>
          <p>
            Visitors can create, edit, and delete demo records. Everyone sees the same changes, so
            records may change during your visit.
          </p>
          <p>
            Use sample information only. Do not enter personal or confidential information. Demo
            measurements and verification labels never represent real testing or water-safety
            certification.
          </p>
        </aside>
      </section>
    </>
  );
}
