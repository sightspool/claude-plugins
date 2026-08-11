---
name: ux-assumptions
description: >-
  Audit a product repository for consequential, falsifiable assumptions about
  users and write the frozen v1 ux-assumptions.md register. Use when the user
  runs /audit-assumptions or asks to find, audit, or register the product
  assumptions encoded in a repository.
---

# Sightspool product-assumption audit

Before taking any audit action, read
`../../protocol/audit.md` completely and follow it in **direct-agent mode**.
That protocol is the one source used by this Claude Code plugin and by
`npx sightspool audit` adapters.

The command target is the current repository unless the user supplies a scoped
path. Keep the repository write boundary to its root `ux-assumptions.md` file.
The audit sends nothing to Sightspool; Claude may process repository context
under Anthropic's terms.
