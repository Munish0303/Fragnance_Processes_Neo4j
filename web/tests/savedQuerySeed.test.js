import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';
import { isForbiddenCypher } from '../lib/cypherSafety';
import { detectParams } from '../lib/params';
import { extractGraph, readQuery } from '../lib/neo4j';
import { enforceGraphBounds, queryBounds } from '../lib/queryBounds';

// The curated :SavedQuery seed is the only reason the Saved Queries panel shows
// anything on a deployment with writes gated off, so it is worth more than a
// parse check: these tests run every seeded query against the real Neo4j from
// .env.local (loaded by tests/setup.js) and assert it actually draws.
//
// The seed is Cypher, not JSON, because it has to be runnable in cypher-shell
// or Neo4j Browser as part of the reseed procedure. Its UNWIND list is written
// one field per entry in a fixed order so this parser can read it back without
// a Cypher parser: single-quoted metadata, double-quoted query text (so the
// query's own 'literals' need no escaping).
const SEED_PATH = resolve(__dirname, '../../cypher/04_saved_queries.cypher');

const ENTRY_RE = new RegExp(
  [
    /\{\s*panelOrder:\s*(?<panelOrder>\d+),/,
    /\s*id:\s*'(?<id>[^']*)',/,
    /\s*name:\s*'(?<name>[^']*)',/,
    /\s*description:\s*'(?<description>[^']*)',/,
    /\s*params:\s*'(?<params>[^']*)',/,
    /\s*cypher:\s*"(?<cypher>[^"]*)"\s*\}/,
  ].map((r) => r.source).join(''),
  'g'
);

function parseSeed() {
  const text = readFileSync(SEED_PATH, 'utf8');
  const parsed = [...text.matchAll(ENTRY_RE)].map((m) => ({
    ...m.groups,
    panelOrder: Number(m.groups.panelOrder),
    params: JSON.parse(m.groups.params),
  }));
  // An entry whose quoting drifted would simply not match, and every per-entry
  // assertion below would then pass by never running for it. Count the entries
  // independently of the pattern that reads them, so a miss is a failure here
  // rather than silence further down.
  const declared = [...text.matchAll(/^\s*\{\s*panelOrder:/gm)].length;
  if (parsed.length !== declared) {
    throw new Error(`Seed parser read ${parsed.length} of ${declared} entries in ${SEED_PATH} — an entry's field order or quoting has drifted from the documented format.`);
  }
  return parsed;
}

const seeded = parseSeed();
const parameterised = seeded.filter((q) => q.params.length > 0);

// A representative value per parameter, resolved from the graph itself rather
// than hard-coded, so running a seeded query here exercises the same path a
// visitor's autocomplete pick does — the input is a node's caption.
async function sampleValueFor(param) {
  const recs = await readQuery(
    `MATCH (n) WHERE $label IN labels(n) AND n.name IS NOT NULL
     RETURN n.name AS name ORDER BY name LIMIT 1`,
    { label: param.nodeLabel }
  );
  return recs[0]?.get('name');
}

async function argsFor(query) {
  const entries = await Promise.all(
    query.params.map(async (p) => [p.token, await sampleValueFor(p)])
  );
  return Object.fromEntries(entries);
}

describe('curated saved-query seed', () => {
  it('parses at least one entry, so the assertions below are not vacuous', () => {
    expect(seeded.length).toBeGreaterThan(0);
  });

  it('gives every entry a stable, unique id', () => {
    const ids = seeded.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^sq_[a-z0-9_]+$/));
  });

  it('seeds at least two parameterised queries, so a visitor who cannot save can still exercise the parameter inputs', () => {
    expect(parameterised.length).toBeGreaterThanOrEqual(2);
  });

  describe.each(seeded)('$id', (query) => {
    it('passes the read-only safety guard', () => {
      expect(isForbiddenCypher(query.cypher)).toBe(false);
    });

    it('declares exactly the parameters its Cypher uses', () => {
      expect(query.params.map((p) => p.token)).toEqual(detectParams(query.cypher));
    });

    it('labels every parameter and scopes it to a node label, so autocomplete suggests only relevant nodes', () => {
      query.params.forEach((p) => {
        expect(p.label).toBeTruthy();
        expect(p.nodeLabel).toBeTruthy();
      });
    });

    it('mentions each parameter in its description with the {token} convention', () => {
      query.params.forEach((p) => {
        expect(query.description).toContain(`{${p.token}}`);
      });
    });

    it('runs against the real graph and draws nodes, comfortably inside the query bounds', async () => {
      const graph = extractGraph(await readQuery(query.cypher, await argsFor(query)));
      expect(graph.nodes.length).toBeGreaterThan(0);
      const bounds = queryBounds();
      expect(() => enforceGraphBounds(graph, bounds)).not.toThrow();
      // "Comfortably" is the point: a curated example that merely squeaked
      // under the cap would start tripping it the moment the graph grew. An
      // order of magnitude of headroom is what makes these safe to leave
      // running in front of strangers.
      expect(graph.nodes.length).toBeLessThan(bounds.maxNodes / 10);
      expect(graph.links.length).toBeLessThan(bounds.maxRelationships / 10);
    });
  });
});
