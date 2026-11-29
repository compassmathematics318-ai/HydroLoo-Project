import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../lib/store';
import {
  advisoryFields,
  analyzeAdvisories,
  duplicateReview,
  flagsFor,
  flagMessages,
  advisoryTypeLabels,
  advisoryTypeKey,
  recommendationsFor,
  validateDataset,
  type AdvisoryInput,
  type Advisory,
  type Flag,
} from '../lib/advisories';
import { today, label, DEMO_ORG } from '../lib/domain';
import { deleteAdvisories, downloadCSV, importAdvisories } from '../lib/community-service';
import { Empty, Modal, Notice, PageHeader } from '../components/ui';
import { Distribution, Metrics } from '../components/CommunityAnalytics';
import AdvisoryTypeBadge from '../components/AdvisoryTypeBadge';
import AdvisoryRequest from '../components/AdvisoryRequest';
export default function Advisories() {
  const { data, refresh, online } = useData();
  const [params, setParams] = useSearchParams();
  const [preview, setPreview] = useState<AdvisoryInput[]>([]),
    [errors, setErrors] = useState<string[]>([]),
    [file, setFile] = useState(''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failure, setFailure] = useState(''),
    [accepted, setAccepted] = useState(false);
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState(''),
    [flag, setFlag] = useState(''),
    [municipality, setMunicipality] = useState(''),
    [threshold, setThreshold] = useState(30);
  const upload = useRef<HTMLInputElement>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const recordsHeading = useRef<HTMLHeadingElement>(null);
  function clearFilters() {
    setSearch('');
    setStatus('');
    setFlag('');
    setMunicipality('');
    setTypeFilter('');
  }
  function selectChartType(type: string) {
    clearFilters();
    setTypeFilter(type);
    requestAnimationFrame(() => {
      recordsHeading.current?.focus({ preventScroll: true });
      recordsHeading.current?.scrollIntoView({ block: 'start' });
    });
  }
  const [management, setManagement] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [pendingDeletion, setPendingDeletion] = useState<Advisory[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteSuccess, setDeleteSuccess] = useState('');
  const selectAll = useRef<HTMLInputElement>(null);
  const deletable = (r: Advisory) =>
    r.is_sample === true && r.organization_id === DEMO_ORG && !r.deleted_at;
  const checkedRecords = data.water_advisories.filter(
    (r) => checkedIds.includes(r.id) && deletable(r),
  );
  useEffect(() => {
    setCheckedIds((ids) =>
      ids.filter((id) => data.water_advisories.some((r) => r.id === id && deletable(r))),
    );
  }, [data.water_advisories]);
  const review = duplicateReview(preview, data.water_advisories);
  const a = analyzeAdvisories(data.water_advisories, today(), threshold);
  const selected = [...data.water_advisories, ...data.archived_water_advisories].find(
    (r) => r.id === params.get('id'),
  );
  function inspect(text: string, name: string) {
    setFile(name);
    setAccepted(false);
    setMessage('');
    setFailure('');
    const result = validateDataset(
      text,
      name.toLowerCase().endsWith('.csv') ? 'csv' : 'json',
      today(),
    );
    setPreview(result.records);
    setErrors(result.errors);
  }
  const rows = data.water_advisories.filter(
    (r) =>
      (!typeFilter || advisoryTypeKey(r.advisory_type) === typeFilter) &&
      (!status || (r.advisory_status || 'unknown') === status) &&
      (!flag || flagsFor(r, today(), threshold).includes(flag as Flag)) &&
      (!municipality || (r.municipality || 'Unknown') === municipality) &&
      [r.record_id, r.location_name, r.municipality, r.neighbourhood].some((x) =>
        x?.toLowerCase().includes(search.toLowerCase()),
      ),
  );
  const eligibleRows = rows.filter(deletable);
  const allChecked =
    eligibleRows.length > 0 && eligibleRows.every((r) => checkedIds.includes(r.id));
  useEffect(() => {
    if (selectAll.current)
      selectAll.current.indeterminate =
        !allChecked && eligibleRows.some((r) => checkedIds.includes(r.id));
  }, [allChecked, eligibleRows, checkedIds]);
  return (
    <>
      <PageHeader
        title="Water Advisories"
        eyebrow="COMMUNITY WATER INTELLIGENCE"
        description="Import recorded information, identify gaps, and start traceable community follow-up."
      />
      <Notice>
        Recorded information is not independently verified. Hydroloo does not certify water safety.
        Old information cannot establish current conditions. Fictional sample records are labelled
        individually.
      </Notice>
      <section className="panel intelligence-panel">
        <h2>Upload & validate</h2>
        <p>
          JSON or CSV · up to 2,000 records / 5 MB. Missing values remain unknown. Case and word
          separators are normalized; the Sample marker means fictional data.{' '}
          <a href="/sample_water_advisories.json" download>
            Download fictional JSON sample
          </a>{' '}
          ·{' '}
          <a href="/advisory-data-dictionary.txt" download>
            Data dictionary
          </a>
        </p>
        <div className="toolbar">
          <button
            className="button primary"
            disabled={busy}
            onClick={() => upload.current?.click()}
          >
            Upload JSON or CSV
          </button>
          <input
            ref={upload}
            type="file"
            accept=".json,.csv"
            aria-label="Advisory dataset"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (!/\.(json|csv)$/i.test(f.name)) throw new Error('Choose a .json or .csv file');
                if (f.size > 5 * 1024 * 1024) throw new Error('Maximum file size is 5 MB');
                inspect(await f.text(), f.name);
              } catch (err) {
                setPreview([]);
                setErrors([(err as Error).message]);
              }
              e.target.value = '';
            }}
          />
          <button
            className="button"
            disabled={busy}
            onClick={async () => {
              try {
                const r = await fetch('/sample_water_advisories.json');
                if (!r.ok) throw new Error('Sample could not be loaded');
                inspect(await r.text(), 'sample_water_advisories.json');
              } catch (e) {
                setFailure((e as Error).message);
              }
            }}
          >
            Load fictional sample
          </button>
        </div>
        {!!errors.length && (
          <Notice error>
            <strong>Import blocked: {errors.length} validation errors.</strong>
            <ul>
              {errors.slice(0, 50).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
            {errors.length > 50 && <p>Showing first 50 errors.</p>}
          </Notice>
        )}
        {!!preview.length && (
          <>
            <h3>Import preview · {file}</h3>
            <p>
              {preview.length} valid records · {review.fresh.length} new · {review.repeated} exact
              repeats will be skipped · {review.potential.length} potential duplicates retained as
              distinct records.
            </p>
            {review.potential.length > 0 && (
              <Notice>
                Review repeated identifiers or matching locations: {review.potential.join(', ')}.
                Original identifiers and existing rows will be preserved.
              </Notice>
            )}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Original ID</th>
                    <th>Location</th>
                    <th>Recorded status</th>
                    <th>Updated</th>
                    <th>Sample</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 50).map((r, i) => (
                    <tr key={i}>
                      <td>{r.record_id}</td>
                      <td>{r.location_name || 'Unknown'}</td>
                      <td>{r.advisory_status || 'Unknown'}</td>
                      <td>{r.date_last_updated || 'Unknown'}</td>
                      <td>
                        {r.is_sample === null
                          ? 'Unknown'
                          : r.is_sample
                            ? 'Fictional'
                            : 'Not marked sample'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.length > 50 && (
              <p>Preview shows first 50 records; all valid records are included in the summary.</p>
            )}
            <label className="check-label">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              I reviewed the preview and duplicate summary. Import into the shared public demo.
            </label>
            <button
              className="button primary"
              disabled={busy || !accepted || !!errors.length || !online || !review.fresh.length}
              onClick={async () => {
                setBusy(true);
                setFailure('');
                try {
                  const result = await importAdvisories(review.fresh, file);
                  setMessage(
                    `Import complete: ${result.imported} records saved; ${review.repeated + result.repeated} exact repeats skipped. ${review.potential.length} potential duplicates retained.`,
                  );
                  setPreview([]);
                  await refresh();
                } catch (e) {
                  setFailure(`${(e as Error).message}. Preview preserved. Retry Confirm import.`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? 'Importing…' : 'Confirm import'}
            </button>
          </>
        )}
        {failure && <Notice error>{failure}</Notice>}
        {message && <p role="status">{message}</p>}
      </section>
      <div className="panel-heading">
        <h2>Analysis results</h2>
        <label className="field">
          Review threshold (days)
          <input
            type="number"
            min={1}
            max={3650}
            value={threshold}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isInteger(n) && n >= 1 && n <= 3650) setThreshold(n);
            }}
          />
        </label>
      </div>
      <p className="analytics-caption">
        Application-defined review threshold; not an official regulatory standard. Analysis as of{' '}
        {today()} (UTC). Flags can overlap. Clear is a recorded status, not a safety finding. Type
        None records an explicit absence of an advisory type; missing types remain unknown.
      </p>
      <Metrics
        items={[
          ['Total records', a.total],
          ['Recorded active', a.statuses.active || 0],
          ['Recorded clear', a.statuses.clear || 0],
          ['Recorded unknown', a.statuses.unknown || 0],
          ['Outdated information', a.flags.outdated],
          ['Missing update dates', a.flags.missing_update],
          ['Missing sources', a.flags.missing_source],
          ['Requires follow-up', a.followUp],
          [
            'Data completeness',
            a.completePercent === null ? 'No data' : `${a.completePercent.toFixed(1)}%`,
          ],
        ]}
      />
      <div className="intelligence-grid">
        <Distribution
          title="Advisory types"
          values={a.types}
          selectedKey={typeFilter}
          onSelect={selectChartType}
          formatLabel={(key) => advisoryTypeLabels[key as keyof typeof advisoryTypeLabels]}
        />
        <Distribution title="By municipality" values={a.municipalities} />
        <Distribution title="By neighbourhood" values={a.neighbourhoods} />
        <Distribution title="Known values per field" values={a.completeness} />
      </div>
      <p className="analytics-caption">
        Completeness counts known values across all {advisoryFields.length} documented fields,
        including optional neighbourhood and notes. False sample flags count as known; missing and
        unknown values do not.
      </p>
      <div className="toolbar">
        <input
          aria-label="Search advisories"
          placeholder="Search ID, location or neighbourhood"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Advisory Type filter"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="">All advisory types</option>
          {Object.entries(advisoryTypeLabels).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
        <select
          aria-label="Advisory status filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {['active', 'clear', 'unknown'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Analytical flag filter"
          value={flag}
          onChange={(e) => setFlag(e.target.value)}
        >
          <option value="">All analytical flags</option>
          {Object.keys(flagMessages).map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select
          aria-label="Municipality filter"
          value={municipality}
          onChange={(e) => setMunicipality(e.target.value)}
        >
          <option value="">All municipalities</option>
          {Object.keys(a.municipalities).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button className="button" onClick={clearFilters}>
          Clear Filters
        </button>
        <button
          className="button"
          disabled={!rows.length}
          onClick={() =>
            downloadCSV(
              'advisory-analysis',
              rows.map((r) => ({
                ...r,
                analytical_flags: flagsFor(r, today(), threshold).join('; '),
                recommendations: recommendationsFor(r, today(), threshold).join('; '),
                review_threshold_days: threshold,
                analysis_date: today(),
              })),
            )
          }
        >
          Export advisory CSV
        </button>
      </div>
      <p>{rows.length} matching saved records</p>
      <section className="panel intelligence-panel" aria-label="Demo advisory management">
        <label className="check-label">
          <input
            type="checkbox"
            checked={management}
            disabled={deleting}
            onChange={(e) => {
              setManagement(e.target.checked);
              setCheckedIds([]);
              setDeleteError('');
            }}
          />
          Demo management mode
        </label>
        <p>
          Public demo management: only records explicitly marked fictional can be deleted. Select
          All selects the matching fictional records. Selections outside the current filter remain
          selected.
        </p>
        <div className="toolbar">
          <strong aria-live="polite">{checkedRecords.length} records selected</strong>
          <button
            className="button danger"
            disabled={!management || !checkedRecords.length || !online || busy || deleting}
            onClick={() => {
              setDeleteError('');
              setDeleteSuccess('');
              setPendingDeletion([...checkedRecords]);
            }}
          >
            Delete Selected Records
          </button>
          <button
            className="button"
            disabled={!checkedIds.length || deleting}
            onClick={() => setCheckedIds([])}
          >
            Clear selection
          </button>
        </div>
        {deleteSuccess && <p role="status">{deleteSuccess}</p>}
      </section>
      <h2 ref={recordsHeading} tabIndex={-1} className="advisory-records-heading">
        Advisory records
      </h2>
      {!rows.length ? (
        <Empty title="No matching advisories">
          Upload a dataset or load the fictional sample above.
        </Empty>
      ) : (
        <div className="table-scroll panel">
          <table aria-label="Saved water advisories">
            <thead>
              <tr>
                <th className="advisory-select-cell">
                  <input
                    ref={selectAll}
                    type="checkbox"
                    aria-label="Select All"
                    checked={allChecked}
                    disabled={!management || !eligibleRows.length || deleting}
                    onChange={(e) =>
                      setCheckedIds((ids) =>
                        e.target.checked
                          ? [...new Set([...ids, ...eligibleRows.map((r) => r.id)])]
                          : ids.filter((id) => !eligibleRows.some((r) => r.id === id)),
                      )
                    }
                  />
                </th>
                <th>Original ID / location</th>
                <th>Municipality</th>
                <th>Advisory Type</th>
                <th>Recorded status</th>
                <th>Review flags</th>
                <th>Data label</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="advisory-select-cell">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.record_id} at ${r.location_name || 'Unknown location'}`}
                      title={
                        !deletable(r)
                          ? 'Protected: not explicitly fictional demo data'
                          : 'Select advisory for deletion'
                      }
                      disabled={!management || !deletable(r) || deleting}
                      checked={checkedIds.includes(r.id)}
                      onChange={(e) =>
                        setCheckedIds((ids) =>
                          e.target.checked
                            ? [...new Set([...ids, r.id])]
                            : ids.filter((id) => id !== r.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <button className="text-button" onClick={() => setParams({ id: r.id })}>
                      {r.record_id}
                    </button>
                    <br />
                    {r.location_name || 'Unknown'}
                  </td>
                  <td>{r.municipality || 'Unknown'}</td>
                  <td>
                    <AdvisoryTypeBadge value={r.advisory_type} />
                  </td>
                  <td>{label(r.advisory_status || 'unknown')}</td>
                  <td>{flagsFor(r, today(), threshold).map(label).join(', ') || 'None'}</td>
                  <td>
                    {r.is_sample === true
                      ? 'Fictional sample'
                      : r.is_sample === false
                        ? 'Not marked sample · unverified'
                        : 'Sample designation unknown'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pendingDeletion && (
        <Modal
          title="Confirm advisory deletion"
          busy={deleting}
          onClose={() => setPendingDeletion(null)}
        >
          <div className="modal-body">
            <p>
              <strong>
                {pendingDeletion.length} records will be deleted from active advisories.
              </strong>
            </p>
            <p>
              This updates lists, analytics and recommendations for everyone. Community requests and
              response histories are preserved, with an archived copy of their original advisory.
              You can import deleted records again as new active entries.
            </p>
            <details>
              <summary>Review selected records</summary>
              <ul>
                {pendingDeletion.map((r) => (
                  <li key={r.id}>
                    {r.record_id} · {r.location_name || 'Unknown location'}
                  </li>
                ))}
              </ul>
            </details>
            {deleteError && (
              <Notice error>
                {deleteError} Your selection is retained. Refresh shared records if the selection
                changed, then cancel and select again.
              </Notice>
            )}
          </div>
          <div className="modal-actions">
            <button className="button" disabled={deleting} onClick={() => setPendingDeletion(null)}>
              Cancel
            </button>
            <button
              className="button danger"
              disabled={deleting || !online}
              onClick={async () => {
                setDeleting(true);
                setDeleteError('');
                try {
                  const count = await deleteAdvisories(
                    pendingDeletion.map((r) => r.id),
                    true,
                  );
                  setCheckedIds([]);
                  setPendingDeletion(null);
                  setDeleteSuccess(
                    `${count} records deleted from active advisories. Community histories preserved.`,
                  );
                  await refresh();
                } catch (e) {
                  setDeleteError(
                    `${(e as Error).message} Deletion was not confirmed; no success has been reported.`,
                  );
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {deleting ? 'Deleting…' : 'Confirm Deletion'}
            </button>
          </div>
        </Modal>
      )}
      {selected && (
        <Modal
          title={`Advisory ${selected.record_id}`}
          onClose={() => setParams({})}
          busy={requestBusy}
        >
          <div className="modal-body">
            <div className="advisory-type-summary" aria-label="Recorded advisory type">
              <strong>Advisory Type</strong>
              <AdvisoryTypeBadge value={selected.advisory_type} />
              <p>Recorded information; not a verification of current conditions or water safety.</p>
            </div>
            {selected.deleted_at && (
              <Notice>
                Deleted from active advisories on {new Date(selected.deleted_at).toLocaleString()}.
                This archived original is retained for community history and excluded from current
                analytics.
              </Notice>
            )}
            <Notice>
              {selected.is_sample ? 'Fictional sample. ' : ''}Recorded information only; current
              conditions and safety are not established.
            </Notice>
            <dl className="advisory-details">
              {advisoryFields
                .filter((k) => k !== 'advisory_type')
                .map((k) => (
                  <div key={k}>
                    <dt>{label(k)}</dt>
                    <dd>{selected[k] === null ? 'Unknown' : String(selected[k])}</dd>
                  </div>
                ))}
            </dl>
            <h3>
              {selected.deleted_at ? 'Archived record review flags' : 'Recommended follow-up'}
            </h3>
            <ul>
              {recommendationsFor(selected, today(), threshold).map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
            {!selected.deleted_at && (
              <AdvisoryRequest key={selected.id} advisory={selected} onBusy={setRequestBusy} />
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
