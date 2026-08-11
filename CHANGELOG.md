# Changelog

## CLI 0.1.0 / Claude plugin 0.2.0 — unreleased

- Add `sightspool audit [path]` with Claude Code, Codex CLI, and prompt-export
  adapters.
- Extract the shipped Claude plugin audit into one host-neutral protocol shared
  by every adapter.
- Validate frozen v1 output, real file/line provenance, numeric thresholds, and
  always-untested drafts before writing.
- Add append-only re-runs that preserve client entries, ids, edits, observations,
  and verdicts.
- Add a stable JSON result envelope, explicit provider/privacy disclosure, CI,
  fixture coverage, and an `npm pack` installation smoke test.

The npm package has not been published. Publication and a smoke test against the
registry require explicit release approval.
