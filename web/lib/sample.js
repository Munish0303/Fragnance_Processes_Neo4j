// The built-in sample graph and its query implementations. This module owns the
// sample *data*; lib/dataSource.js owns the decision of when it is served, so
// there is exactly one notion of sample mode in the codebase.
// Shape matches the serialisers in lib/neo4j.js (nodes: id/label/caption/props,
// links: id/source/target/type/props).

const N = (id, label, caption, properties = {}) => ({ id, label, caption, labels: [label], properties: { name: caption, ...properties } });
const L = (id, source, target, type, properties = {}) => ({ id, source, target, type, properties });

const nodes = [
  N('n_bergamot', 'Ingredient', 'Bergamot Oil', { casNumber: '8007-75-8', volatility: 'top', category: 'EssentialOil' }),
  N('n_linalool', 'Ingredient', 'Linalool', { casNumber: '78-70-6', volatility: 'middle', category: 'AromaChemical' }),
  N('n_rose', 'Ingredient', 'Rose Absolute', { casNumber: '8007-01-0', volatility: 'middle', category: 'Absolute' }),
  N('n_isoe', 'Ingredient', 'Iso E Super', { casNumber: '54464-57-2', volatility: 'base', category: 'AromaChemical' }),
  N('n_ambroxide', 'Ingredient', 'Ambroxide', { casNumber: '6790-58-5', volatility: 'base', category: 'AromaChemical' }),
  N('n_galaxolide', 'Ingredient', 'Galaxolide', { casNumber: '1222-05-5', volatility: 'base', category: 'AromaChemical' }),
  N('n_vetiver', 'Ingredient', 'Vetiver Oil', { casNumber: '8016-96-4', volatility: 'base', category: 'EssentialOil' }),

  N('p_steam', 'Process', 'Steam Distillation', { category: 'Extraction' }),
  N('p_sfe', 'Process', 'Supercritical CO2 Extraction', { category: 'Extraction' }),
  N('p_compound', 'Process', 'Compounding', { category: 'Formulation' }),

  N('pa_temp', 'Parameter', 'Temperature', { unit: 'degC' }),
  N('pa_pressure', 'Parameter', 'Pressure', { unit: 'MPa' }),

  N('f_citrus', 'OdorFamily', 'Citrus'),
  N('f_floral', 'OdorFamily', 'Floral'),
  N('f_woody', 'OdorFamily', 'Woody'),
  N('f_amber', 'OdorFamily', 'Amber/Oriental'),
  N('f_musk', 'OdorFamily', 'Musk'),
];

const links = [
  L('r1', 'n_bergamot', 'f_citrus', 'BELONGS_TO'),
  L('r2', 'n_linalool', 'f_floral', 'BELONGS_TO'),
  L('r3', 'n_rose', 'f_floral', 'BELONGS_TO'),
  L('r4', 'n_isoe', 'f_woody', 'BELONGS_TO'),
  L('r5', 'n_ambroxide', 'f_amber', 'BELONGS_TO'),
  L('r6', 'n_galaxolide', 'f_musk', 'BELONGS_TO'),
  L('r7', 'n_vetiver', 'f_woody', 'BELONGS_TO'),

  L('r8', 'p_steam', 'n_bergamot', 'PRODUCES', { typicalYieldPercent: 0.5 }),
  L('r9', 'p_sfe', 'n_vetiver', 'PRODUCES', { typicalYieldPercent: 2.5 }),

  L('r10', 'p_compound', 'n_bergamot', 'USES', { role: 'top_note' }),
  L('r11', 'p_compound', 'n_linalool', 'USES', { role: 'heart_note' }),
  L('r12', 'p_compound', 'n_rose', 'USES', { role: 'heart_note' }),
  L('r13', 'p_compound', 'n_isoe', 'USES', { role: 'base_note' }),
  L('r14', 'p_compound', 'n_galaxolide', 'USES', { role: 'base_note' }),

  L('r15', 'p_steam', 'pa_temp', 'HAS_PARAMETER', { optimalValue: 100, unit: 'degC' }),
  L('r16', 'p_sfe', 'pa_temp', 'HAS_PARAMETER', { optimalValue: 40, unit: 'degC' }),
  L('r17', 'p_sfe', 'pa_pressure', 'HAS_PARAMETER', { optimalValue: 25, unit: 'MPa' }),

  L('r18', 'n_ambroxide', 'n_bergamot', 'INTERACTS_WITH', { interactionType: 'fixative', strength: 'strong' }),
  L('r19', 'n_galaxolide', 'n_linalool', 'INTERACTS_WITH', { interactionType: 'fixative', strength: 'medium' }),
  L('r20', 'n_isoe', 'n_rose', 'INTERACTS_WITH', { interactionType: 'synergy', strength: 'strong' }),
];

export const SAMPLE = { nodes, links };

export function sampleMeta() {
  const labelCounts = {};
  nodes.forEach((n) => { labelCounts[n.label] = (labelCounts[n.label] || 0) + 1; });
  const relCounts = {};
  links.forEach((l) => { relCounts[l.type] = (relCounts[l.type] || 0) + 1; });
  return {
    labels: Object.entries(labelCounts).map(([label, count]) => ({ label, count })).sort((a, b) => a.label.localeCompare(b.label)),
    relationships: Object.entries(relCounts).map(([type, count]) => ({ type, count })).sort((a, b) => a.type.localeCompare(b.type)),
  };
}

export function sampleSearch(q, label) {
  const s = q.toLowerCase();
  return nodes.filter((n) =>
    (!label || n.labels.includes(label)) &&
    ((n.properties.name || '').toLowerCase().includes(s) ||
     (n.properties.casNumber || '').toLowerCase().includes(s))
  ).slice(0, 25);
}

// Lightweight approximation of a Cypher pattern for the sample graph only: pulls the
// relationship types and node labels out of the query text and returns the
// induced subgraph. Not a real query engine — real filtering happens against
// Neo4j whenever the live database answers. Good enough to show the builder working.
export function sampleCypher(query) {
  const relTypes = [...query.matchAll(/\[[a-zA-Z0-9_]*:(\w+)/g)].map((m) => m[1]);
  const labels = [...query.matchAll(/:(\w+)\s*[)]/g)].map((m) => m[1]);
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  if (!relTypes.length && !labels.length) return SAMPLE; // whole graph

  if (!relTypes.length) {
    const set = new Set(labels);
    const ns = nodes.filter((n) => set.has(n.label));
    const ids = new Set(ns.map((n) => n.id));
    return { nodes: ns, links: links.filter((l) => ids.has(l.source) && ids.has(l.target)) };
  }

  const relSet = new Set(relTypes);
  let ls = links.filter((l) => relSet.has(l.type));
  if (labels.length) {
    const labelSet = new Set(labels);
    ls = ls.filter((l) => labelSet.has(byId[l.source].label) || labelSet.has(byId[l.target].label));
  }
  const keep = new Set();
  ls.forEach((l) => { keep.add(l.source); keep.add(l.target); });
  return { nodes: nodes.filter((n) => keep.has(n.id)), links: ls };
}

export function sampleExpand(id) {
  const nbrLinks = links.filter((l) => l.source === id || l.target === id);
  const nbrIds = new Set();
  nbrLinks.forEach((l) => { nbrIds.add(l.source === id ? l.target : l.source); });
  return { nodes: nodes.filter((n) => nbrIds.has(n.id)), links: nbrLinks };
}
