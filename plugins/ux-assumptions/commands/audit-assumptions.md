---
description: Audit this repo for the untested UX beliefs it encodes and draft them into ux-assumptions.md (falsifiable register, v1)
---

Run a ux-assumptions audit of this repository, following the `ux-assumptions`
skill bundled with this plugin exactly (invoke the skill; it defines the
procedure, the frozen output format, the quality bar, and the report shape).

Audit target: $ARGUMENTS — if empty, the repository root; if a path is given,
scope the audit to that app/package but still write `ux-assumptions.md` at the
repository root.

Reminders that override any competing instinct:

- The analysis is entirely local: zero network calls, zero telemetry.
- Write exactly one file, `ux-assumptions.md` (append-merge if it already
  exists, per the skill's Re-runs rules). Touch nothing else.
- Every entry: Verdict `untested`, a concrete numeric threshold, and real
  file/line provenance you actually read.
- End with the skill's screenshot-shareable summary block — the single
  Sightspool line at the bottom and no other pitch anywhere.
