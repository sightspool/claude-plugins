# UX Assumptions

<!-- ux-assumptions v1 -->

> 9 beliefs · 9 untested · 0 holds · 0 refuted · 0 verified

## A-001 · The "60-second install" survives a deploy-to-production onboarding step (high)

- **Belief:** An indie dev mid-signup will paste the snippet, deploy their
  site, and wait for a widget ping before ever seeing the dashboard, because
  the install really takes 60 seconds.
- **Falsifiable question:** Do at least 40 % of newly created projects get a
  verified widget ping within 24 hours of creation?
- **Signal:** Funnel `project created → widget_verified` — `widget_verified`
  is already captured (app/onboarding/page.tsx:40 via lib/track.ts), but the
  denominator isn't: there is no `project_created` event; would need a capture
  call in the create handler in app/onboarding/page.tsx.
- **Threshold:** at least 40 %
- **Verdict:** untested
- **Note:** The install promise assumes the user can deploy to production
  mid-signup; the escape hatch ("I'll do this later") is a tiny gray text link.
- **Provenance:**
  - file: app/onboarding/page.tsx:86 — "This is the whole install — 60 seconds, promise."
  - file: app/onboarding/page.tsx:120 — the skip path is de-emphasized text-only
  - file: README.md:11 — the "60-second install" headline
  - file: app/page.tsx:47 — "Install in 60 seconds — really."
  - commit: 89d4379 — "widget verify step in onboarding — no value until installed"

## A-002 · The board footer is a growth loop, but it isn't even a link (high)

- **Belief:** Visitors to a customer's public feedback board notice the
  "Powered by ShipDeck" footer and click through to become customers — the
  entire self-serve growth loop rests on that footer.
- **Falsifiable question:** Does the public-board footer drive at least 5
  signups/week once it actually links to shipdeck.dev?
- **Signal:** UTM-tagged footer click → signup — not currently instrumented,
  and the footer in app/[project]/board/page.tsx renders plain text with no
  anchor tag at all, so today the click-through rate is structurally 0.
- **Threshold:** at least 5 signups/week
- **Verdict:** untested
- **Note:** AGENTS.md claims boards "carry a 'Powered by ShipDeck' footer that
  links back to us"; the code contradicts it — the footer has no link.
- **Provenance:**
  - file: app/[project]/board/page.tsx:92 — the footer is a plain <footer>, no <a>
  - claude_md: AGENTS.md — "every board is a billboard … a footer that links back to us"
  - commit: 382c729 — "public boards by default (growth loop)"

## A-003 · A customer's end users will sign in with GitHub just to upvote (high)

- **Belief:** An end user of a customer's product who clicks upvote on a
  feedback board will complete GitHub OAuth rather than bounce — even though
  they are the customer's users, not necessarily developers with GitHub
  accounts.
- **Falsifiable question:** Of signed-out board visitors who click an upvote
  button, do at least 30 % complete GitHub sign-in and land their vote in the
  same session?
- **Signal:** Funnel `upvote_clicked (signed_out) → upvote_recorded` — not
  currently instrumented; would need capture calls in
  components/upvote-button.tsx (lib/track.ts only knows two events today).
- **Threshold:** at least 30 %
- **Verdict:** untested
- **Note:** The wall was added for spam control; the untested half is what it
  costs in lost votes — and votes are what makes a board look alive (A-002).
- **Provenance:**
  - file: components/upvote-button.tsx:20 — signed-out click redirects straight to signIn("github")
  - claude_md: AGENTS.md — "every voter is a potential customer"
  - commit: 94c92ab — "github login wall on upvotes — kills spam"

## A-004 · Branding removal alone is worth $9/mo to free users (high)

- **Belief:** Free users with a live widget value removing "Powered by
  ShipDeck" at $9/mo — the paywall sits exactly where willingness to pay
  begins, since branding removal is the only thing Pro changes for a
  one-project user.
- **Falsifiable question:** Do at least 3 % of free accounts with a verified
  widget upgrade to Pro within 30 days of verification?
- **Signal:** Cohort `widget_verified → checkout completed` — the upgrade path
  is not instrumented: no event on the banner click in
  components/upgrade-banner.tsx and no checkout event anywhere in lib/track.ts.
- **Threshold:** at least 3 %
- **Verdict:** untested
- **Note:** The banner is deliberately non-dismissible; if the price point is
  wrong, that's a permanent irritation with no conversion to show for it.
- **Provenance:**
  - file: lib/plan.ts:5 — "Branding removal IS the upgrade — everything else is the same product."
  - file: components/upgrade-banner.tsx:5 — "Deliberately NOT dismissible … the conversion moment"
  - claude_md: AGENTS.md — "The conversion moment is removing our branding"
  - commit: f59ece8 — "pro branding removal + upgrade banner"

## A-005 · Users who click "I'll do this later" come back and install (medium)

- **Belief:** A signup who skips widget install lands on a dashboard whose
  main state is a "Waiting for your first widget ping…" box, and that box plus
  the pasted snippet is enough to bring them back to finish the install.
- **Falsifiable question:** Of projects still unverified 24 hours after
  creation, do at least 25 % reach `widget_verified` within 14 days?
- **Signal:** `widgetVerifiedAt` vs `createdAt` on the project row
  (lib/projects.ts) — queryable from the database today; no event
  distinguishes the late-install cohort from the onboarding-time one.
- **Threshold:** at least 25 %
- **Verdict:** untested
- **Provenance:**
  - file: app/dashboard/page.tsx:32 — "Waiting for your first widget ping…" as the primary empty state
  - file: lib/projects.ts:63 — markWidgetVerified stamps the timestamp that would measure this

## A-006 · Every target signup has, and will use, a GitHub account (medium)

- **Belief:** ShipDeck's would-be customers all have GitHub accounts and are
  comfortable using GitHub OAuth as the only way in, so a GitHub-only signup
  loses effectively nobody.
- **Falsifiable question:** Do at least 85 % of visitors who click "Continue
  with GitHub" complete OAuth and reach onboarding?
- **Signal:** Funnel `signup page viewed → OAuth callback succeeded →
  onboarding viewed` — not currently instrumented; no page-view or auth events
  exist in lib/track.ts.
- **Threshold:** at least 85 %
- **Verdict:** untested
- **Provenance:**
  - file: app/signup/page.tsx:5 — "GitHub-only on purpose: our users all have GitHub accounts"
  - claude_md: AGENTS.md — "Don't add an email/password auth path. GitHub-only is a feature."

## A-007 · Founders are fine with their feedback board being public by default (medium)

- **Belief:** An indie dev whose board is made public by default — without
  being asked, told, or shown a visibility choice during onboarding — will
  welcome that rather than feel exposed by publicly visible complaints and
  half-baked ideas.
- **Falsifiable question:** Do at most 10 % of projects active at 60 days get
  switched to private or generate a privacy complaint?
- **Signal:** Share of projects with `visibility = 'private'` over time
  (lib/projects.ts `visibility` column) plus support/Discord privacy
  complaints — queryable from the database; no UI event exists (no visibility
  setting appears anywhere in the app's pages).
- **Threshold:** at most 10 %
- **Verdict:** untested
- **Provenance:**
  - file: lib/projects.ts:35 — "Public by default — every board is a billboard."
  - claude_md: AGENTS.md — "Don't make boards private by default."
  - commit: 382c729 — "public boards by default (growth loop)"

## A-008 · Subscribers tolerate per-post emails plus a Monday digest of the same posts (medium)

- **Belief:** A board subscriber who gets an immediate email for every post
  (the composer's notify checkbox defaults ON) and then a Monday digest
  repeating those same posts will stay subscribed rather than churn.
- **Falsifiable question:** Is the unsubscribe rate across notification and
  digest sends at most 1 % per send?
- **Signal:** Unsubscribes per send via the `?unsub=1` link (lib/digest.ts)
  and Resend delivery data — not currently instrumented; no unsubscribe event
  or open tracking exists.
- **Threshold:** at most 1 %
- **Verdict:** untested
- **Provenance:**
  - file: app/changelog/new/page.tsx:15 — "default ON: a post nobody hears about may as well not exist"
  - file: lib/digest.ts:37 — the weekly rollup goes out "even if each post already notified them individually"

## A-009 · The REST API has demand beyond the one Discord user it was built for (low)

- **Belief:** Publishing changelog posts from a deploy pipeline is a real
  recurring need among ShipDeck users, not a feature built for a single power
  user who asked.
- **Falsifiable question:** Do at least 5 distinct accounts create an API key
  within 60 days?
- **Signal:** Count of distinct accounts with at least one API key record
  (the `/api/keys` store behind app/settings/api/page.tsx) — queryable from
  the database; no `api_key_created` event exists.
- **Threshold:** at least 5 accounts
- **Verdict:** untested
- **Provenance:**
  - file: app/settings/api/page.tsx:7 — "we built it for a power user who asked in Discord"
  - commit: 4b7b08c — "changelog composer + subscriber emails, rest api keys, agent notes"
