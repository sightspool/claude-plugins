# UX Assumptions

<!-- ux-assumptions v1 -->

> 9 beliefs · 9 untested · 0 holds · 0 refuted · 0 verified

## A-001 · Gym clients create a TrainerLoop account just to confirm a booking (high)

- **Belief:** A trainer's client — less technical than the trainer, per CLAUDE.md — who has already picked a slot on the public booking page will create a TrainerLoop account to confirm it, instead of closing the tab and texting the trainer like they always have.
- **Falsifiable question:** Do at least 60 % of invited clients create their account within 7 days of the invite?
- **Signal:** DB ratio of `Client.invitedAt → activatedAt` within 7 days (both columns exist in prisma/schema.prisma) — derivable with a query today. Abandonment on the booking page's 401 path is not instrumented at all; note that path redirects the client to `/signup`, which is the trainer trial page that asks for a card.
- **Threshold:** at least 60 %
- **Verdict:** untested
- **Note:** CLAUDE.md says clients "just want to show up and train"; the confirm step asks them to adopt software first.
- **Provenance:**
  - file: app/book/[trainerId]/booking-slots.tsx:48 — an unauthenticated booking attempt is redirected to the trainer signup page (card element included)
  - file: app/book/[trainerId]/page.tsx:43 — "Sign in to your TrainerLoop account to confirm the booking."
  - file: lib/emails.ts:29 — the invite email promises "It takes about a minute."
  - file: prisma/schema.prisma:46 — activatedAt exists precisely because activation is a separate, uncertain step
  - claude_md: CLAUDE.md — "Their clients skew even less technical (they just want to show up and train)."
  - commit: 7339c06 — client invites + public booking link, built on "clients book themselves"

## A-002 · Not-tech-savvy trainers hand over a card before seeing any value (high)

- **Belief:** An independent trainer described as not tech-savvy will enter their credit card on the very first screen, before importing a single client or seeing the booking link work.
- **Falsifiable question:** Do at least 25 % of visitors who start the signup form complete it with a valid card?
- **Signal:** Funnel `signup_viewed → signup_completed` — not currently instrumented (the repo has no analytics of any kind); completions are countable as Trainer rows, but form views and starts are captured nowhere.
- **Threshold:** at least 25 %
- **Verdict:** untested
- **Note:** README frames card-upfront as cutting tire-kickers; nothing measures how many serious trainers it also cuts.
- **Provenance:**
  - file: app/signup/page.tsx:142 — "Card required so we can flip you on seamlessly if you love it."
  - file: README.md:51 — trial is card-upfront because "conversion is cleaner"
  - claude_md: CLAUDE.md — ICP is "independent trainers, 30–60 clients, not tech-savvy"
  - commit: b25690e — card-upfront trial added to cut tire-kickers

## A-003 · A half-hidden 50 % no-show fee doesn't burn the client relationship (high)

- **Belief:** A client charged 50 % of the session rate for a no-show — a policy that is on by default and shown only behind a collapsed "Booking policy" disclosure on the booking page — pays it without disputing the charge or quitting the trainer.
- **Falsifiable question:** Of clients charged a no-show fee, do at least 60 % book another session within 30 days?
- **Signal:** DB — `Session.noShowFeeChargedAt` followed by a later Session for the same client (both in prisma/schema.prisma); Stripe disputes are visible only in the Stripe dashboard and are not ingested by the webhook handler.
- **Threshold:** at least 60 %
- **Verdict:** untested
- **Note:** The fee exists to protect trainer revenue; if it drives clients away, it costs the trainer the whole client instead of one session.
- **Provenance:**
  - file: prisma/schema.prisma:23 — noShowFeeEnabled defaults to true, noShowFeePct to 50
  - file: app/book/[trainerId]/page.tsx:51 — the policy is rendered inside a collapsed details element, "tucked away so the page stays friendly"
  - file: app/settings/policies/page.tsx:49 — "On by default. You can switch it off, but most trainers keep it."
  - commit: de0b959 — no-show fee made default-on because trainers kept forgetting to enable it

## A-004 · The first client self-booking happens inside the 14-day trial (high)

- **Belief:** A new trainer reaches the product's aha moment — a client books themselves through the public link — before day 15, when the card saved at signup is charged.
- **Falsifiable question:** Do at least 50 % of new trainers get at least 1 client-initiated booking within their 14-day trial?
- **Signal:** Sessions created via `/api/book` joined to `Trainer.createdAt` — Session has no booked-via column, so this is only approximable through `Client.source = "booking"`; a booking-channel column or event would be needed to measure it properly.
- **Threshold:** at least 50 %
- **Verdict:** untested
- **Note:** The trial-to-paid bet depends on the client-side loop (A-001) closing at least once per trainer within 14 days.
- **Provenance:**
  - file: app/signup/page.tsx:131 — "Solo plan ($29/mo) starts on day 15 unless you cancel."
  - file: prisma/schema.prisma:65 — Session.status exists, but nothing records whether a session came from the booking link or the trainer's own schedule modal
  - claude_md: CLAUDE.md — "clients book themselves, trainers never data-enter" is named the core principle

## A-005 · The Solo cap at 25 bites after the habit forms, not during it (high)

- **Belief:** A Solo trainer with the ICP's 30–60 clients hits the 25-active-client cap only once TrainerLoop is already indispensable, and responds by upgrading to Studio rather than trimming the roster or leaving.
- **Falsifiable question:** Of Solo trainers who hit the 25-active-client cap, do at least 40 % upgrade to Studio within 14 days?
- **Signal:** Cap-hit events from `canAddClient` in lib/plan.ts — not currently instrumented (the function silently returns false); plan changes land via the Stripe webhook onto `Trainer.plan`, but no history of the transition or its timing is kept.
- **Threshold:** at least 40 %
- **Verdict:** untested
- **Note:** CLAUDE.md's ICP floor (30 clients) already exceeds the Solo cap; the 30-day "active" window in lib/plan.ts is doing all the work of deferring the collision.
- **Provenance:**
  - file: lib/plan.ts:20 — maxActiveClients: 25 on the Solo plan
  - file: lib/plan.ts:31 — the 30-day active window that decides when the cap is felt
  - claude_md: CLAUDE.md — ICP is trainers with "30–60 clients"
  - file: README.md:17 — Solo $29/mo with 25 active clients is the entry plan

## A-006 · Client phone numbers show up on their own (medium)

- **Belief:** Trainers' imported spreadsheets and booking flows supply a phone number for most clients even though every phone field in the product is optional — so the SMS reminders the landing page leads with actually reach the roster.
- **Falsifiable question:** Do at least 80 % of client rows have a phone number 30 days after the roster is imported?
- **Signal:** DB share of `Client.phone` non-null — derivable today; the silent skip in `sendReminder` (returns without sending when phone is missing) is never logged or surfaced to the trainer, so nobody currently knows which clients are unreachable.
- **Threshold:** at least 80 %
- **Verdict:** untested
- **Provenance:**
  - file: lib/reminders.ts:49 — a client without a phone is silently skipped
  - file: prisma/schema.prisma:42 — phone is "optional, collected at booking if the client bothers"
  - file: app/page.tsx:10 — "Automatic SMS reminders 24 hours before every session. No-shows drop off a cliff."

## A-007 · Not-tech-savvy trainers finish the Sheets-to-CSV dance at onboarding step 3 (medium)

- **Belief:** A trainer the project guide calls not tech-savvy will export their spreadsheet from Google Sheets to CSV, get the column names close enough, and upload it as the final onboarding step in the same session — in the "30 seconds" the landing page promises.
- **Falsifiable question:** Do at least 60 % of trainers who reach onboarding step 3 import at least 1 client the same day they sign up?
- **Signal:** `Trainer.createdAt` vs the first `Client.source = "csv"` row per trainer — approximable from the DB; the step-through funnel itself is not instrumented (the wizard is client-side state only, and rows with unrecognized column names are skipped with an error the user may not read).
- **Threshold:** at least 60 %
- **Verdict:** untested
- **Note:** The "File, Download, CSV" hint on step 3 is the code half-admitting this step is not obvious.
- **Provenance:**
  - file: app/onboarding/page.tsx:195 — the step ships with Google Sheets export instructions
  - file: components/csv-import-modal.tsx:32 — the parser guesses column names because "trainers' spreadsheets are chaos"
  - file: app/page.tsx:18 — "Import your client spreadsheet in 30 seconds and never open Google Sheets again."
  - claude_md: CLAUDE.md — "onboarding is CSV-import-first (they all have a spreadsheet)"
  - commit: e1984f0 — CSV import added to onboarding on the belief that trainers have spreadsheets

## A-008 · Clients can "Reply C to confirm" a text nothing is listening to (medium)

- **Belief:** A client who replies C to the reminder SMS, exactly as the message instructs, loses nothing when the reply goes nowhere — no confirmation is recorded, no inbound handler exists — and neither client nor trainer loses trust in the reminders.
- **Falsifiable question:** Do at most 10 % of reminded clients reply to the reminder SMS?
- **Signal:** Inbound message count on the Twilio number vs reminders sent — there is no inbound webhook anywhere in the repo (app/api contains only the Stripe webhook), so replies currently vanish; countable only in the Twilio console.
- **Threshold:** at most 10 %
- **Verdict:** untested
- **Provenance:**
  - file: lib/reminders.ts:62 — the SMS body instructs "Reply C to confirm or call your trainer to reschedule"
  - file: app/api/stripe/webhook/route.ts:9 — the only inbound webhook in the product is Stripe's; no SMS reply handler exists

## A-009 · The prefilled availability grid matches how trainers actually work (low)

- **Belief:** The onboarding default — early mornings and evenings Monday to Thursday, Friday mornings, weekends off — is close enough to a real trainer's week that clicking Continue without editing it never publishes bookable hours the trainer does not work.
- **Falsifiable question:** Do at least 70 % of trainers change the default availability grid before finishing onboarding?
- **Signal:** Saved availability JSON compared to the hardcoded preset in app/onboarding/page.tsx — comparable in the DB today; grid edits during onboarding are not instrumented.
- **Threshold:** at least 70 %
- **Verdict:** untested
- **Provenance:**
  - file: app/onboarding/page.tsx:20 — the hardcoded default grid every trainer starts from
  - file: app/book/[trainerId]/booking-slots.tsx:27 — the public page turns that grid directly into bookable slots
