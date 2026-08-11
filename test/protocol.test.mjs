import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { buildAdapterPrompt, buildPromptExport, loadAuditProtocol } from "../src/protocol.mjs";

const root = path.resolve(import.meta.dirname, "..");

test("plugin skill and CLI resolve one host-neutral protocol", async () => {
  const skill = await readFile(
    path.join(root, "plugins/ux-assumptions/skills/ux-assumptions/SKILL.md"),
    "utf8",
  );
  const protocol = await loadAuditProtocol();
  const adapter = await buildAdapterPrompt({ scope: "." });
  const fallback = await buildPromptExport({ scope: "apps/web" });

  assert.match(skill, /\.\.\/\.\.\/protocol\/audit\.md/);
  assert.ok(adapter.includes(protocol.trim()));
  assert.ok(fallback.includes(protocol.trim()));
  assert.match(fallback, /DIRECT-AGENT MODE/);
  assert.match(fallback, /Audit scope: apps\/web/);
  assert.doesNotMatch(fallback, /\/audit-assumptions|\/plugin install/);
});

test("protocol carries every host-independent safety and quality boundary", async () => {
  const protocol = await loadAuditProtocol();
  for (const required of [
    "No network and no Sightspool transport",
    "One repository write",
    "Draft, never rule",
    "Activation",
    "Comprehension",
    "Value",
    "Pricing",
    "Retention",
    "Service experience",
    "file: path:line",
    "Safe re-runs",
    "Customer evidence is needed to answer it",
  ]) {
    assert.ok(protocol.includes(required), `missing protocol clause: ${required}`);
  }
});
