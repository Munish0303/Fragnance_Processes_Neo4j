'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { colorFor } from '../lib/palette';

// react-force-graph touches `window`, so load it client-side only.
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), { ssr: false });

export default function GraphView({ data, selectedId, onNodeClick, fgRef }) {
  const wrapRef = useRef(null);
  const [size, setSize] = useState({ w: 800, h: 600 });

  // Track container size.
  useEffect(() => {
    if (!wrapRef.current) return;
    const el = wrapRef.current;
    const ro = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // Fit to view whenever the node count changes.
  const count = data.nodes.length;
  useEffect(() => {
    const t = setTimeout(() => {
      try { fgRef.current?.zoomToFit(500, 60); } catch (_) {}
    }, 400);
    return () => clearTimeout(t);
  }, [count, fgRef]);

  return (
    <div ref={wrapRef} style={{ width: '100%', height: '100%' }}>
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
    </div>
  );
}
