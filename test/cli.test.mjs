import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { parseRegister } from "../src/register.mjs";

const root = path.resolve(import.meta.dirname, "..");
const cli = path.join(root, "src/cli.mjs");

test("Claude adapter completes a clean fixture and emits the stable JSON envelope", async (t) => {
  const fixture = await makeFixture(t);
  const bin = await makeFakeAgents(t, { claude: true });
  const result = await runCli(
    ["audit", fixture, "--agent", "claude", "--json"],
    { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SIGHTSPOOL_TEST_CANDIDATE: candidate() },
  );
  assert.equal(result.code, 0, result.stderr);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.schemaVersion, 1);
  assert.equal(envelope.status, "completed");
  assert.equal(envelope.agent, "claude");
  assert.equal(envelope.addedCount, 1);
  assert.match(envelope.providerDisclosure, /Anthropic's terms/);
  await assertValidWrittenRegister(fixture);

  const beforeRerun = await readFile(path.join(fixture, "ux-assumptions.md"), "utf8");
  const rerun = await runCli(
    ["audit", fixture, "--agent", "claude", "--json"],
    { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SIGHTSPOOL_TEST_CANDIDATE: emptyCandidate() },
  );
  assert.equal(rerun.code, 0, rerun.stderr);
  assert.equal(JSON.parse(rerun.stdout).status, "unchanged");
  assert.equal(await readFile(path.join(fixture, "ux-assumptions.md"), "utf8"), beforeRerun);
});

test("Codex adapter completes a clean fixture and writes only the register", async (t) => {
  const fixture = await makeFixture(t);
  const bin = await makeFakeAgents(t, { codex: true });
  const result = await runCli(
    ["audit", fixture, "--agent", "codex", "--json"],
    { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SIGHTSPOOL_TEST_CANDIDATE: candidate() },
  );
  assert.equal(result.code, 0, result.stderr);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.status, "completed");
  assert.equal(envelope.agent, "codex");
  assert.match(envelope.providerDisclosure, /configured provider's terms/);
  await assertValidWrittenRegister(fixture);
});

test("auto refuses to pick when Claude and Codex are both present", async (t) => {
  const fixture = await makeFixture(t);
  const bin = await makeFakeAgents(t, { claude: true, codex: true });
  const result = await runCli(
    ["audit", fixture, "--json"],
    { PATH: bin, SIGHTSPOOL_TEST_CANDIDATE: candidate() },
  );
  assert.equal(result.code, 1);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.status, "error");
  assert.equal(envelope.error.code, "ambiguous_agent");
  assert.match(envelope.error.hint, /--agent claude/);
});

test("prompt fallback is successful, complete, and does not write", async (t) => {
  const fixture = await makeFixture(t);
  const result = await runCli(["audit", fixture, "--agent", "prompt", "--json"]);
  assert.equal(result.code, 0, result.stderr);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.status, "prompt_ready");
  assert.match(envelope.prompt, /<sightspool-audit-protocol>/);
  assert.match(envelope.prompt, /Safe re-runs/);
  await assert.rejects(readFile(path.join(fixture, "ux-assumptions.md")), /ENOENT/);
});

test("invalid provenance is actionable, non-zero, and leaves the repo unchanged", async (t) => {
  const fixture = await makeFixture(t);
  const bin = await makeFakeAgents(t, { claude: true });
  const bad = candidate().replace("src/onboarding.ts:2", "src/missing.ts:99");
  const result = await runCli(
    ["audit", fixture, "--agent", "claude", "--json"],
    { PATH: `${bin}${path.delimiter}${process.env.PATH}`, SIGHTSPOOL_TEST_CANDIDATE: bad },
  );
  assert.equal(result.code, 1);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.error.code, "invalid_agent_output");
  assert.match(envelope.error.message, /does not exist/);
  await assert.rejects(readFile(path.join(fixture, "ux-assumptions.md")), /ENOENT/);
});

async function makeFixture(t) {
  const fixture = await mkdtemp(path.join(os.tmpdir(), "sightspool-fixture-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await mkdir(path.join(fixture, ".git"));
  await mkdir(path.join(fixture, "src"));
  await writeFile(
    path.join(fixture, "src/onboarding.ts"),
    "export function Onboarding() {\n  return 'Start now';\n}\n",
  );
  return fixture;
}

async function makeFakeAgents(t, enabled) {
  const bin = await mkdtemp(path.join(os.tmpdir(), "sightspool-agents-"));
  t.after(() => rm(bin, { recursive: true, force: true }));
  const script = `#!/usr/bin/env node
import { writeFileSync } from "node:fs";
const args = process.argv.slice(2);
if (process.argv[1].endsWith("codex")) {
  const output = args[args.indexOf("--output-last-message") + 1];
  writeFileSync(output, process.env.SIGHTSPOOL_TEST_CANDIDATE);
} else {
  process.stdout.write(JSON.stringify({ result: process.env.SIGHTSPOOL_TEST_CANDIDATE }));
}
`;
  for (const name of Object.keys(enabled).filter((name) => enabled[name])) {
    const filename = path.join(bin, name);
    await writeFile(filename, script);
    await chmod(filename, 0o755);
  }
  return bin;
}

function runCli(args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd: root,
      env: { ...process.env, ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

async function assertValidWrittenRegister(fixture) {
  const markdown = await readFile(path.join(fixture, "ux-assumptions.md"), "utf8");
  const parsed = parseRegister(markdown);
  assert.ok(!("error" in parsed));
  assert.deepEqual(parsed.warnings, []);
  assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.entries[0].verdict, "untested");
  assert.equal(parsed.entries[0].provenance[0].ref, "src/onboarding.ts:2");
}

function candidate() {
  return `# UX Assumptions

<!-- ux-assumptions v1 -->

> 1 belief · 1 untested · 0 holds · 0 refuted · 0 verified

## A-001 · New signups understand the first action (high)

- **Belief:** A new signup understands that the first action creates product value without support.
- **Falsifiable question:** Do at least 40 % complete the first action within 1 day?
- **Signal:** Funnel \`signup_completed -> first_action_completed\` — not currently instrumented; would need a capture call in src/onboarding.ts.
- **Threshold:** at least 40 %
- **Verdict:** untested
- **Provenance:**
  - file: src/onboarding.ts:2 — the unexplained first action
`;
}

function emptyCandidate() {
  return `# UX Assumptions

<!-- ux-assumptions v1 -->

> 0 beliefs · 0 untested · 0 holds · 0 refuted · 0 verified
`;
}
