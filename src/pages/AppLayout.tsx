import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Cylinder,
  Wrench,
  FlaskConical,
  ChartNoAxesCombined,
  BookOpen,
  Settings,
  TriangleAlert,
  Menu,
  X,
  RefreshCw,
  Globe,
  WifiOff,
} from 'lucide-react';
import { useData } from '../lib/store';
import { Logo, Notice } from '../components/ui';
const nav = [
  ['/app', 'Overview', LayoutDashboard],
  ['/app/advisories', 'Water Advisories', Globe],
  ['/app/community', 'Community Action Centre', BookOpen],
  ['/app/systems', 'Systems', Cylinder],
  ['/app/maintenance', 'Maintenance', Wrench],
  ['/app/quality', 'Water quality', FlaskConical],
  ['/app/issues', 'Issues', TriangleAlert],
  ['/app/reports', 'Reports', ChartNoAxesCombined],
  ['/app/education', 'Education', BookOpen],
  ['/app/settings', 'Settings', Settings],
] as const;
export default function AppLayout() {
  const [menu, setMenu] = useState(false);
  const { loading, error, refresh, online, lastSync } = useData();
  const location = useLocation();
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menu ? 'is-open' : ''}`}>
        <div className="sidebar-brand">
          <Logo />
          <button
            className="icon-button mobile-only"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <div className="workspace-label">
          <span className="workspace-icon">H</span>
          <div>
            Demo workspace<small>Fictional sample data</small>
          </div>
        </div>
        <div className="nav-caption">MANAGEMENT</div>
        <nav aria-label="Application">
          {nav.map(([to, title, Icon]) => (
            <NavLink end={to === '/app'} key={to} to={to} onClick={() => setMenu(false)}>
              <Icon size={19} />
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sdg-mini">
            <span>6</span>
            <div>
              Clean water.
              <br />
              Better stewardship.
            </div>
          </div>
          <Link to="/">
            <Globe size={16} />
            Visit website
          </Link>
        </div>
      </aside>
      {menu && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="app-body">
        <header className="app-topbar">
          <div>
            <button
              className="icon-button mobile-only"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <span className="topbar-title">
              Workspace <span>/</span>{' '}
              {nav.find(([path]) => path === location.pathname)?.[1] || 'System details'}
            </span>
          </div>
          <div className="sync-state">
            {!online ? (
              <>
                <WifiOff size={15} />
                Offline
              </>
            ) : lastSync ? (
              <>Updated {lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</>
            ) : (
              'Connecting…'
            )}
            <button
              className="icon-button"
              aria-label="Refresh shared records"
              onClick={() => void refresh()}
            >
              <RefreshCw size={17} />
            </button>
            <span className="avatar" aria-label="Demo visitor">
              D
            </span>
          </div>
        </header>
        <div className="demo-banner">
          <span className="demo-pill">PUBLIC DEMO</span>
          <span>
            Public demonstration; imports are unverified. Your changes are shared with every visitor. Use fictional
            information only.
          </span>
        </div>
        <main id="main" className="app-main">
          {!online && (
            <Notice error>
              You’re offline. Displayed records may be out of date. Changes cannot be saved until
              you reconnect.
            </Notice>
          )}
          {error && (
            <Notice error>
              <strong>Could not refresh shared records.</strong> {error}{' '}
              {lastSync
                ? 'Previously loaded records remain visible.'
                : 'Check the backend setup in Settings.'}{' '}
              <button className="text-button" onClick={() => void refresh()}>
                Try again
              </button>
            </Notice>
          )}
          {loading ? (
            <div className="loading" role="status">
              <RefreshCw className="spin" />
              Loading shared records…
            </div>
          ) : (
            <Outlet />
          )}
        </main>
        <footer className="app-footer">
          Hydroloo <span>Recorded information. Responsible management.</span>
        </footer>
      </div>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {nav.slice(0, 4).map(([to, title, Icon]) => (
          <NavLink end={to === '/app'} to={to} key={to}>
            <Icon size={21} />
            <span>
              {title === 'Overview' ? 'Home' : title === 'Water quality' ? 'Quality' : title}
            </span>
          </NavLink>
        ))}
        <button onClick={() => setMenu(true)} aria-label="More navigation">
          <Menu size={21} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
