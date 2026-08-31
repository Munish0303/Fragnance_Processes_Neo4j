# 03: Gate saved-query writes behind an environment flag

**What to build:** Make saved-query creation and deletion refuse by default, so a public URL is not an open write endpoint into the live Aura database. Reading and running saved queries stay available. The gate is enforced in the API routes; the UI reflects it but is not the enforcement point.

**Blocked by:** 01

**Status:** done

- [x] An environment variable controls saved-query writes. Absent or false means refused — the safe default is the one that requires no configuration.
- [x] `POST /api/saved-queries` and `DELETE /api/saved-queries/[id]` refuse when the gate is off, with a clear message distinguishing "disabled on this deployment" from the existing "connect a real database" sample-mode message.
- [x] `GET /api/saved-queries` and saved-query execution are unaffected by the gate.
- [x] The gate is an additional condition alongside the existing sample-mode write rejection, not a replacement for it.
- [x] The Save control in the UI is disabled with an explanation that saving is off on the public demo, so it reads as deliberate rather than broken.
- [x] The delete affordance is hidden or disabled with the same explanation when the gate is off.
- [x] Tests call the create and delete routes directly — not through the UI — asserting refusal when the gate is off and success when on, since the point of the ticket is that the gate does not depend on the UI.
- [x] Existing saved-queries route tests are updated to set the gate on, so their write fixtures still work.
