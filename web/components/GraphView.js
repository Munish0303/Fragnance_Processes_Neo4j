'use client';
import { useEffect, useRef, useState } from 'react';
import { forceCollide } from 'd3-force-3d';
import { colorFor } from '../lib/palette';

// react-force-graph touches `window`, so we import it on the client after mount
// and render the REAL component (which forwards refs) — next/dynamic does NOT
// forward the ref to the underlying graph instance, which breaks centerAt/zoom.
export default function GraphView({ data, selectedId, onNodeClick, fgRef, fitSignal, layoutSignal }) {
  const wrapRef = useRef(null);
  const [ForceGraph2D, setForceGraph2D] = useState(null);
  const [size, setSize] = useState({ w: 800, h: 600 });

  // Load the graph library client-side only.
  useEffect(() => {
    let mounted = true;
    import('react-force-graph-2d').then((mod) => {
      if (mounted) setForceGraph2D(() => mod.default);
    });
    return () => { mounted = false; };
  }, []);

  // Track container size.
  useEffect(() => {
    if (!wrapRef.current) return;
    const el = wrapRef.current;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [ForceGraph2D]);

  // Belt-and-suspenders re-measure whenever a sibling panel opens/closes.
  // Chrome suspends ResizeObserver (like rAF) while the tab is backgrounded
  // (document.hidden), so a panel toggle that happens to land while the tab
  // is momentarily unfocused — alt-tab, another window stealing focus,
  // DevTools grabbing focus — can have its resize notification silently
  // dropped; Chrome does not replay it once the tab is visible again. Cover
  // that gap two ways: re-read the rect a couple of frames after the toggle
  // (catches the common case once rAF resumes), and again the moment the
  // tab regains visibility (catches the toggle-while-hidden case directly).
  useEffect(() => {
    if (!wrapRef.current) return;
    const el = wrapRef.current;
    const remeasure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    let raf1 = requestAnimationFrame(() => {
      raf1 = requestAnimationFrame(remeasure);
    });
    document.addEventListener('visibilitychange', remeasure);
    return () => {
      cancelAnimationFrame(raf1);
      document.removeEventListener('visibilitychange', remeasure);
    };
  }, [layoutSignal]);

  // Keep node discs (and their hit-test area, 9px in nodePointerAreaPaint
  // below) from overlapping in dense clusters — without this, the topmost
  // node's hit area covers the one underneath, making it unclickable.
  useEffect(() => {
    if (!ForceGraph2D) return;
    fgRef.current?.d3Force('collide', forceCollide(11));
  }, [ForceGraph2D, fgRef]);

  // Fit to view only on an explicit request (initial load, presets, Reset) —
  // never on every node-count change, so it can't fight the fly-to animation.
  useEffect(() => {
    if (!ForceGraph2D) return;
    const t = setTimeout(() => {
      try { fgRef.current?.zoomToFit(500, 60); } catch (_) {}
    }, 500);
    return () => clearTimeout(t);
  }, [fitSignal, ForceGraph2D, fgRef]);

  return (
    <div ref={wrapRef} style={{ width: '100%', height: '100%' }}>
      {ForceGraph2D && (
        <ForceGraph2D
          ref={fgRef}
          width={size.w}
          height={size.h}
          graphData={data}
          backgroundColor="rgba(0,0,0,0)"
          nodeLabel={(n) => `${n.label}: ${n.caption}`}
          linkLabel={(l) => l.type}
          linkColor={() => 'rgba(154,164,178,0.35)'}
          linkDirectionalArrowLength={4}
          linkDirectionalArrowRelPos={0.9}
          linkWidth={1}
          cooldownTicks={120}
          onNodeClick={onNodeClick}
          nodeCanvasObject={(node, ctx, globalScale) => {
            const r = 6;
            ctx.beginPath();
            ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
            ctx.fillStyle = colorFor(node.label);
            ctx.fill();
            if (node.id === selectedId) {
              ctx.lineWidth = 2.5 / globalScale;
              ctx.strokeStyle = '#ffffff';
              ctx.stroke();
            }
            const fontSize = Math.max(11 / globalScale, 2);
            ctx.font = `${fontSize}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = 'rgba(230,235,245,0.92)';
            ctx.fillText(node.caption, node.x, node.y + r + 1);
          }}
          nodePointerAreaPaint={(node, color, ctx) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(node.x, node.y, 9, 0, 2 * Math.PI);
            ctx.fill();
          }}
        />
      )}
    </div>
  );
}
