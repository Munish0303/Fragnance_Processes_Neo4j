// Pure, no I/O. Shared by the save route (to compute what to store) and the
// save-form UI (to render the parameter editor as the creator types).

const PARAM_RE = /\$([A-Za-z_][A-Za-z0-9_]*)/g;

// De-duplicated, in first-appearance order.
export function detectParams(cypherText) {
  const seen = new Set();
  const tokens = [];
  for (const m of (cypherText || '').matchAll(PARAM_RE)) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      tokens.push(m[1]);
    }
  }
  return tokens;
}

// Merges detected tokens with creator-supplied overrides ({ [token]: { label, nodeLabel } }),
// defaulting a parameter's label to its raw token name.
export function buildParamSpec(tokens, overrides = {}) {
  return tokens.map((token) => {
    const o = overrides[token] || {};
    return {
      token,
      label: (o.label && o.label.trim()) || token,
      nodeLabel: (o.nodeLabel && o.nodeLabel.trim()) || null,
    };
  });
}
