import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import {
  mergeRegister,
  parseRegister,
  serializeRegister,
  validateDraftEntries,
} from "../src/register.mjs";

const root = path.resolve(import.meta.dirname, "..");

test("Notaflow, Shipdeck, and Trainerloop pass the frozen parser and audit quality checks", async () => {
  for (const name of ["notaflow", "shipdeck", "trainerloop"]) {
    const markdown = await readFile(path.join(root, "examples", `${name}.ux-assumptions.md`), "utf8");
    const parsed = parseRegister(markdown);
    assert.ok(!("error" in parsed), `${name}: ${"error" in parsed ? parsed.error : ""}`);
    assert.deepEqual(parsed.warnings, [], `${name} parser warnings`);
    assert.equal(parsed.entries.length, 9, `${name} entry count`);
    assert.deepEqual(
      await validateDraftEntries(parsed.entries, { verifyFiles: false }),
      [],
      `${name} audit quality`,
    );
  }
});

test("canonical drafts round-trip through the frozen v1 parser", () => {
  const entry = draftEntry();
  const markdown = serializeRegister([entry]);
  const parsed = parseRegister(markdown);
  assert.ok(!("error" in parsed));
  assert.deepEqual(parsed.warnings, []);
  assert.deepEqual(parsed.entries, [entry]);
});

test("safe merge preserves a ruled client entry byte-for-byte and allocates above its id", () => {
  const existing = [
    "# UX Assumptions",
    "",
    "<!-- ux-assumptions v1 -->",
    "",
    "> 1 belief · 0 untested · 0 holds · 1 refuted · 0 verified",
    "",
    "## A-007 · Client-edited activation assumption (high)",
    "",
    "- **Belief:** New clients reach a useful result without founder help.",
    "- **Falsifiable question:** Do at least 60 % reach a useful result within 1 day?",
    "- **Signal:** Approved first-read completion evidence.",
    "- **Threshold:** at least 60 %",
    "- **Verdict:** refuted",
    "- **Observed:** 31",
    "- **Note:** Client rewrote this wording after review; do not touch it.",
    "- **Provenance:**",
    "  - file: src/onboarding.ts:2 — the client-owned first action",
    "",
  ].join("\n");
  const protectedSection = existing.slice(existing.indexOf("## A-007"));
  const result = mergeRegister(existing, [draftEntry()]);
  assert.equal(result.added[0].id, "A-008");
  assert.ok(result.markdown.includes(protectedSection));
  assert.ok(result.markdown.includes("- **Verdict:** refuted"));
  assert.ok(result.markdown.includes("- **Observed:** 31"));
  assert.ok(result.markdown.includes("Client rewrote this wording after review; do not touch it."));
  assert.match(result.markdown, /> 2 beliefs · 1 untested · 0 holds · 1 refuted · 0 verified/);
});

test("merge never recycles a candidate id for a different assumption", () => {
  const first = serializeRegister([{ ...draftEntry(), id: "A-001" }]);
  const second = { ...draftEntry(), id: "A-001", belief: "Returning teams understand the saved report." };
  const result = mergeRegister(first, [second]);
  assert.equal(result.added[0].id, "A-002");
  assert.equal(parseRegister(result.markdown).entries.length, 2);
});

test("merge refuses an existing register that could drop client content", () => {
  const unsafe = [
    "<!-- ux-assumptions v1 -->",
    "## A-001 · Existing (high)",
    "- **Belief:** Existing client text.",
    "- **Client decision:** Keep this.",
  ].join("\n");
  assert.throws(
    () => mergeRegister(unsafe, [draftEntry()]),
    (error) => error.code === "unsafe_existing_register",
  );
});

test("quality gate rejects measured verdicts and missing file lines", async () => {
  const invalid = {
    ...draftEntry(),
    verdict: "holds",
    observedValue: 42,
    provenance: [{ kind: "file", ref: "src/onboarding.ts" }],
  };
  const errors = await validateDraftEntries([invalid], { verifyFiles: false });
  assert.ok(errors.some((error) => error.includes("Verdict: untested")));
  assert.ok(errors.some((error) => error.includes("cannot include Observed")));
  assert.ok(errors.some((error) => error.includes("real line number")));
});

function draftEntry() {
  return {
    id: "A-001",
    title: "New signups understand the first action",
    severity: "high",
    belief: "A new signup understands which action creates first value without support.",
    falsifiableQuestion: "Do at least 40 % complete the first-value action within 1 day?",
    signal: "Funnel `signup_completed -> first_value_completed`.",
    threshold: { direction: "at_least", value: 40, unit: "%" },
    verdict: "untested",
    provenance: [{ kind: "file", ref: "src/onboarding.ts:2", note: "the unexplained action" }],
  };
}
