'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GraphView from '../components/GraphView';
import PatternBuilder from '../components/PatternBuilder';
import SavedQueriesPanel from '../components/SavedQueriesPanel';
import SaveQueryDialog from '../components/SaveQueryDialog';
import SourceBanner from '../components/SourceBanner';
import { colorFor } from '../lib/palette';
import { CYPHER_SAMPLE_NOTICE, sourceNotice } from '../lib/sourceNotice';

// Saved "perspectives" — curated read-only queries that return subgraphs.
const PRESETS = [
  { name: 'Whole graph', q: 'MATCH (n) OPTIONAL MATCH (n)-[r]->(m) RETURN n, r, m' },
  { name: 'Fixatives → volatile notes', q: "MATCH p=(:Ingredient)-[:INTERACTS_WITH {interactionType:'fixative'}]->(:Ingredient) RETURN p" },
  { name: 'Ingredient interactions', q: 'MATCH p=(:Ingredient)-[:INTERACTS_WITH]->(:Ingredient) RETURN p' },
  { name: 'Compounding recipe', q: "MATCH p=(:Process {id:'proc_compounding'})-[:USES]->(:Ingredient) RETURN p" },
  { name: 'SFE operating window', q: "MATCH p=(:Process {id:'proc_sfe'})-[:HAS_PARAMETER]->(:Parameter) RETURN p" },
  { name: 'Parameter effects (AFFECTS)', q: 'MATCH p=(:Parameter)-[:AFFECTS]->() RETURN p' },
  { name: 'Production chains (PRECEDES)', q: 'MATCH p=(:Process)-[:PRECEDES*1..3]->(:Process) RETURN p' },
  { name: 'Ingredients by odour family', q: 'MATCH p=(:Ingredient)-[:BELONGS_TO]->(:OdorFamily) RETURN p' },
];

// The one phrasing for a control disabled by the deployment-wide write gate,
// so every affordance that reflects the gate says the same thing and it reads
// as deliberate rather than broken. The gate is enforced in the API routes;
// this is only how the UI reflects it.
const SAVING_OFF_HINT = 'Saving and deleting are off on this public demo.';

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
  const [fitSignal, setFitSignal] = useState(0);
  const [activePanel, setActivePanel] = useState(null); // null | 'builder' | 'saved'
  const [savedQueries, setSavedQueries] = useState([]);
  const [savedQueriesLoading, setSavedQueriesLoading] = useState(false);
  const [saveDialogCypher, setSaveDialogCypher] = useState(null); // string when open, null when closed
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const requestFit = useCallback(() => setFitSignal((s) => s + 1), []);
  const togglePanel = useCallback((name) => setActivePanel((prev) => (prev === name ? null : name)), []);

  // Mirror of the graph state so focus logic can read live node coordinates
  // (react-force-graph mutates x/y onto these same node objects).
  const graphRef = useRef(graph);
  useEffect(() => { graphRef.current = graph; }, [graph]);

  const say = (m) => { setStatus(m); setError(''); };
  const fail = (m) => { setError(m); setStatus(''); };

  const replaceGraph = useCallback((g, note) => {
    const clean = sanitize(g);
    setGraph(clean);
    requestFit(); // reframe whenever we swap in a whole new graph
    const counts = `${clean.nodes.length} nodes · ${clean.links.length} relationships`;
    say(note ? `${counts} — ${note}` : counts);
  }, [requestFit]);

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

  const loadMeta = useCallback(async () => {
    try {
      const m = await (await fetch('/api/meta', { cache: 'no-store' })).json();
      if (!m.error) setMeta(m);
    } catch (_) {}
  }, []);

  // Every dual-source response says which source answered, so any of them can
  // correct the banner — an instance that falls asleep mid-session degrades on
  // the next query, not only on the next /api/meta.
  const noteSource = useCallback((j) => {
    if (!j || !j.source) return;
    setMeta((prev) => (prev.source === j.source && prev.reason === j.reason
      ? prev
      : { ...prev, source: j.source, reason: j.reason ?? null }));
  }, []);

  const loadFull = useCallback(async () => {
    say('Loading graph…');
    // Started first so the two requests overlap, awaited before returning so
    // the banner's retry only reports itself done once the source has been
    // re-reported. loadMeta never rejects — it swallows its own failures.
    const metaLoaded = loadMeta();
    try {
      const r = await fetch('/api/graph', { cache: 'no-store' });
      const j = await r.json();
      if (j.error) { fail(j.error); } else { replaceGraph(j); }
    } catch (e) { fail(String(e)); }
    await metaLoaded;
  }, [replaceGraph, loadMeta]);

  // The banner's retry is the same load the app does on mount: a successful
  // one swaps in the live graph and clears the banner, with no page reload.
  const retryLive = useCallback(async () => {
    setRetrying(true);
    try { await loadFull(); } finally { setRetrying(false); }
  }, [loadFull]);

  const loadSavedQueries = useCallback(async () => {
    setSavedQueriesLoading(true);
    try {
      const j = await (await fetch('/api/saved-queries', { cache: 'no-store' })).json();
      if (!j.error) setSavedQueries(j.queries || []);
    } catch (_) {
    } finally {
      setSavedQueriesLoading(false);
    }
  }, []);

  useEffect(() => { loadFull(); loadSavedQueries(); }, [loadFull, loadSavedQueries]);

  const runCypher = useCallback(async (q, params) => {
    say('Running query…');
    try {
      const r = await fetch('/api/cypher', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, params }),
      });
      const j = await r.json();
      // A bounded query's message already says which limit was hit and what to
      // do about it, so rendering the server's wording keeps one source of truth.
      if (j.error) return fail(j.error);
      noteSource(j);
      // Sample mode pattern-matches the query rather than running it, so say so
      // on both paths — a silently plausible answer, or an empty one blamed on
      // the query, would both read as the feature working or broken rather
      // than reduced.
      const onSample = j.source === 'sample';
      if (!j.nodes.length) {
        return fail(onSample
          ? `Nothing matched. ${CYPHER_SAMPLE_NOTICE}`
          : 'Query returned no nodes/relationships to draw.');
      }
      replaceGraph(j, onSample ? CYPHER_SAMPLE_NOTICE : undefined);
    } catch (e) { fail(String(e)); }
  }, [replaceGraph, noteSource]);

  const submitSave = useCallback(async ({ name, description, cypher, createdBy, paramOverrides }) => {
    setSaving(true);
    setSaveError('');
    try {
      const r = await fetch('/api/saved-queries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, cypher, createdBy, paramOverrides }),
      });
      const j = await r.json();
      if (!r.ok) { setSaveError(j.error || 'Could not save query.'); return; }
      setSaveDialogCypher(null);
      loadSavedQueries();
      say(`Saved “${name}”`);
    } catch (e) {
      setSaveError(String(e));
    } finally {
      setSaving(false);
    }
  }, [loadSavedQueries]);

  const removeSavedQuery = useCallback(async (id) => {
    try {
      const r = await fetch(`/api/saved-queries/${id}`, { method: 'DELETE' });
      const j = await r.json();
      if (!r.ok) return fail(j.error || 'Could not delete query.');
      setSavedQueries((prev) => prev.filter((q) => q.id !== id));
    } catch (e) { fail(String(e)); }
  }, []);

  const runSavedQuery = useCallback((q, paramValues) => runCypher(q.cypher, paramValues), [runCypher]);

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

  // Fly the camera to a node. react-force-graph's own animated centerAt/zoom
  // get interrupted by the force sim's redraw loop, so we run the tween
  // ourselves with rAF, calling the INSTANT (duration 0) camera setters each
  // frame — smooth and reliable. Polls until the node has simulation coords.
  const focusOn = useCallback((id, targetZoom = 2.5) => {
    let tries = 0;
    const begin = () => {
      const fg = fgRef.current;
      const n = graphRef.current.nodes.find((x) => x.id === id);
      if (!(fg && n && Number.isFinite(n.x) && Number.isFinite(n.y))) {
        if (tries++ < 40) setTimeout(begin, 100);
        return;
      }
      const from = { ...fg.centerAt(), z: fg.zoom() };
      const to = { x: n.x, y: n.y, z: targetZoom };
      const t0 = performance.now();
      const dur = 600;
      const ease = (t) => 1 - Math.pow(1 - t, 3); // easeOutCubic
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const e = ease(t);
        try {
          fg.centerAt(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e, 0);
          fg.zoom(from.z + (to.z - from.z) * e, 0);
        } catch (_) {}
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      // Guarantee the final position even if rAF is throttled (e.g. bg tab):
      setTimeout(() => {
        try { fg.centerAt(to.x, to.y, 0); fg.zoom(to.z, 0); } catch (_) {}
      }, dur + 120);
    };
    begin();
  }, []);

  const onNodeClick = useCallback((node) => {
    setSelected(node);
    focusOn(node.id);
    setTimeout(() => expand(node.id), 650); // expand after the fly-to settles
  }, [expand, focusOn]);

  const focusResult = useCallback((node) => {
    // ensure the node is on the canvas, then select and fly to it
    const present = graphRef.current.nodes.some((n) => n.id === node.id);
    if (!present) mergeGraph({ nodes: [node], links: [] });
    setSelected(node);
    focusOn(node.id);
    setTimeout(() => expand(node.id), 650);
    say(`Focused “${node.caption}”`);
  }, [expand, mergeGraph, focusOn]);

  const doSearch = useCallback(async (e) => {
    e?.preventDefault();
    if (!term.trim()) { setResults([]); return; }
    try {
      const j = await (await fetch(`/api/search?q=${encodeURIComponent(term)}`)).json();
      const found = j.nodes || [];
      setResults(found);
      if (found.length === 0) { fail(`No match for “${term}”`); return; }
      say(`${found.length} match(es) for “${term}”`);
      // A single hit — jump straight to it.
      if (found.length === 1) focusResult(found[0]);
    } catch (e2) { fail(String(e2)); }
  }, [term, focusResult]);

  const totals = useMemo(() => {
    const n = meta.labels.reduce((a, b) => a + b.count, 0);
    const r = meta.relationships.reduce((a, b) => a + b.count, 0);
    return { n, r };
  }, [meta]);

  // Which source answered — reported by every dual-source API response
  // (lib/dataSource.js). 'sample' means unconfigured or degraded.
  const onSampleData = meta.source === 'sample';
  // Unconfigured and degraded are both sample, and read very differently.
  const notice = useMemo(() => sourceNotice(meta), [meta]);
  // Two separate reasons Save can be off, with two different explanations: a
  // demo graph has nowhere to save to, a gated deployment deliberately won't.
  // Neither is the enforcement point — the API routes are (spec: the gate must
  // not be bypassable by calling the endpoint directly).
  // Until /api/meta answers we know neither, so Save stays disabled under a
  // neutral reason rather than asserting a gate a trusted deployment doesn't
  // have — story 19's single variable should never be contradicted on screen.
  const savingDisabledReason = meta.source === undefined
    ? 'Checking whether saving is available…'
    : (onSampleData
      ? 'Connect a real database to save queries.'
      : (meta.savedQueryWrites ? null : SAVING_OFF_HINT));

  return (
    <div className="app">
      <div className="topbar">
        <div className="brand">🌿 F&amp;F <span>Graph Explorer</span></div>

        <div className="topbar-divider" />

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

        <div className="topbar-group">
          <button className={activePanel === 'builder' ? 'primary' : ''} onClick={() => togglePanel('builder')}>🧩 Pattern builder</button>
          <button className={activePanel === 'saved' ? 'primary' : ''} onClick={() => togglePanel('saved')}>💾 Saved queries</button>
        </div>

        <div className="topbar-divider" />
        <button onClick={loadFull}>Reset view</button>
      </div>

      <div className="body">
        <div className="graph">
          <div className="toolbar">
            <button onClick={() => fgRef.current?.zoomToFit(500, 60)}>Fit</button>
          </div>
          <SourceBanner notice={notice} onRetry={retryLive} retrying={retrying} />
          <GraphView data={graph} selectedId={selected?.id} onNodeClick={onNodeClick} fgRef={fgRef} fitSignal={fitSignal} layoutSignal={activePanel} />
          <div className={`status ${error ? 'error' : ''}`}>{error || status || 'Ready'}</div>
          <div className="counter">
            drawn: <b>{graph.nodes.length}</b>n · <b>{graph.links.length}</b>r
            {meta.labels.length > 0 && <> &nbsp;|&nbsp; db: <b>{totals.n}</b>n · <b>{totals.r}</b>r</>}
          </div>
        </div>

        {activePanel === 'builder' && (
          <PatternBuilder meta={meta} savingDisabledReason={savingDisabledReason} onRun={(cy) => runCypher(cy)} onSaveAs={(cy) => setSaveDialogCypher(cy)} onClose={() => setActivePanel(null)} />
        )}
        {activePanel === 'saved' && (
          <SavedQueriesPanel
            queries={savedQueries}
            loading={savedQueriesLoading}
            sample={onSampleData}
            savingDisabledReason={savingDisabledReason}
            onRun={runSavedQuery}
            onDelete={removeSavedQuery}
            onClose={() => setActivePanel(null)}
          />
        )}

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
              <button onClick={() => cypher.trim() && setSaveDialogCypher(cypher)} disabled={!cypher.trim() || Boolean(savingDisabledReason)}
                title={savingDisabledReason || undefined}>
                💾 Save as…
              </button>
            </div>
            <div className="hint" style={{ marginTop: 6 }}>
              Writes are blocked. Return nodes / relationships / paths to draw them.
              {savingDisabledReason && ` ${savingDisabledReason}`}
            </div>
          </div>
        </aside>
      </div>

      {saveDialogCypher !== null && (
        <SaveQueryDialog
          initialCypher={saveDialogCypher}
          meta={meta}
          onSave={submitSave}
          onCancel={() => { setSaveDialogCypher(null); setSaveError(''); }}
          saving={saving}
          error={saveError}
        />
      )}
    </div>
  );
}
