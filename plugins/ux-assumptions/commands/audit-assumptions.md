---
description: Audit this repo for the untested UX beliefs it encodes and draft them into ux-assumptions.md (falsifiable register, v1)
---

Run a Sightspool product-assumption audit of this repository, following the
`ux-assumptions` skill bundled with this plugin exactly. Invoke the skill; it
loads the same host-neutral protocol used by `npx sightspool audit`.

Audit target: $ARGUMENTS — if empty, the repository root; if a path is given,
scope the audit to that app/package but still write `ux-assumptions.md` at the
repository root.

Reminders that override any competing instinct:

- Make no network calls and send nothing to Sightspool. Claude may process
  repository context under Anthropic's terms.
- Write exactly one file, `ux-assumptions.md` (append-merge if it already
  exists, per the skill's Re-runs rules). Touch nothing else.
- Every entry: Verdict `untested`, a concrete numeric threshold, and real
  file/line provenance you actually read.
- End with the protocol's concise terminal report and its one optional
  agent-guide link. Do not add a founding-beta or account pitch.
