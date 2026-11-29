import { StrictMode, Component, lazy, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
const Application = lazy(() => import('./pages/Application'));

const Advisories = lazy(() => import('./pages/Advisories'));
const Community = lazy(() => import('./pages/Community'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Systems = lazy(() => import('./pages/Systems'));
const SystemDetails = lazy(() =>
  import('./pages/Systems').then((m) => ({ default: m.SystemDetails })),
);
const Records = lazy(() => import('./pages/Records'));
const Reports = lazy(() => import('./pages/Reports'));
const Education = lazy(() => import('./pages/Resources').then((m) => ({ default: m.Education })));
const Settings = lazy(() => import('./pages/Resources').then((m) => ({ default: m.Settings })));
import { PublicLayout, Home, About, Features, Impact, Access, Demo } from './pages/Public';
import './styles.css';
class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="fatal-error">
        <h1>Something interrupted the app</h1>
        <p>Your saved backend records remain stored. Reload to try again.</p>
        <button onClick={() => window.location.reload()}>Reload Hydroloo</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Suspense
          fallback={
            <div className="loading" role="status">
              Opening Hydroloo…
            </div>
          }
        >
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="features" element={<Features />} />
              <Route path="impact" element={<Impact />} />
              <Route path="access" element={<Access />} />
              <Route path="demo" element={<Demo />} />
            </Route>
            <Route path="app" element={<Application />}>
              <Route index element={<Dashboard />} />
              <Route path="advisories" element={<Advisories />} />
              <Route path="community" element={<Community />} />
              <Route path="systems" element={<Systems />} />
              <Route path="systems/:id" element={<SystemDetails />} />
              <Route
                path="maintenance"
                element={<Records key="maintenance" table="maintenance_records" />}
              />
              <Route
                path="quality"
                element={<Records key="quality" table="water_quality_records" />}
              />
              <Route path="issues" element={<Records key="issues" table="issue_reports" />} />
              <Route path="reports" element={<Reports />} />
              <Route path="education" element={<Education />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route
              path="*"
              element={
                <main className="fatal-error">
                  <h1>Page not found</h1>
                  <Link to="/">Back to Hydroloo</Link>
                </main>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
if ('serviceWorker' in navigator && import.meta.env.PROD)
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      /* Browser use still works when installation is unavailable. */
    });
  });
