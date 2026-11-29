import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../lib/store';
import {
  categories,
  historyFor,
  requestStatuses,
  statusFor,
  type CommunityRequest,
  type RequestStatus,
} from '../lib/advisories';
import { label } from '../lib/domain';
import { downloadCSV, submitRequest, submitUpdate } from '../lib/community-service';
import { Empty, Modal, Notice, PageHeader } from '../components/ui';
import CommunityAnalytics from '../components/CommunityAnalytics';

function useDraft<T>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch {}
    return initial();
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue] as const;
}
export default function Community() {
  const { data } = useData();
  const [params, setParams] = useSearchParams();
  const [operator, setOperator] = useState(false),
    [search, setSearch] = useState(''),
    [status, setStatus] = useState(''),
    [category, setCategory] = useState('');
  const selected = data.community_requests.find((r) => r.id === params.get('id'));
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);
  useEffect(() => {
    if (!focusRequestId || selected) return;
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById(`request-${focusRequestId}`);
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: 'center' });
      setFocusRequestId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequestId, selected]);
  const advisoryFor = (id: string | null) =>
    [...data.water_advisories, ...data.archived_water_advisories].find((a) => a.id === id);
  const rows = data.community_requests
    .filter(
      (r) =>
        (!status || statusFor(r.id, data.request_updates) === status) &&
        (!category || r.category === category) &&
        `${r.id} ${r.description} ${advisoryFor(r.advisory_id)?.record_id || ''} ${advisoryFor(r.advisory_id)?.location_name || ''}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  return (
    <>
      <PageHeader
        title="Community Action Centre"
        eyebrow="PARTICIPATION · SDG TARGET 6.b"
        description="Raise a concern, request better information, and follow the documented response."
        action={
          <button className="button primary" onClick={() => setParams({ new: '1' })}>
            Submit community request
          </button>
        }
      />
      <Notice>
        Hackathon simulation: requests and operator responses stay in this shared public demo.
        Nothing is sent to municipal authorities. Use fictional information; do not include names,
        contact details or other personal information.
      </Notice>
      <CommunityAnalytics />
      <label className="check-label operator-toggle">
        <input type="checkbox" checked={operator} onChange={(e) => setOperator(e.target.checked)} />
        Simulated operator mode (demo only)
      </label>
      <div className="toolbar">
        <input
          aria-label="Search requests"
          placeholder="Search request ID or concern"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Request status filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All request statuses</option>
          {requestStatuses.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select
          aria-label="Request category filter"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <button
          className="button"
          disabled={!rows.length}
          onClick={() =>
            downloadCSV(
              'community-requests',
              rows.map((r) => ({ ...r, status: statusFor(r.id, data.request_updates) })),
            )
          }
        >
          Export requests CSV
        </button>
        <button
          className="button"
          disabled={!data.request_updates.length}
          onClick={() =>
            downloadCSV(
              'documented-follow-up',
              data.request_updates.filter((u) => rows.some((r) => r.id === u.request_id)),
            )
          }
        >
          Export follow-up CSV
        </button>
      </div>
      {!rows.length ? (
        <Empty title="No matching community requests">
          Submit a fictional concern to begin a traceable workflow.
        </Empty>
      ) : (
        <div className="request-list">
          {rows.map((r) => (
            <article
              className="panel intelligence-panel"
              key={r.id}
              id={`request-${r.id}`}
              tabIndex={-1}
            >
              <span className="demo-pill">SIMULATED REQUEST</span>
              <h3>{label(r.category)}</h3>
              {r.advisory_id && (
                <p>
                  <Link to={`/app/advisories?id=${r.advisory_id}`}>
                    Advisory: {advisoryFor(r.advisory_id)?.record_id || r.advisory_id} ·{' '}
                    {advisoryFor(r.advisory_id)?.location_name || 'Unknown location'}
                  </Link>
                </p>
              )}
              <p>{r.description}</p>
              <p>
                Current status: <strong>{label(statusFor(r.id, data.request_updates))}</strong> ·{' '}
                {new Date(r.created_at).toLocaleString()}
              </p>
              <p className="record-reference">Request ID: {r.id}</p>
              <button className="button" onClick={() => setParams({ id: r.id })}>
                Track request
              </button>
            </article>
          ))}
        </div>
      )}
      {params.get('new') && (
        <RequestForm
          key={params.get('advisory') || 'unassociated'}
          advisoryId={params.get('advisory') || ''}
          close={() => setParams({})}
          saved={(id) => {
            setSearch('');
            setStatus('');
            setCategory('');
            setParams({ id, submitted: '1' });
          }}
        />
      )}
      {selected && (
        <Modal title="Track community request" onClose={() => setParams({})}>
          <div className="modal-body">
            <span className="demo-pill">SIMULATED · NOT SENT TO AUTHORITIES</span>
            <p className="record-reference">Request ID: {selected.id}</p>
            {params.get('submitted') === '1' && (
              <p role="status">Request saved to the Community Action Centre.</p>
            )}
            <p className="request-current-status">
              Current status: <strong>{label(statusFor(selected.id, data.request_updates))}</strong>
            </p>
            <button
              className="button"
              onClick={() => {
                  setFocusRequestId(selected.id);
                  setSearch(''); setStatus(''); setCategory('');
                setParams({});
              }}
            >
              View in request list
            </button>
            <h3>{label(selected.category)}</h3>
            <p>{selected.description}</p>
            {selected.advisory_id && (
              <Link to={`/app/advisories?id=${selected.advisory_id}`}>
                View associated advisory
                {data.archived_water_advisories.some((r) => r.id === selected.advisory_id)
                  ? ' (deleted · archived original)'
                  : ''}
              </Link>
            )}
            <p className="lifecycle">
              Submitted → Acknowledged → Under Review → Responded → Resolved
            </p>
            <ol className="request-history">
              <li>
                <strong>Submitted</strong>
                <time>{new Date(selected.created_at).toLocaleString()}</time>
                <p>Community concern saved in the demonstration workspace.</p>
              </li>
              {historyFor(selected.id, data.request_updates).map((u) => (
                <li key={u.id}>
                  <strong>{label(u.status)} · Simulated operator</strong>
                  <time>{new Date(u.created_at).toLocaleString()}</time>
                  <p>{u.message}</p>
                  {u.system_id && (
                    <p>
                      <Link to={`/app/systems/${u.system_id}`}>
                        Explicitly associated system:{' '}
                        {data.filtration_systems.find((s) => s.id === u.system_id)?.name ||
                          u.system_id}
                      </Link>
                    </p>
                  )}
                  {u.maintenance_id && (
                    <p>
                      Maintenance record:{' '}
                      {
                        data.maintenance_records.find((m) => m.id === u.maintenance_id)
                          ?.maintenance_type
                      }{' '}
                      · {u.maintenance_id}
                    </p>
                  )}
                  {u.quality_id && (
                    <p>
                      Water-quality record:{' '}
                      {
                        data.water_quality_records.find((q) => q.id === u.quality_id)
                          ?.testing_location
                      }{' '}
                      · {u.quality_id}
                    </p>
                  )}
                </li>
              ))}
            </ol>
            {operator ? (
              <OperatorForm key={selected.id} request={selected} />
            ) : (
              <p>
                Close this view and enable Simulated operator mode to document a demonstration
                response.
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
function RequestForm({
  advisoryId,
  close,
  saved,
}: {
  advisoryId: string;
  close: () => void;
  saved: (id: string) => void;
}) {
  const { data, refresh, online, rememberRequest } = useData();
  const key = `hydroloo-request-draft-${advisoryId}`;
  const fresh = () => ({
    id: crypto.randomUUID(),
    advisory_id: advisoryId,
    category: 'water_concern' as CommunityRequest['category'],
    description: '',
  });
  const [draft, setDraft] = useDraft(key, fresh);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <Modal title="Submit community request" onClose={close} busy={busy}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            const receipt = await submitRequest({
              ...draft,
              advisory_id: draft.advisory_id || null,
              description: draft.description.trim(),
            });
            await refresh();
            rememberRequest(receipt);
            try {
              sessionStorage.removeItem(key);
            } catch {}
            const id = draft.id;
            setDraft(fresh());
            saved(id);
          } catch (err) {
            setError(`${(err as Error).message}. Draft retained; retry Submit request.`);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="modal-body form-grid">
          <label className="field">
            Request category
            <select
              value={draft.category}
              onChange={(e) =>
                setDraft({ ...draft, category: e.target.value as CommunityRequest['category'] })
              }
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Associated advisory
            <select
              value={draft.advisory_id}
              onChange={(e) => setDraft({ ...draft, advisory_id: e.target.value })}
            >
              <option value="">No advisory association</option>
              {data.water_advisories.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.record_id} · {a.location_name || 'Unknown'} ·{' '}
                  {a.date_last_updated || 'Undated'}
                </option>
              ))}
            </select>
          </label>
          <label className="field full">
            Concern or information request
            <textarea
              required
              maxLength={4000}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </label>
          {error && <Notice error>{error}</Notice>}
          <p>
            Simulation only. Your draft stays in this browser tab until successfully saved. No
            personal details are needed.
          </p>
        </div>
        <div className="modal-actions">
          <button type="button" className="button" disabled={busy} onClick={close}>
            Close draft
          </button>
          <button
            className="button primary"
            disabled={busy || !online || !draft.description.trim()}
          >
            {busy ? 'Saving…' : !online ? 'Offline — reconnect to submit' : 'Submit request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function OperatorForm({ request }: { request: CommunityRequest }) {
  const { data, refresh, online } = useData();
  const current = statusFor(request.id, data.request_updates);
  const next = requestStatuses[requestStatuses.indexOf(current) + 1];
  const fresh = () => ({
    id: crypto.randomUUID(),
    status: next || current,
    message: '',
    system_id: '',
    maintenance_id: '',
    quality_id: '',
  });
  const [draft, setDraft] = useDraft(`hydroloo-operator-draft-${request.id}`, fresh);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState('');
  return (
    <form
      className="operator-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        setSuccess('');
        try {
          await submitUpdate({
            ...draft,
            request_id: request.id,
            system_id: draft.system_id || null,
            maintenance_id: draft.maintenance_id || null,
            quality_id: draft.quality_id || null,
          });
          await refresh();
          setDraft({
            ...fresh(),
            id: crypto.randomUUID(),
            status: requestStatuses[Math.min(4, requestStatuses.indexOf(draft.status) + 1)],
          });
          setSuccess('Simulated response saved to the shared history.');
        } catch (err) {
          setError(`${(err as Error).message}. Response draft retained; refresh and retry.`);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Simulated operator response</h3>
      <Notice>
        This is a hackathon demonstration response, not an official authority response.
      </Notice>
      <div className="form-grid">
        <label className="field">
          Update status
          <select
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as RequestStatus })}
          >
            {requestStatuses
              .filter((s) => s !== 'submitted')
              .map((s) => (
                <option key={s} value={s} disabled={s !== current && s !== next}>
                  {label(s)}
                </option>
              ))}
          </select>
        </label>
        <label className="field full">
          Response or action notes
          <textarea
            required
            maxLength={4000}
            value={draft.message}
            onChange={(e) => setDraft({ ...draft, message: e.target.value })}
          />
        </label>
        <label className="field">
          Explicit system association
          <select
            value={draft.system_id}
            onChange={(e) =>
              setDraft({ ...draft, system_id: e.target.value, maintenance_id: '', quality_id: '' })
            }
          >
            <option value="">None</option>
            {data.filtration_systems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Explicit maintenance association
          <select
            value={draft.maintenance_id}
            onChange={(e) => setDraft({ ...draft, maintenance_id: e.target.value })}
          >
            <option value="">None</option>
            {data.maintenance_records
              .filter((m) => !draft.system_id || m.system_id === draft.system_id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.maintenance_type} · {m.maintenance_date} · {m.id.slice(0, 8)}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          Explicit quality record association
          <select
            value={draft.quality_id}
            onChange={(e) => setDraft({ ...draft, quality_id: e.target.value })}
          >
            <option value="">None</option>
            {data.water_quality_records
              .filter((q) => !draft.system_id || q.system_id === draft.system_id)
              .map((q) => (
                <option key={q.id} value={q.id}>
                  {q.testing_location} · {q.testing_date} · {q.id.slice(0, 8)}
                </option>
              ))}
          </select>
        </label>
      </div>
      <p>Associations are optional and explicitly selected. Location names never create links.</p>
      {error && (
        <Notice error>
          {error}
          <button type="button" className="text-button" onClick={() => void refresh()}>
            Refresh status
          </button>
        </Notice>
      )}
      {success && <p role="status">{success}</p>}
      <button className="button primary" disabled={busy || !online || !draft.message.trim()}>
        {busy ? 'Saving…' : 'Save simulated response'}
      </button>
    </form>
  );
}
