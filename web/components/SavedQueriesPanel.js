'use client';
import { useState } from 'react';
import ParamAutocomplete from './ParamAutocomplete';

function SavedQueryRow({ query, onRun, onDelete }) {
  const hasParams = query.params && query.params.length > 0;
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({});

  const setValue = (token, value) => setValues((prev) => ({ ...prev, [token]: value }));
  const run = () => onRun(query, values);

  return (
    <div className="saved-row">
      <div className="saved-row-main">
        <div className="saved-row-info">
          <div className="saved-row-name">{query.name}</div>
          {query.description && <div className="hint">{query.description}</div>}
          {query.createdBy && <div className="hint">by {query.createdBy}</div>}
        </div>
        <div className="saved-row-actions">
          {hasParams ? (
            <button onClick={() => setOpen((v) => !v)}>{open ? 'Cancel' : 'Run…'}</button>
          ) : (
            <button className="primary" onClick={run}>Run</button>
          )}
          <button title="Delete" onClick={() => onDelete(query.id)}>🗑</button>
        </div>
      </div>

      {hasParams && open && (
        <div className="saved-param-form">
          {query.params.map((p) => (
            <ParamAutocomplete
              key={p.token}
              placeholder={p.label}
              value={values[p.token] || ''}
              onChange={(v) => setValue(p.token, v)}
              nodeLabel={p.nodeLabel}
            />
          ))}
          <button className="primary" onClick={run}>Run</button>
        </div>
      )}
    </div>
  );
}

export default function SavedQueriesPanel({ queries, loading, sample, onRun, onDelete, onClose }) {
  return (
    <div className="workspace">
      <div className="workspace-head">
        <strong>💾 Saved queries</strong>
        <span className="hint">{queries.length} saved</span>
        <div className="spacer" />
        <button onClick={onClose}>✕</button>
      </div>

      <div className="workspace-body">
        {sample && (
          <div className="hint">Connect a real database to save queries — running against the built-in demo graph right now.</div>
        )}
        {!sample && loading && <div className="hint">Loading…</div>}
        {!sample && !loading && queries.length === 0 && (
          <div className="hint">No saved queries yet. Save one from the Cypher box.</div>
        )}

        <div className="saved-list">
          {queries.map((q) => (
            <SavedQueryRow key={q.id} query={q} onRun={onRun} onDelete={onDelete} />
          ))}
        </div>
      </div>
    </div>
  );
}
