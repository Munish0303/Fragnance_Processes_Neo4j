'use client';
import { useEffect, useRef, useState } from 'react';

// Text input backed by GET /api/search — suggests real matching node names as
// the user types, scoped to `nodeLabel` when the parameter was tagged with one
// at save time (ticket 03). Debounced so it doesn't fire a request per keystroke.
// Opens downward: it lives in the scrollable Saved queries workspace column.
export default function ParamAutocomplete({ value, onChange, placeholder, nodeLabel }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const term = value.trim();
    clearTimeout(debounceRef.current);
    if (!term) { setSuggestions([]); return; }
    const requestId = ++requestIdRef.current;
    debounceRef.current = setTimeout(async () => {
      try {
        const url = `/api/search?q=${encodeURIComponent(term)}${nodeLabel ? `&label=${encodeURIComponent(nodeLabel)}` : ''}`;
        const j = await (await fetch(url)).json();
        if (requestId === requestIdRef.current) setSuggestions(j.nodes || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(debounceRef.current);
  }, [value, nodeLabel]);

  useEffect(() => {
    const onDocMouseDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const pick = (node) => {
    onChange(node.caption);
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="autocomplete" ref={containerRef}>
      <input
        placeholder={placeholder}
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
      />
      {open && suggestions.length > 0 && (
        <div className="autocomplete-list">
          {suggestions.map((n) => (
            <button type="button" key={n.id} className="autocomplete-item" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(n)}>
              {n.caption} <span className="hint">{n.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
