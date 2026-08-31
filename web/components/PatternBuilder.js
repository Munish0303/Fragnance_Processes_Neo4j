'use client';
import { useMemo, useState } from 'react';
import { colorFor } from '../lib/palette';

// Compile a token strip into a read-only Cypher MATCH.
// tokens: [{kind:'node', label, nameFilter}, {kind:'rel', type, dir}, ...]
export function compile(tokens, limit = 200) {
  const nodes = tokens.filter((t) => t.kind === 'node');
  if (!nodes.length) return null;
  // must start and end on a node
  const trimmed = [...tokens];
  while (trimmed.length && trimmed[trimmed.length - 1].kind === 'rel') trimmed.pop();
  if (!trimmed.length) return null;

  const where = [];
  let pattern = '';
  trimmed.forEach((t, i) => {
    if (t.kind === 'node') {
      const v = `n${i}`;
      pattern += `(${v}${t.label && t.label !== 'Any' ? ':' + t.label : ''})`;
      if (t.nameFilter && t.nameFilter.trim()) {
        where.push(`toLower(coalesce(${v}.name,'')) CONTAINS toLower(${JSON.stringify(t.nameFilter.trim())})`);
      }
    } else {
      const rel = `[:${t.type}]`;
      if (t.dir === 'in') pattern += `<-${rel}-`;
      else if (t.dir === 'any') pattern += `-${rel}-`;
      else pattern += `-${rel}->`;
    }
  });

  const single = trimmed.length === 1;
  let cy = single ? `MATCH ${pattern}` : `MATCH p = ${pattern}`;
  if (where.length) cy += ` WHERE ${where.join(' AND ')}`;
  cy += single ? ' RETURN n0' : ' RETURN p';
  cy += ` LIMIT ${limit}`;
  return cy;
}

const Chip = ({ children, color, onClick, onDragStart, title }) => (
  <button
    className="chip"
    draggable
    onDragStart={onDragStart}
    onClick={onClick}
    title={title}
    style={{ borderColor: color, boxShadow: `inset 0 0 0 9999px ${color}22` }}
  >
    <span className="dot" style={{ background: color }} />
    {children}
  </button>
);

export default function PatternBuilder({ meta, savingDisabledReason, onRun, onSaveAs, onClose }) {
  const [tokens, setTokens] = useState([]);
  const labels = meta.labels?.map((l) => l.label) || [];
  const rels = meta.relationships?.map((r) => r.type) || [];
  const lastKind = tokens.length ? tokens[tokens.length - 1].kind : null;

  const addNode = (label) => {
    setTokens((prev) => {
      // replace the label of a trailing node, otherwise append a node
      if (prev.length && prev[prev.length - 1].kind === 'node') {
        const copy = [...prev];
        copy[copy.length - 1] = { ...copy[copy.length - 1], label };
        return copy;
      }
      return [...prev, { kind: 'node', label, nameFilter: '' }];
    });
  };
  const addRel = (type) => {
    setTokens((prev) => {
      if (!prev.length || prev[prev.length - 1].kind !== 'node') return prev; // need a node first
      return [...prev, { kind: 'rel', type, dir: 'out' }];
    });
  };

  const cycleDir = (i) =>
    setTokens((prev) => prev.map((t, k) => (k === i ? { ...t, dir: t.dir === 'out' ? 'in' : t.dir === 'in' ? 'any' : 'out' } : t)));
  const setNameFilter = (i, val) =>
    setTokens((prev) => prev.map((t, k) => (k === i ? { ...t, nameFilter: val } : t)));
  const removeFrom = (i) => setTokens((prev) => prev.slice(0, i)); // drop token i and everything after

  const onDrop = (e) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('text/plain');
    if (!raw) return;
    const [kind, value] = raw.split(':');
    if (kind === 'label') addNode(value);
    else if (kind === 'rel') addRel(value);
  };

  const cypher = useMemo(() => compile(tokens), [tokens]);
  const dirArrow = (d) => (d === 'out' ? '→' : d === 'in' ? '←' : '—');

  return (
    <div className="workspace">
      <div className="workspace-head">
        <strong>🧩 Pattern builder</strong>
        <span className="hint">Drag or click chips to compose a pattern — no Cypher needed.</span>
        <div className="spacer" />
        <button onClick={onClose}>✕</button>
      </div>

      <div className="workspace-body">
        {/* Palettes */}
        <div className="palettes">
          <div className="palette">
            <div className="palette-title">Labels</div>
            <div className="chips">
              {labels.map((l) => (
                <Chip key={l} color={colorFor(l)} title={`Add ${l} node`}
                  onClick={() => addNode(l)}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', `label:${l}`)}>
                  {l}
                </Chip>
              ))}
              <Chip color="#9aa4b2" title="Add an unlabelled node"
                onClick={() => addNode('Any')}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', 'label:Any')}>
                Any
              </Chip>
            </div>
          </div>
          <div className="palette">
            <div className="palette-title">Relationships {lastKind !== 'node' && <em>(add a label first)</em>}</div>
            <div className="chips">
              {rels.map((r) => (
                <Chip key={r} color="#6b7685" title={`Connect with ${r}`}
                  onClick={() => addRel(r)}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', `rel:${r}`)}>
                  {r}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        {/* Pattern strip (drop target) */}
        <div className="strip" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
          {tokens.length === 0 && <span className="strip-empty">Drop a label here to start…</span>}
          {tokens.map((t, i) =>
            t.kind === 'node' ? (
              <div key={i} className="tok node" style={{ borderColor: colorFor(t.label) }}>
                <span className="dot" style={{ background: colorFor(t.label) }} />
                <span>{t.label}</span>
                <input
                  className="tok-filter"
                  placeholder="name…"
                  value={t.nameFilter || ''}
                  onChange={(e) => setNameFilter(i, e.target.value)}
                />
                <button className="tok-x" onClick={() => removeFrom(i)} title="Remove from here">✕</button>
              </div>
            ) : (
              <button key={i} className="tok rel" onClick={() => cycleDir(i)} title="Click to change direction">
                {dirArrow(t.dir)} {t.type} {dirArrow(t.dir)}
              </button>
            )
          )}
        </div>

        {/* Compiled query preview */}
        <code className="cy-preview">{cypher || '— build a pattern to see the query —'}</code>
      </div>

      <div className="workspace-foot">
        {/* A disabled button suppresses pointer events, and with them its own
            tooltip, so the reason is written out rather than left to `title`.
            flexBasis gives it the whole first line of the wrapping foot. */}
        {savingDisabledReason && (
          <div className="hint" style={{ flexBasis: '100%' }}>{savingDisabledReason}</div>
        )}
        <button onClick={() => setTokens([])}>Clear</button>
        <div className="spacer" />
        <button className="primary" disabled={!cypher} onClick={() => cypher && onRun(cypher)}>Run pattern</button>
        <button onClick={() => cypher && onSaveAs(cypher)} disabled={!cypher || Boolean(savingDisabledReason)}
          title={savingDisabledReason || undefined}>
          💾 Save as…
        </button>
      </div>
    </div>
  );
}
