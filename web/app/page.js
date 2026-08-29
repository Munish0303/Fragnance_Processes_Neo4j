'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GraphView from '../components/GraphView';
import { colorFor } from '../lib/palette';

// Saved "perspectives" — curated read-only queries that return subgraphs.
const PRESETS = [
  { name: 'Whole graph', q: 'MATCH (n)-[r]->(m) RETURN n, r, m' },
  { name: 'Fixatives → volatile notes', q: "MATCH p=(:Ingredient)-[:INTERACTS_WITH {interactionType:'fixative'}]->(:Ingredient) RETURN p" },
  { name: 'Ingredient interactions', q: 'MATCH p=(:Ingredient)-[:INTERACTS_WITH]->(:Ingredient) RETURN p' },
  { name: 'Compounding recipe', q: "MATCH p=(:Process {id:'proc_compounding'})-[:USES]->(:Ingredient) RETURN p" },
  { name: 'SFE operating window', q: "MATCH p=(:Process {id:'proc_sfe'})-[:HAS_PARAMETER]->(:Parameter) RETURN p" },
  { name: 'Parameter effects (AFFECTS)', q: 'MATCH p=(:Parameter)-[:AFFECTS]->() RETURN p' },
  { name: 'Production chains (PRECEDES)', q: 'MATCH p=(:Process)-[:PRECEDES*1..3]->(:Process) RETURN p' },
  { name: 'Ingredients by odour family', q: 'MATCH p=(:Ingredient)-[:BELONGS_TO]->(:OdorFamily) RETURN p' },
];

// Drop links whose endpoints aren't present, so the force graph never crashes.
function sanitize({ nodes, links }) {
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, links: links.filter((l) => ids.has(l.source) && ids.has(l.target)) };
}

export default function Page() {
  const fgRef = useRef(null);
  const [graph, setGraph] = useState({ nodes: [], links: [] });
  const [meta, setMeta] = useState({ labels: [], relationships: [] });
  const [selected, setSelected] = useState(null);
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [cypher, setCypher] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const say = (m) => { setStatus(m); setError(''); };
  const fail = (m) => { setError(m); setStatus(''); };

  const replaceGraph = useCallback((g) => {
    const clean = sanitize(g);
    setGraph(clean);
    say(`${clean.nodes.length} nodes · ${clean.links.length} relationships`);
  }, []);

  // Merge new nodes/links into the current graph (for expand).
  const mergeGraph = useCallback((g) => {
    setGraph((prev) => {
      const nodes = new Map(prev.nodes.map((n) => [n.id, n]));
      g.nodes.forEach((n) => { if (!nodes.has(n.id)) nodes.set(n.id, n); });
      const links = new Map(prev.links.map((l) => [l.id, l]));
      g.links.forEach((l) => { if (!links.has(l.id)) links.set(l.id, l); });
      return sanitize({ nodes: [...nodes.values()], links: [...links.values()] });
    });
  }, []);

  const loadFull = useCallback(async () => {
    say('Loading graph…');
    try {
      const r = await fetch('/api/graph');
      const j = await r.json();
      if (j.error) return fail(j.error);
      replaceGraph(j);
    } catch (e) { fail(String(e)); }
  }, [replaceGraph]);

  useEffect(() => {
    (async () => {
      try {
        const m = await (await fetch('/api/meta')).json();
        if (!m.error) setMeta(m);
      } catch (_) {}
      loadFull();
    })();
  }, [loadFull]);

  const runCypher = useCallback(async (q) => {
    say('Running query…');
    try {
      const r = await fetch('/api/cypher', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const j = await r.json();
      if (j.error) return fail(j.error);
      if (!j.nodes.length) return fail('Query returned no nodes/relationships to draw.');
      replaceGraph(j);
    } catch (e) { fail(String(e)); }
  }, [replaceGraph]);

  const expand = useCallback(async (id) => {
    try {
      const r = await fetch('/api/expand', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const j = await r.json();
      if (!j.error) mergeGraph(j);
    } catch (_) {}
  }, [mergeGraph]);

  const onNodeClick = useCallback((node) => {
    setSelected(node);
    expand(node.id);
    try { fgRef.current?.centerAt(node.x, node.y, 500); } catch (_) {}
  }, [expand]);

  const doSearch = useCallback(async (e) => {
    e?.preventDefault();
    if (!term.trim()) { setResults([]); return; }
    try {
      const j = await (await fetch(`/api/search?q=${encodeURIComponent(term)}`)).json();
      setResults(j.nodes || []);
      say(`${(j.nodes || []).length} match(es) for “${term}”`);
    } catch (e2) { fail(String(e2)); }
  }, [term]);

  const focusResult = useCallback((node) => {
    // ensure the node is on the canvas, then select + expand
    mergeGraph({ nodes: [node], links: [] });
    setSelected(node);
    expand(node.id);
  }, [expand, mergeGraph]);

  const totals = useMemo(() => {
    const n = meta.labels.reduce((a, b) => a + b.count, 0);
    const r = meta.relationships.reduce((a, b) => a + b.count, 0);
    return { n, r };
  }, [meta]);

  return (
    <div className="app">
      <div className="topbar">
        <div className="brand">🌿 F&amp;F <span>Graph Explorer</span></div>

        <form className="field" onSubmit={doSearch}>
          <input
            placeholder="Search ingredient / process / CAS…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            style={{ width: 240 }}
          />
          <button type="submit">Search</button>
        </form>

        <div className="field">
          <select defaultValue="" onChange={(e) => { if (e.target.value) runCypher(e.target.value); }}>
            <option value="" disabled>Saved perspective…</option>
            {PRESETS.map((p) => <option key={p.name} value={p.q}>{p.name}</option>)}
          </select>
        </div>

        <div className="spacer" />
        <button onClick={loadFull}>Reset view</button>
      </div>

      <div className="body">
        <div className="graph">
          <div className="toolbar">
            <button onClick={() => fgRef.current?.zoomToFit(500, 60)}>Fit</button>
          </div>
          <GraphView data={graph} selectedId={selected?.id} onNodeClick={onNodeClick} fgRef={fgRef} />
          <div className={`status ${error ? 'error' : ''}`}>{error || status || 'Ready'}</div>
        </div>

        <aside className="sidebar">
          {/* Search results */}
          {results.length > 0 && (
            <div>
              <h3>Results</h3>
              <div className="results">
                {results.map((n) => (
                  <button key={n.id} className="result" onClick={() => focusResult(n)}>
                    <span className="dot" style={{ background: colorFor(n.label) }} />
                    {n.caption}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Selected node details */}
          <div>
            <h3>Details</h3>
            {selected ? (
              <div className="card">
                <div style={{ marginBottom: 8 }}>
                  <span className="pill" style={{ background: colorFor(selected.label) }}>{selected.label}</span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{selected.caption}</div>
                {Object.entries(selected.properties).map(([k, v]) => (
                  <div className="prop" key={k}>
                    <span className="k">{k}</span>
                    <span className="v">{String(v)}</span>
                  </div>
                ))}
                <div className="hint" style={{ marginTop: 8 }}>Click a node to expand its neighbours.</div>
              </div>
            ) : (
              <div className="hint">Click any node to see its properties and expand its relationships.</div>
            )}
          </div>

          {/* Legend */}
          <div>
            <h3>Legend — {totals.n} nodes · {totals.r} rels</h3>
            <div className="card">
              {meta.labels.map((l) => (
                <div className="legend-row" key={l.label}>
                  <span className="dot" style={{ background: colorFor(l.label) }} />
                  {l.label}
                  <span className="count">{l.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Advanced: read-only Cypher */}
          <div>
            <h3>Cypher (read-only)</h3>
            <textarea
              placeholder={'MATCH p=(:Ingredient)-[:INTERACTS_WITH]->(:Ingredient)\nRETURN p'}
              value={cypher}
              onChange={(e) => setCypher(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button className="primary" onClick={() => cypher.trim() && runCypher(cypher)}>Run</button>
            </div>
            <div className="hint" style={{ marginTop: 6 }}>
              Writes are blocked. Return nodes / relationships / paths to draw them.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
