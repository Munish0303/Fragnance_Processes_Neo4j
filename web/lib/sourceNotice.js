// How the two sample-graph states are worded for a visitor. Both are served
// from lib/sample.js, but they are not the same situation and must not read
// the same way:
//
//   unconfigured — nobody attached a database. Nothing is wrong; the app is
//                  doing what it says on the tin. No retry: retrying cannot
//                  conjure credentials.
//   degraded     — credentials exist but the database could not answer, which
//                  on a free-tier Aura instance means it is asleep and waking.
//                  Expected, temporary, and worth a retry.
//   misconfigured — credentials exist and were refused. Also not retryable:
//                  offering "try again in a minute" for a rejected password
//                  would promise a recovery that cannot happen.
//
// The wording lives here rather than in the banner so the distinction is
// testable without rendering React, and so every surface that mentions the
// sample graph draws from one place.

// Shown when a visitor's Cypher was answered from the sample graph. Arbitrary
// Cypher is approximated there (lib/sample.js pattern-matches labels and
// relationship types), so results are plausible but not the query's real
// answer — say so, or the feature reads as silently broken.
export const CYPHER_SAMPLE_NOTICE =
  'Arbitrary Cypher needs the live database — the sample graph only approximates it.';

// Maps a `{ source, reason }` pair, as every dual-source API response reports
// it, to the notice the UI should show. Null means the live database answered
// and there is nothing to say.
export function sourceNotice(meta) {
  if (!meta || meta.source !== 'sample') return null;

  if (meta.reason === 'unconfigured') {
    return {
      kind: 'unconfigured',
      retryable: false,
      icon: 'ℹ️',
      title: 'Running on the built-in sample graph',
      message: 'No database is configured, so the explorer is showing its small sample graph. '
        + 'Everything works — there is just less of it.',
    };
  }

  // Rejected credentials are not a nap the visitor can wait out, so they get
  // their own wording and no retry button.
  if (meta.reason === 'authentication-rejected') {
    return {
      kind: 'misconfigured',
      retryable: false,
      icon: 'ℹ️',
      title: 'Showing the sample graph',
      message: 'The explorer could not sign in to its database, so it is serving its small '
        + 'sample graph instead. This one needs an operator, not a retry.',
    };
  }

  // Every other reason means the database is present and did not answer. An
  // unrecognised reason lands here too, because staying silent would leave a
  // visitor reading 17 sample nodes as the full model.
  return {
    kind: 'degraded',
    retryable: true,
    icon: '⏳',
    title: 'Showing a reduced sample graph',
    message: 'The live database is waking up — free-tier instances pause when idle. '
      + 'This usually takes under a minute; retry to load the full graph.',
  };
}
