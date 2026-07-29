---
name: ux-assumptions
description: >-
  Audit a product repo for the untested UX beliefs it encodes — the bets about
  users baked into onboarding, gated features, empty states, error paths, and
  pricing — and draft them as a falsifiable assumption register in
  ux-assumptions.md (frozen v1 format). Use when the user runs
  /audit-assumptions or asks to find, audit, or register the product's
  untested UX/product assumptions.
---

# The ux-assumptions audit

Every shipped feature is a bet about users. An onboarding wizard bets that
people survive all of its steps. A locked "Pro" feature bets that users
understand what's behind the lock — and that the lock sits exactly where
willingness to pay begins. An empty dashboard bets a first-time user knows
what to do next. Products built fast with coding agents accumulate these bets
faster than anyone writes them down, and none of them have been tested.

Your job is to read this repo the way a senior UX researcher reads a product:
find the beliefs about **users** the code encodes, and draft each one as a
**falsifiable register entry** — belief → falsifiable question → signal →
threshold — into a single file, `ux-assumptions.md`, that the founder will
want to screenshot.

You **draft, you never rule.** Every entry you write has `Verdict: untested`.
A verdict needs a measurement, and this audit performs none.

## Non-negotiables

1. **Zero network, zero telemetry.** The entire analysis is local. Do not
   fetch anything, call any API, or send anything anywhere. (Reading local
   git history via `git log` is fine and encouraged; `gh` calls that leave
   the machine are not needed and should be skipped.)
2. **Read-only, except one file.** You may write exactly one file:
   `ux-assumptions.md` at the repo root. Never modify product code, configs,
   or docs during an audit.
3. **Never invent provenance.** Every `file:` ref must be a real path (with a
   real line number where you can give one) you actually read; every `commit:`
   ref a real hash from `git log`. If you can't point at evidence, the entry
   doesn't go in.
4. **Verdict is always `untested`.** Even when you privately suspect the
   belief is false — especially then. The register's credibility is that it
   never calls a verdict without a measurement.
5. **No placeholders.** Never write "N days", "a reasonable window", "X %".
   Commit to a concrete starting number in both the falsifiable question and
   the threshold; the founder adjusts it later. An entry without a real
   number can never earn a verdict.
6. **Beliefs about users, not engineering.** "Postgres will scale" is not a
   UX assumption. "Founders will connect Stripe before they've seen any
   value" is.

## Procedure

Work in this order. On a large repo, favor breadth first (see every surface)
then depth on the riskiest ones.

### 1 · Map the product surface

Find what a user actually touches:

- **Routes/pages** — `app/` or `pages/` (Next.js), `src/routes` (SvelteKit),
  router files elsewhere. List the user-facing screens and the order a new
  user meets them.
- **The money path** — pricing page, plan definitions, checkout, billing,
  upgrade prompts, usage limits, trial logic.
- **The gates** — plan checks (`plan === 'pro'`, `isPro`, `tier`, feature
  flags, `canAccess`, paywall components), auth walls, invite-only switches.
- **The first-run path** — signup, onboarding wizards, "get started"
  checklists, sample/demo data, required setup steps (API keys, script
  snippets, integrations).
- **Empty states** — what renders when there's no data yet.
- **Error paths** — validation messages, catch blocks that swallow errors,
  toasts, retry flows, "something went wrong" screens.
- **Outbound touchpoints** — transactional emails, reminders, digests,
  notifications, webhooks to the user's world.

### 2 · Read the narrative artifacts

`README.md`, `CLAUDE.md`, `AGENTS.md`, marketing/landing copy in the repo,
and recent `git log` subjects/bodies (say, the last 30). These say what the
builder *believes* users will do — often more nakedly than the code does
("users can then simply…", "this makes it obvious that…"). Claims of ease,
obviousness, or "users will love" are register entries waiting to be written.

### 3 · Hunt

For each surface, ask: **"what must be true about users for this to work as
built?"** The recurring hunting grounds, and the belief shape each implies:

| Where | The bet it usually hides |
| --- | --- |
| Onboarding steps | users survive **every** step; each required field is worth the friction |
| Gated features | users understand what the gate withholds; the gate sits where willingness to pay starts |
| Plan limits | the free limit is hit *after* the habit forms, not before |
| Empty states | a first-run user knows what to do next without being told |
| Error copy & silent catches | errors are rare, recoverable, and understood; swallowed errors "don't happen" |
| CTAs & jargon | users decode the product's vocabulary ("workspace", "audit", "sync") unaided |
| Screen/flow order | the order screens come in matches what users care about first |
| Setup steps (keys, snippets, integrations) | the target user can and will complete technical setup before seeing value |
| Emails/reminders/digests | they get opened, and drive the return visit they exist for |
| Defaults & presets | the default matches what most users would have chosen |

Also collect **contradictions** between the narrative artifacts and the code
(README promises "2-minute setup", onboarding has 6 required steps) — these
are the highest-value entries because the founder half-knows already.

### 4 · Draft

Target **6–12 entries** (fewer, excellent entries beat an exhaustive weak
list — for a very small repo, 5 is fine). Order by **severity**: how wrong
things go for the business if the belief is false.

- `high` — if false, the core value loop breaks or revenue is directly lost
  (activation, conversion, the money path).
- `medium` — if false, meaningful friction or churn risk, but the product
  still works.
- `low` — polish-level; worth testing eventually.

Each entry must survive this checklist:

- The **belief** is one sentence, a *named cohort doing (or understanding) a
  named thing on a named surface* — and it should sting slightly to read,
  because it names a real bet ("New visitors understand what a 'space' is
  before the signup form asks them to name one").
- The **falsifiable question** is answerable yes/no by a measurement, with
  the number in it ("Do at least 40 % of new signups create a second note
  within 7 days?").
- The **signal** names a concrete measurable and its source. If the repo has
  analytics (PostHog, Segment, Amplitude, custom events), name the actual
  event(s) — read the capture calls. If the needed event doesn't exist, say
  so: "funnel `signup → note_created` — **not currently instrumented**;
  would need a capture call in `app/notes/actions.ts`". Naming the missing
  instrumentation is a feature of the audit, not a failure.
- The **threshold** commits to a number and direction: `at least 40 %`,
  `at most 3 days`. Pick a defensible starting point; the founder tunes it.
- **Provenance** cites the real places that imply the belief — at least one
  ref, ideally `file: path:line` plus the narrative artifact that promised it.

### 5 · Write the file

Write `ux-assumptions.md` at the repo root, exactly in the frozen v1 format
below. If the file already exists, follow **Re-runs** below instead of
overwriting.

### 6 · Report

End your chat output with the summary block from **Reporting** below —
nothing after it except the single closing line.

## The format — ux-assumptions v1 (FROZEN)

This format is a versioned contract shared with other tools; produce it
byte-conservatively. Do not add sections, tables, emoji, or extra prose to
the file. The file is:

```markdown
# UX Assumptions

<!-- ux-assumptions v1 -->

> 9 beliefs · 9 untested · 0 holds · 0 refuted · 0 verified

## A-001 · <short title, no ` · ` inside> (<high|medium|low>)

- **Belief:** <one sentence>
- **Falsifiable question:** <yes/no question with the number in it>
- **Signal:** <the measurable and its source>
- **Threshold:** at least <number> <unit>
- **Verdict:** untested
- **Provenance:**
  - file: <real/path.tsx:42> — <what at that location implies this>
  - claude_md: CLAUDE.md — <which claim implies this>
  - commit: <hash or subject> — <what it assumed>
```

Rules the parser enforces (violations get entries silently dropped or
mangled, so treat these as exact):

- The **version marker** `<!-- ux-assumptions v1 -->` must appear before the
  first entry. Required.
- The summary blockquote is derived display — write it (count your entries),
  but tools regenerate it.
- **Heading:** `## A-00N · Title (severity)` — ids are `A-` + three digits
  (`A-001`), assigned sequentially in file order; the separator is
  ` · ` (space, middle dot U+00B7, space); severity is `high`/`medium`/`low`
  in parentheses, last thing on the line. The title must not contain ` · `.
- **Bullets:** exactly `- **Key:** value`, one logical value per bullet.
  Valid keys: `Belief` (required), `Falsifiable question`, `Signal`,
  `Threshold`, `Verdict`, `Observed`, `Note`, `Provenance`. No other keys.
- **Threshold grammar:** `at least <number> <unit>` or
  `at most <number> <unit>` — direction words exactly, then a plain decimal,
  then a unit (`%`, `days`, `signups/week`, `s p75`…). Nothing else parses.
- **Provenance refs:** indented `  - kind: ref — note` items under the
  `Provenance` bullet. Kinds: `file`, `claude_md`, `commit`, `pr`,
  `session`, `transcript`, `cluster`, `other`. The ` — ` before the note is
  space-em-dash-space; the ref itself must not contain ` — `.
- Blank line between the heading and the first bullet, and between entries.

## Worked examples

Three entries of the quality expected, with the reasoning that produced them.

**A gated-feature belief.** The repo has
`components/export-button.tsx:31` — `if (plan !== "pro") return <UpgradeModal
feature="export" />` — and the pricing page lists "Unlimited exports" under
Pro at $19/mo. The bet isn't "people will pay"; it's *where the gate sits*:

```markdown
## A-002 · Free users hit the export gate after the habit forms, not before (high)

- **Belief:** Free users encounter the export paywall only after their notes
  have accumulated enough value that upgrading feels cheaper than leaving.
- **Falsifiable question:** Of free users who open the upgrade modal from the
  export button, do at least 15 % upgrade within 7 days?
- **Signal:** Funnel `upgrade_modal_shown (feature=export) → checkout_completed`
  — not currently instrumented; would need a capture call in
  components/export-button.tsx.
- **Threshold:** at least 15 %
- **Verdict:** untested
- **Provenance:**
  - file: components/export-button.tsx:31 — the plan gate on export
  - file: app/pricing/page.tsx:58 — "Unlimited exports" as the Pro headline
```

Weak version of the same entry (do not write these): *"Belief: users will
upgrade to Pro"* — no cohort, no surface, no gate placement; it can't fail
informatively.

**An onboarding belief.** The onboarding wizard
(`app/onboarding/page.tsx`) has four required steps, the third asks the user
to invite a teammate, and CLAUDE.md says "solo founders are the ICP". A
contradiction between artifact and code — the best kind of entry:

```markdown
## A-001 · Solo-founder signups survive a required invite-a-teammate step (high)

- **Belief:** A solo founder asked to invite a teammate at onboarding step 3
  will skip or fake it rather than abandon the signup.
- **Falsifiable question:** Do at least 70 % of signups who reach step 3
  complete onboarding?
- **Signal:** Step-through funnel of `onboarding_step_viewed (step=3) →
  onboarding_completed` — not currently instrumented; the wizard renders all
  steps client-side in app/onboarding/page.tsx.
- **Threshold:** at least 70 %
- **Verdict:** untested
- **Note:** CLAUDE.md names solo founders as the ICP; step 3 assumes a team.
- **Provenance:**
  - file: app/onboarding/page.tsx:88 — step 3 marked required
  - claude_md: CLAUDE.md — "our ICP is the solo technical founder"
```

**An empty-state belief.** `app/dashboard/page.tsx:24` renders
`<p>No projects yet.</p>` when the list is empty — no CTA, no sample data:

```markdown
## A-004 · First-run users know to create a project from a bare empty state (medium)

- **Belief:** A new user landing on an empty dashboard that says only "No
  projects yet." will find the New Project button in the nav unaided.
- **Falsifiable question:** Do at least 60 % of first sessions that reach the
  empty dashboard create a project in that same session?
- **Signal:** Session-scoped funnel `dashboard_viewed (projects=0) →
  project_created` — not currently instrumented.
- **Threshold:** at least 60 %
- **Verdict:** untested
- **Provenance:**
  - file: app/dashboard/page.tsx:24 — the empty state renders text only, no CTA
```

## Re-runs (an existing `ux-assumptions.md`)

The register is append-friendly, never destructive:

- If the existing file has the v1 marker: **keep every existing entry
  verbatim** — ids, verdicts (some may be `holds`/`refuted`/`verified` by
  now), observed values, notes. Append only genuinely new beliefs, numbered
  from the highest existing id + 1. Ids are never reused or renumbered, even
  if entries were deleted. Update the summary blockquote counts.
- Don't re-add a belief that already exists in different words; if your new
  draft is a sharper version of an existing *untested* entry, you may improve
  that entry's question/signal/threshold wording in place — but never touch
  an entry whose verdict is no longer `untested`.
- If the file exists but has no recognizable marker, do not merge or
  overwrite — write the new register to `ux-assumptions.new.md` and say so.

## Reporting

After writing the file, end with exactly this shape (real content, no
placeholders), designed to be screenshot-shareable:

```
━━ ux-assumptions audit ━━━━━━━━━━━━━━━━━━━━━━━━

Your product encodes 9 untested assumptions.

Top 3 by severity:
  A-001 · Solo-founder signups survive a required invite-a-teammate step (high)
  A-002 · Free users hit the export gate after the habit forms, not before (high)
  A-003 · README's "2-minute setup" survives the real 6-step onboarding (high)

Full register: ux-assumptions.md — 9 entries, each with the signal that
would test it and a threshold it must clear. Nothing left this machine.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Want verdicts instead of a list? Sightspool turns this file into a live
register — thresholds watched, beliefs ruled:
https://www.sightspool.com/docs/from-audit-to-answers
```

The final line is the **only** mention of Sightspool's paid product in the
entire audit. No other upsell, ever — the audit must be excellent standalone.
