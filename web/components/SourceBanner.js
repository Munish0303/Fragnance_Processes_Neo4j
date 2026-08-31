'use client';
import { useEffect, useState } from 'react';

// Tells a visitor they are looking at the sample graph rather than the real
// one. Which state they are in, and everything it says, is decided in
// lib/sourceNotice.js — this only renders it, so the banner never branches on
// `kind` itself.
//
// It floats over the top of the canvas rather than pushing it down, and is
// dismissible: the sample graph underneath stays usable, which is the whole
// point of degrading to it. The wrapper is pointer-events:none so the strip
// never swallows a drag on the graph beside it.
export default function SourceBanner({ notice, onRetry, retrying }) {
  const [dismissed, setDismissed] = useState(false);

  // A change of state is news: a deployment that degrades after being live,
  // or recovers and degrades again, gets to speak even if the last banner was
  // dismissed.
  const kind = notice?.kind ?? null;
  useEffect(() => { setDismissed(false); }, [kind]);

  if (!notice || dismissed) return null;

  return (
    <div className="source-banner-wrap">
      <div className={`source-banner ${notice.kind}`} role="status">
        <span className="source-banner-icon" aria-hidden="true">{notice.icon}</span>
        <div className="source-banner-text">
          <b>{notice.title}</b>
          <div className="hint">{notice.message}</div>
        </div>
        {notice.retryable && (
          <button className="primary" onClick={onRetry} disabled={retrying}>
            {retrying ? 'Retrying…' : 'Retry'}
          </button>
        )}
        <button title="Dismiss" onClick={() => setDismissed(true)}>✕</button>
      </div>
    </div>
  );
}
