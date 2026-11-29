import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { advisoryRequestDescription, type Advisory } from '../lib/advisories';
import { submitRequest } from '../lib/community-service';
import { useData } from '../lib/store';
import { Notice } from './ui';

export default function AdvisoryRequest({
  advisory,
  onBusy,
}: {
  advisory: Advisory;
  onBusy: (busy: boolean) => void;
}) {
  const { online, refresh, rememberRequest } = useData();
  const navigate = useNavigate();
  const key = `hydroloo-quick-request-${advisory.id}`;
  const [request] = useState(() => {
    let id = crypto.randomUUID();
    try {
      const saved = sessionStorage.getItem(key);
      if (saved && /^[0-9a-f-]{36}$/i.test(saved)) id = saved as typeof id;
    } catch {}
    return {
      id,
      advisory_id: advisory.id,
      category: 'updated_information' as const,
      description: advisoryRequestDescription(advisory),
    };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  return (
    <section className="advisory-request-action" aria-label="Community follow-up">
      <p>
        Submit a request for current, dated information about this advisory. It will appear in the
        Community Action Centre as Submitted. This demo does not contact municipal authorities.
      </p>
      {error && (
        <Notice error>{error} Your request is retained. Retry Submit community request.</Notice>
      )}
      <div className="toolbar">
        <button
          className="button primary"
          disabled={busy || !online}
          onClick={async () => {
            if (saving.current) return;
            saving.current = true;
            setBusy(true);
            onBusy(true);
            setError('');
            try {
              try {
                sessionStorage.setItem(key, request.id);
              } catch {}
              const receipt = await submitRequest(request);
              await refresh();
              rememberRequest(receipt);
              try {
                sessionStorage.removeItem(key);
              } catch {}
              navigate(`/app/community?id=${receipt.id}&submitted=1`);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              saving.current = false;
              setBusy(false);
              onBusy(false);
            }
          }}
        >
          {busy
            ? 'Submitting…'
            : !online
              ? 'Offline — reconnect to submit'
              : 'Submit community request'}
        </button>
        {!busy && (
          <Link className="button" to={`/app/community?advisory=${advisory.id}&new=1`}>
            Write a custom request
          </Link>
        )}
      </div>
    </section>
  );
}
