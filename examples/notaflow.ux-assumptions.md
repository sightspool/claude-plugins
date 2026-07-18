# UX Assumptions

<!-- ux-assumptions v1 -->

> 9 beliefs · 9 untested · 0 holds · 0 refuted · 0 verified

## A-001 · Solo-PM signups survive the required invite-a-teammate step (high)

- **Belief:** A solo product manager — the named ICP — forced to invite a teammate at onboarding step 3 will invite someone (or fake an email) rather than abandon the signup.
- **Falsifiable question:** Do at least 70 % of signups who reach the invite step complete onboarding?
- **Signal:** Step-through funnel `onboarding step 3 viewed → onboarding finished` — not currently instrumented; steps are client-side state in app/onboarding/page.tsx (no route change per step), so PostHog's route-change pageviews (lib/analytics.ts) can't see it. Would need per-step `posthog.capture` calls in app/onboarding/page.tsx.
- **Threshold:** at least 70 %
- **Verdict:** untested
- **Note:** CLAUDE.md names solo PMs who "bounce at any friction" as the ICP; the skip button was deliberately commented out as an activation experiment with no measurement wired up.
- **Provenance:**
  - file: app/onboarding/page.tsx:166 — the "Skip for now" button commented out; invite is required to proceed
  - claude_md: CLAUDE.md — "solo product managers at startups. That's the ICP: they hate setup and will bounce at any friction"
  - commit: 3e5b35d — "make teammate invite required in onboarding (activation experiment)"

## A-002 · The 2-minute-setup promise survives the real four-step onboarding (high)

- **Belief:** A new signup gets from magic-link click through workspace naming, a Google OAuth grant, a mandatory teammate invite, and the first-note step to the dashboard inside the 2 minutes promised on every marketing surface.
- **Falsifiable question:** Do at least 50 % of new signups reach the dashboard within 2 minutes of landing on /onboarding?
- **Signal:** Time between `$pageview` on /onboarding and `$pageview` on /dashboard per new user (PostHog route-change pageviews exist in lib/analytics.ts) — coarse version measurable today; per-step timing not instrumented.
- **Threshold:** at least 50 %
- **Verdict:** untested
- **Note:** The promise is repo-wide doctrine ("keep any new flow inside that budget") but the budget itself has never been measured against the flow as built.
- **Provenance:**
  - file: app/page.tsx:46 — "Set up in 2 minutes" as the hero eyebrow
  - file: app/signup/page.tsx:31 — "2-minute setup. 10 free notes. No credit card."
  - claude_md: CLAUDE.md — "Onboarding is frictionless — 2 minutes from magic link to first note"
  - commit: a039c7c — "init: notaflow — next 15 scaffold, landing page, the 2-minute pitch"

## A-003 · New users grant Google Calendar access before seeing any value (high)

- **Belief:** A brand-new user who has seen zero product value will grant a Google OAuth calendar scope at onboarding step 2, where the flow hard-blocks until they do.
- **Falsifiable question:** Do at least 80 % of users who reach the calendar step complete the OAuth grant?
- **Signal:** OAuth-grant completion rate at onboarding step 2 — not currently instrumented, and structurally invisible as built: startCalendarSync resolves when the popup closes regardless of outcome, so a cancelled grant still renders "Calendar connected." Would need a real success signal from the OAuth callback plus a capture call in app/onboarding/page.tsx.
- **Threshold:** at least 80 %
- **Verdict:** untested
- **Note:** Because popup-close is treated as success, users who cancel proceed believing they're connected — abandonment and false-connects are currently indistinguishable from success.
- **Provenance:**
  - file: app/onboarding/page.tsx:132 — "Calendar is the whole product … so this step is required to proceed"
  - file: lib/calendar-sync.ts:35 — the promise resolves on popup close, success or not
  - commit: 9dc7c86 — "onboarding wizard — calendar connect required, cuts empty-workspace churn"

## A-004 · Free users pay for AI summaries they have never once seen (high)

- **Belief:** A free user who has only ever seen the UpgradePrompt where a summary would be will pay $15/mo for a feature the product deliberately never demonstrates — no trial, no sample, no free credits.
- **Falsifiable question:** Do at least 5 % of free users shown the AI-summary upgrade prompt start a checkout within 14 days?
- **Signal:** Funnel `upgrade prompt shown (feature=ai-summary) → POST /api/checkout → checkout completed` — not currently instrumented; would need capture calls in components/upgrade-prompt.tsx and app/api/checkout/route.ts, joined to Stripe checkout completions.
- **Threshold:** at least 5 %
- **Verdict:** untested
- **Note:** The onboarding first-note step invites users to "paste a transcript to try the AI" — a promise the hard gate then refuses to keep for free users.
- **Provenance:**
  - file: lib/plan.ts:14 — "AI summaries are the money feature — Pro only, no trial credits"
  - file: app/notes/[id]/page.tsx:11 — the plan gate swaps the summary for UpgradePrompt
  - claude_md: CLAUDE.md — "They stay hard-gated behind Pro … No free samples."
  - commit: 9055778 — "gate AI summaries behind Pro — this is the money feature"

## A-005 · New Pro buyers tolerate a hand-flipped plan flag after paying (high)

- **Belief:** A PM who just paid via Stripe checkout will land back on their note, still see the "Unlock with Pro" paywall, and wait without churning or writing support while a human flips profiles.plan from the Stripe dashboard.
- **Falsifiable question:** Do at least 95 % of completed checkouts have plan set to pro within 60 minutes?
- **Signal:** Lag between Stripe `checkout.session.completed` and the manual `profiles.plan` update in Supabase — measurable today by joining Stripe dashboard timestamps to the profiles table; no webhook exists (the checkout route's TODO).
- **Threshold:** at least 95 %
- **Verdict:** untested
- **Note:** The failure mode is the worst possible moment — the seconds immediately after paying — hitting the exact paywall the user just paid to remove.
- **Provenance:**
  - file: app/api/checkout/route.ts:29 — "For launch we flip it by hand from the Stripe dashboard email"
  - claude_md: CLAUDE.md — "the plan flag on profiles is flipped manually after purchase until the webhook lands"

## A-006 · The 10-note free limit lands after the habit forms, not before (medium)

- **Belief:** A free PM whose calendar auto-records every meeting reaches the 10-note cap only after Notaflow has become a habit, so the cap converts instead of ejecting them mid-trial-week.
- **Falsifiable question:** Is the median time for an active free user to record their 10th note at least 14 days?
- **Signal:** Per-owner `notes.created_at` distribution in Supabase — queryable today; the limit-hit-to-upgrade funnel is not instrumented.
- **Threshold:** at least 14 days
- **Verdict:** untested
- **Note:** As built the cap is also unenforced — canCreateNote and the "note-limit" UpgradePrompt copy exist but nothing calls them, so a PM with daily meetings could burn through 10 notes in two workdays or sail past the limit unaware.
- **Provenance:**
  - file: lib/plan.ts:3 — FREE_NOTE_LIMIT = 10
  - file: components/upgrade-prompt.tsx:12 — "note-limit" copy exists but is never rendered
  - file: app/page.tsx:69 — "Free plan includes 10 notes. Upgrade any time."

## A-007 · First-run users trust an empty dashboard and come back (medium)

- **Belief:** A new user who lands on a dashboard saying only "No notes yet." will trust that their next meeting gets recorded automatically and return afterwards, rather than concluding the product is broken.
- **Falsifiable question:** Do at least 50 % of users whose first dashboard view shows zero notes return within 7 days?
- **Signal:** Retention cohort `first /dashboard $pageview with empty notes list → any $pageview within 7 days` — pageviews exist (lib/analytics.ts) but the empty-state condition is not captured; would need a property on the dashboard pageview in app/dashboard/page.tsx.
- **Threshold:** at least 50 %
- **Verdict:** untested
- **Note:** The empty state has no CTA, no upcoming-meeting preview, and calendar failures are swallowed (fetchUpcomingEvents returns [] on any error) — a broken sync and a working one look identical to the user.
- **Provenance:**
  - file: app/dashboard/page.tsx:38 — the empty state is the bare text "No notes yet."
  - file: lib/calendar-sync.ts:81 — "Token expired, quota, offline, whatever — don't block the UI over it."
  - file: app/onboarding/page.tsx:181 — onboarding promises "Your next calendar event will be recorded automatically"

## A-008 · The default-on Monday digest re-engages instead of annoying (medium)

- **Belief:** Users who never chose the weekly digest — it defaults on for everyone — open it and click back into Notaflow, rather than unsubscribing or marking it spam.
- **Falsifiable question:** Do at least 20 % of digest recipients click through to the app within 7 days of a send?
- **Signal:** Digest email open/click-through joined to app pageviews — not currently instrumented; no email-send or click tracking exists in the repo, and `digest_opt_in` toggles are not captured.
- **Threshold:** at least 20 %
- **Verdict:** untested
- **Note:** The pricing page sells the weekly digest as Pro-only ("✗ Weekly digest" on Free) while CLAUDE.md says it defaults on for every user — the code and the pricing promise disagree about who gets the main re-engagement loop.
- **Provenance:**
  - file: app/settings/page.tsx:11 — "on for everyone by default … most users would never find the toggle"
  - file: app/pricing/page.tsx:73 — the Free column lists the weekly digest as excluded
  - claude_md: CLAUDE.md — "The weekly digest email defaults ON for every user … Don't change the default."
  - commit: fe3f141 — "weekly digest email default-on + posthog pageviews"

## A-009 · Magic-link-only auth does not strand signups in their inbox (medium)

- **Belief:** A PM who typed their email on /signup will switch to their inbox, find the magic link past corporate spam filtering, and open it on the same device — with no password fallback if any of that fails.
- **Falsifiable question:** Do at least 80 % of magic links requested on /signup produce a signed-in /onboarding visit within 15 minutes?
- **Signal:** Funnel `$pageview /signup → $pageview /onboarding` per user within 15 minutes — approximable today from PostHog route-change pageviews (lib/analytics.ts); exact link-click data lives in Supabase auth logs, not instrumented in-app.
- **Threshold:** at least 80 %
- **Verdict:** untested
- **Note:** The sent-state copy asks users to "Open it on this device" — cross-device opens land the session in the wrong browser, and the ICP's work inboxes are the most aggressively filtered kind.
- **Provenance:**
  - file: app/signup/page.tsx:36 — "Open it on this device and we'll drop you straight into onboarding."
  - file: lib/supabase.ts:49 — signInWithOtp is the only auth path; no password option exists
  - commit: 6958481 — "magic-link auth (supabase otp) + dashboard notes list"
