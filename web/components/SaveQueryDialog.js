'use client';
import { useMemo, useState } from 'react';
import { detectParams } from '../lib/params';

export default function SaveQueryDialog({ initialCypher, meta, onSave, onCancel, saving, error }) {
  const [cypher, setCypher] = useState(initialCypher || '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createdBy, setCreatedBy] = useState('');
  const [paramOverrides, setParamOverrides] = useState({}); // token -> { label, nodeLabel }

  const tokens = useMemo(() => detectParams(cypher), [cypher]);
  const labels = meta?.labels?.map((l) => l.label) || [];

  const setParamField = (token, field, value) =>
    setParamOverrides((prev) => ({ ...prev, [token]: { ...prev[token], [field]: value } }));

  const canSave = name.trim() && cypher.trim() && !saving;

  const submit = () => {
    if (!canSave) return;
    onSave({
      name: name.trim(),
      description: description.trim(),
      cypher: cypher.trim(),
      createdBy: createdBy.trim(),
      paramOverrides,
    });
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>💾 Save query</h3>

        <label className="modal-label" htmlFor="sq-name">Name</label>
        <input id="sq-name" autoFocus value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Fixatives for an ingredient" />

        <label className="modal-label" htmlFor="sq-desc">Description</label>
        <textarea id="sq-desc" value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder={tokens.length ? `e.g. Show fixatives for {${tokens[0]}}` : 'Plain-English description of what this query does…'}
          style={{ minHeight: 48 }} />
        {tokens.length > 0 && (
          <div className="hint">
            Reference a blank in your description as {tokens.map((t) => `{${t}}`).join(', ')} — for readers, not enforced.
          </div>
        )}

        <label className="modal-label" htmlFor="sq-cypher">Cypher — review or edit before saving</label>
        <textarea id="sq-cypher" value={cypher} onChange={(e) => setCypher(e.target.value)}
          style={{ minHeight: 100, fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }} />

        {tokens.length > 0 && (
          <>
            <label className="modal-label">Parameters detected — ${tokens.join(', $')}</label>
            <div className="param-editor">
              {tokens.map((token) => (
                <div key={token} className="param-editor-row">
                  <code>${token}</code>
                  <input
                    placeholder="Label shown when running…"
                    value={paramOverrides[token]?.label || ''}
                    onChange={(e) => setParamField(token, 'label', e.target.value)}
                  />
                  <select
                    value={paramOverrides[token]?.nodeLabel || ''}
                    onChange={(e) => setParamField(token, 'nodeLabel', e.target.value)}
                  >
                    <option value="">Any label</option>
                    {labels.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </>
        )}

        <label className="modal-label" htmlFor="sq-by">Created by (optional)</label>
        <input id="sq-by" value={createdBy} onChange={(e) => setCreatedBy(e.target.value)} placeholder="Your name…" />

        {error && <div className="hint modal-error">{error}</div>}

        <div className="modal-actions">
          <button onClick={onCancel}>Cancel</button>
          <button className="primary" disabled={!canSave} onClick={submit}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}
