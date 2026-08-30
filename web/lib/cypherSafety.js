// Defense-in-depth: reject anything that looks like a write/admin command.
// Shared by every place that accepts user-supplied Cypher (the ad hoc
// read-only box, and saving a query) so the rule can't drift between them.
export const FORBIDDEN = /\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|FOREACH|LOAD\s+CSV|CALL\s*\{[^}]*\b(CREATE|MERGE|DELETE|SET)\b|USING\s+PERIODIC|apoc\.(create|merge|refactor|periodic))\b/i;

export function isForbiddenCypher(query) {
  return FORBIDDEN.test(query);
}
