# Sightspool product-assumption audit protocol

This is the host-neutral contract for a Sightspool repository audit. Claude
Code, Codex CLI, Cursor, Copilot, Windsurf, Replit, and other coding agents must
apply the same contract. Host wrappers may choose tools and transport, but they
must not weaken the evidence, privacy, or write boundaries below.

## Purpose

Every shipped feature is a bet about users. An onboarding wizard bets that
people survive all its steps. A locked paid feature bets that users understand
what is behind the lock and encounter it after value is visible. An empty
dashboard bets a first-time user knows what to do next.

Read the repository the way a senior product researcher reads a product. Find
the consequential assumptions about users encoded in the implementation and
draft each as a falsifiable register entry:

`assumption -> falsifiable question -> signal -> numeric threshold`

The audit reveals the bet. It does not supply the customer evidence needed to
answer it.

## Non-negotiable boundaries

1. **No network and no Sightspool transport.** Do not fetch URLs, call APIs,
   use hosted search, invoke remote MCP tools, or send repository content,
   telemetry, account data, or audit results to Sightspool. Local file reads,
   local search, and local `git log` are allowed. The selected coding-agent
   provider may process repository context under that provider's own terms.
2. **One repository write.** The only repository file this audit may create or
   update is `ux-assumptions.md` at the repository root. Do not modify code,
   configuration, documentation, caches, lockfiles, or any other repository
   file. A CLI adapter may keep the repository read-only and perform the final
   validated write itself.
3. **Draft, never rule.** Every proposed entry has `Verdict: untested`. This
   audit performs no measurement and makes no claim about causality,
   verification, or whether an assumption holds.
4. **Never invent provenance.** Every `file:` reference points to a real file
   and line actually read. Every commit reference comes from local history. If
   the repository cannot support a provenance claim, omit the entry.
5. **No placeholders.** Questions and thresholds contain a concrete starting
   number. Do not write `X %`, `N days`, or `a reasonable rate`.
6. **Users, not engineering.** `Postgres will scale` is not a product
   assumption. `New founders will connect Stripe before seeing value` is.
7. **Product language.** User-facing and terminal copy says `product
   assumptions` or `assumptions`, not `UX review`, `belief audit`, or visual
   design review. The frozen v1 field remains named `Belief` for compatibility.

## Execution modes

The host wrapper states one mode before this protocol.

### Adapter mode

The repository is read-only to the agent. Return one complete candidate
`ux-assumptions.md` document in the final response and nothing else: no code
fence, preamble, summary, or commentary. Include only genuinely new draft
entries when an existing register is present. The adapter validates real
file/line provenance, remaps new ids above the current maximum, preserves the
existing file, and performs the only repository write.

### Direct-agent mode

The agent applies the safe re-run rules itself, writes only
`ux-assumptions.md`, and then prints the terminal report described below. If an
existing file cannot be recognized as v1, stop non-zero or explain the blocker;
do not overwrite it and do not create an alternate register filename.

## Audit procedure

Work in this order. On a large repository, map the whole user-facing surface
before reading deeply into the riskiest paths.

### 1. Map what users touch

- Routes, pages, screens, and the order a new user meets them.
- Signup, authentication, first run, onboarding, required setup, and activation.
- Pricing, plan definitions, checkout, upgrades, trials, usage limits, and gates.
- Empty, loading, error, retry, permission, and recovery states.
- Core value actions and the path to a useful outcome.
- Retention loops: reminders, digests, notifications, saved work, and return use.
- Service touchpoints: support, handoffs, approvals, consent, and human review.

### 2. Read the narrative artifacts

Read `README.md`, `CLAUDE.md`, `AGENTS.md`, local product/marketing copy, and
recent local git subjects where available. Look for claims such as `simple`,
`obvious`, `instant`, `users can then`, or `people will`. Contradictions between
those claims and the implementation are especially valuable.

### 3. Hunt across the decision domains

For each surface ask: **what must be true about users for this to work as
built?** Cover the domains that the repository actually exposes:

| Domain | Typical encoded assumption |
| --- | --- |
| Activation | new users survive each required step and reach first value |
| Comprehension | users decode the product's language, choices, and next move |
| Value | the core action creates enough benefit to change behaviour |
| Pricing | the paywall, plan limit, trial, or price meets willingness to pay |
| Retention | reminders, saved state, or recurring work bring users back |
| Service experience | support, consent, approval, and handoff expectations hold |

Also inspect defaults, presets, roles, permissions, integrations, outbound
messages, silent catches, de-emphasized escape hatches, and the gap between a
promised flow and the one the code actually renders.

### 4. Draft a small, consequential register

Target 6-12 entries; five is enough for a very small repository. Fewer strong
entries beat an exhaustive list of generic observations. Order by severity:

- `high`: if false, activation, the core value loop, trust, or revenue breaks.
- `medium`: if false, meaningful friction, exclusion, or churn risk follows.
- `low`: a bounded improvement worth testing after the larger bets.

Every entry must pass all of these checks:

- The `Belief` names a cohort, what they do or understand, and the relevant
  product surface.
- The `Falsifiable question` is answerable yes/no and contains a number.
- The `Signal` names a measurable and its source. If the necessary event is
  absent, say `not currently instrumented` and name the real file where capture
  would be needed. A missing event is a measurement gap, never zero.
- The `Threshold` uses `at least <number> <unit>` or
  `at most <number> <unit>`.
- The `Verdict` is exactly `untested`; omit `Observed` from new drafts.
- `Provenance` includes at least one real repository-relative
  `file: path:line` reference. Use additional local artifact or commit receipts
  only when they were actually read.

## Frozen `ux-assumptions.md` v1 format

The filename and wire format are frozen for compatibility. Do not rename the
file or field names in this slice.

```markdown
# UX Assumptions

<!-- ux-assumptions v1 -->

> 2 beliefs · 2 untested · 0 holds · 0 refuted · 0 verified

## A-001 · New signups understand the first action without help (high)

- **Belief:** A new signup understands which action creates first value without reading documentation or contacting support.
- **Falsifiable question:** Do at least 40 % of new signups complete the first-value action within 1 day?
- **Signal:** Funnel `signup_completed -> first_value_completed` — not currently instrumented; would need a capture call in app/onboarding/page.tsx.
- **Threshold:** at least 40 %
- **Verdict:** untested
- **Provenance:**
  - file: app/onboarding/page.tsx:42 — the unexplained primary action
```

Format rules:

- Put `<!-- ux-assumptions v1 -->` before the first entry.
- Heading: `## A-00N · Title (high|medium|low)`. The separator is a middle dot
  with one space on each side. The title must not contain that separator.
- Bullets use `- **Key:** value`. Supported keys are `Belief`, `Falsifiable
  question`, `Signal`, `Threshold`, `Verdict`, `Observed`, `Note`, and
  `Provenance`.
- Threshold grammar is exact: `at least|at most <decimal number> <unit>`.
- Provenance items are indented and shaped as
  `  - kind: ref — optional note`. Valid kinds are `file`, `claude_md`,
  `commit`, `pr`, `session`, `transcript`, `cluster`, and `other`.
- Keep a blank line between each heading and its bullets and between entries.
- The summary blockquote is derived from the current entries and verdicts.

## Quality examples

### Gated pricing assumption

Strong:

```markdown
## A-002 · Free users reach the export gate after value is visible (high)

- **Belief:** Free users encounter the export paywall only after their saved work is valuable enough that upgrading feels cheaper than leaving.
- **Falsifiable question:** Of free users who open the export paywall, do at least 15 % upgrade within 7 days?
- **Signal:** Funnel `export_paywall_viewed -> checkout_completed` — not currently instrumented; would need capture calls in components/export-button.tsx and app/api/billing/webhook.ts.
- **Threshold:** at least 15 %
- **Verdict:** untested
- **Provenance:**
  - file: components/export-button.tsx:31 — the plan gate on export
  - file: app/pricing/page.tsx:58 — export is the paid-plan headline
```

Weak: `Users will upgrade to Pro.` It names no cohort, surface, gate placement,
or informative failure.

### Onboarding contradiction

Strong:

```markdown
## A-001 · Solo-founder signups survive a required teammate invite (high)

- **Belief:** A solo founder asked to invite a teammate at onboarding step 3 will continue rather than abandon signup.
- **Falsifiable question:** Do at least 70 % of signups who reach step 3 complete onboarding?
- **Signal:** Funnel `onboarding_step_viewed (step=3) -> onboarding_completed` — not currently instrumented; would need capture calls in app/onboarding/page.tsx.
- **Threshold:** at least 70 %
- **Verdict:** untested
- **Note:** AGENTS.md names solo founders as the primary user; step 3 assumes a team.
- **Provenance:**
  - file: app/onboarding/page.tsx:88 — the required invite step
  - claude_md: AGENTS.md — the solo-founder audience statement
```

Weak: `Onboarding may be confusing.` It is neither specific nor falsifiable.

### Empty-state comprehension

Strong:

```markdown
## A-004 · First-run users find project creation from a bare empty state (medium)

- **Belief:** A new user landing on an empty dashboard that says only `No projects yet` finds the navigation action unaided.
- **Falsifiable question:** Do at least 60 % of first sessions that reach the empty dashboard create a project in that session?
- **Signal:** Session funnel `empty_dashboard_viewed -> project_created` — not currently instrumented; would need capture calls in app/dashboard/page.tsx and app/projects/actions.ts.
- **Threshold:** at least 60 %
- **Verdict:** untested
- **Provenance:**
  - file: app/dashboard/page.tsx:24 — the empty state has no local action
```

Weak: `The dashboard needs a better CTA.` That is a design recommendation, not
an assumption about users.

## Safe re-runs

An existing register is client-owned product knowledge.

- If `ux-assumptions.md` is absent, create it with sequential ids from `A-001`.
- If it contains the v1 marker, preserve every existing entry's text and id,
  including notes, edits, `Observed`, and any ruled verdict. Append only
  genuinely new assumptions after the highest id ever present.
- Never recycle an id, renumber an entry, replace an existing assumption with a
  different one, or change an existing verdict.
- Do not re-add the same assumption in different words. A sharper version is a
  new proposal for the client to reconcile; do not silently rewrite their
  existing entry.
- Update only the derived summary count plus the appended sections.
- If the existing file lacks the v1 marker, has malformed entries, duplicate
  ids, or cannot be parsed without dropping content, stop. Do not overwrite it
  and do not create `ux-assumptions.new.md`.

## Direct-agent terminal report

After a successful direct-agent write, print a concise report in this shape:

```text
━━ Sightspool product-assumption audit ━━━━━━━━━━

9 untested product assumptions are now in ux-assumptions.md.

Highest-risk drafts:
  A-001 · Solo-founder signups survive a required teammate invite (high)
  A-002 · Free users reach the export gate after value is visible (high)
  A-003 · The promised two-minute setup survives six required steps (high)

Code can reveal the bet. Customer evidence is needed to answer it.
Sightspool received no repository content, telemetry, or account data. This
coding agent may process context under its provider's terms.

Optional next step: https://www.sightspool.com/for-coding-agents
```

Do not add a founding-beta pitch, signup request, MCP connection, SDK install,
analytics setup, or second Sightspool call to action.
