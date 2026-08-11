#!/usr/bin/env node

import { access, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { detectAgent, ensureAgentAvailable, runAgent, SUPPORTED_AGENTS } from "./adapters.mjs";
import { buildAdapterPrompt, buildPromptExport } from "./protocol.mjs";
import {
  codedError,
  mergeRegister,
  parseRegister,
  REGISTER_FILENAME,
  topRisks,
  validateDraftEntries,
} from "./register.mjs";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE_JSON = JSON.parse(await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8"));
const SCHEMA_VERSION = 1;
const NEXT_STEP = "https://www.sightspool.com/for-coding-agents";

await main();

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
    if (options.version) return printVersion(options);
    if (options.help || !options.command) return printHelp(options);
    if (options.command !== "audit") {
      throw codedError("unknown_command", `Unknown command: ${options.command}.`, "Run `sightspool --help`.");
    }
    await audit(options);
  } catch (error) {
    const normalized = normalizeError(error);
    if (options?.json) {
      process.stdout.write(`${JSON.stringify(errorEnvelope(options, normalized), null, 2)}\n`);
    } else {
      process.stderr.write(`Sightspool audit failed: ${normalized.message}\n`);
      if (normalized.hint) process.stderr.write(`${normalized.hint}\n`);
    }
    process.exitCode = normalized.code === "invalid_arguments" || normalized.code === "unknown_command" ? 2 : 1;
  }
}

async function audit(options) {
  const scopePath = path.resolve(options.path ?? process.cwd());
  const scopeStats = await stat(scopePath).catch(() => null);
  if (!scopeStats?.isDirectory()) {
    throw codedError("invalid_target", `Audit path is not a directory: ${scopePath}.`);
  }
  const root = await findRepositoryRoot(scopePath);
  const scope = path.relative(root, scopePath) || ".";
  const registerPath = path.join(root, REGISTER_FILENAME);
  options.resolvedTargetPath = root;
  options.resolvedScope = scope;
  options.resolvedRegisterPath = registerPath;

  let agent = options.agent;
  if (agent === "auto") agent = await detectAgent();
  options.selectedAgent = agent;
  await ensureAgentAvailable(agent);

  const disclosure = providerDisclosure(agent);
  if (agent === "prompt") {
    const prompt = await buildPromptExport({ scope });
    const envelope = {
      schemaVersion: SCHEMA_VERSION,
      command: "audit",
      ok: true,
      status: "prompt_ready",
      agent,
      targetPath: root,
      scope,
      registerPath,
      entryCount: null,
      addedCount: 0,
      topRisks: [],
      providerDisclosure: disclosure,
      nextStep: NEXT_STEP,
      prompt,
    };
    if (options.json) process.stdout.write(`${JSON.stringify(envelope, null, 2)}\n`);
    else process.stdout.write(`${prompt}\n`);
    return;
  }

  if (!options.json) {
    process.stderr.write(`Running the ${agentLabel(agent)} adapter against ${scope === "." ? root : scopePath}.\n`);
    process.stderr.write(`${disclosure}\n`);
  }

  const existingText = await readOptional(registerPath);
  // Fail before spending provider time if an existing client-owned register
  // cannot be merged without dropping or rewriting content.
  if (existingText !== null) mergeRegister(existingText, []);

  const prompt = await buildAdapterPrompt({ scope });
  const candidateMarkdown = await runAgent({ agent, prompt, cwd: root });
  const parsedCandidate = parseRegister(candidateMarkdown);
  if ("error" in parsedCandidate) {
    throw codedError("invalid_agent_output", parsedCandidate.error, "No repository file was changed.");
  }
  if (parsedCandidate.warnings.length > 0) {
    throw codedError(
      "invalid_agent_output",
      `The agent's candidate is not lossless: ${parsedCandidate.warnings.join(" ")}`,
      "No repository file was changed.",
    );
  }
  const qualityErrors = await validateDraftEntries(parsedCandidate.entries, { root });
  if (qualityErrors.length > 0) {
    throw codedError(
      "invalid_agent_output",
      `The agent's candidate failed the audit contract: ${qualityErrors.join(" ")}`,
      "No repository file was changed.",
    );
  }

  const merged = mergeRegister(existingText, parsedCandidate.entries);
  const changed = existingText === null || merged.markdown !== existingText;
  if (changed) await writeFile(registerPath, merged.markdown, "utf8");

  const risks = topRisks(merged.entries);
  const envelope = {
    schemaVersion: SCHEMA_VERSION,
    command: "audit",
    ok: true,
    status: merged.added.length > 0 ? "completed" : "unchanged",
    agent,
    targetPath: root,
    scope,
    registerPath,
    entryCount: merged.entries.length,
    addedCount: merged.added.length,
    topRisks: risks,
    providerDisclosure: disclosure,
    nextStep: NEXT_STEP,
  };

  if (options.json) process.stdout.write(`${JSON.stringify(envelope, null, 2)}\n`);
  else printHumanResult(envelope);
}

function parseArguments(argv) {
  const options = { command: null, path: null, agent: "auto", json: false, help: false, version: false };
  const positional = [];
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--json") options.json = true;
    else if (value === "--help" || value === "-h") options.help = true;
    else if (value === "--version" || value === "-v") options.version = true;
    else if (value === "--agent") {
      const agent = argv[++index];
      if (!agent) throw codedError("invalid_arguments", "--agent needs a value.");
      options.agent = agent;
    } else if (value.startsWith("--agent=")) {
      options.agent = value.slice("--agent=".length);
    } else if (value.startsWith("-")) {
      throw codedError("invalid_arguments", `Unknown option: ${value}.`);
    } else positional.push(value);
  }
  if (!SUPPORTED_AGENTS.includes(options.agent) && options.agent !== "auto") {
    throw codedError(
      "invalid_arguments",
      `Unsupported --agent value: ${options.agent}.`,
      "Use auto, claude, codex, or prompt.",
    );
  }
  options.command = positional[0] ?? null;
  options.path = positional[1] ?? null;
  if (positional.length > 2) {
    throw codedError("invalid_arguments", "audit accepts at most one path.");
  }
  return options;
}

async function findRepositoryRoot(start) {
  let current = path.resolve(start);
  while (true) {
    try {
      await access(path.join(current, ".git"));
      return current;
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return path.resolve(start);
      current = parent;
    }
  }
}

async function readOptional(filename) {
  try {
    return await readFile(filename, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

function providerDisclosure(agent) {
  if (agent === "claude") {
    return "Sightspool receives no repository content, telemetry, account data, or audit result. Claude Code may process repository context under Anthropic's terms.";
  }
  if (agent === "codex") {
    return "Sightspool receives no repository content, telemetry, account data, or audit result. Codex CLI may process repository context under the configured provider's terms.";
  }
  return "Sightspool receives no repository content, telemetry, account data, or audit result. The agent you give this prompt to may process repository context under its provider's terms.";
}

function agentLabel(agent) {
  return agent === "claude" ? "Claude Code" : "Codex CLI";
}

function printHumanResult(result) {
  process.stdout.write("━━ Sightspool product-assumption audit ━━━━━━━━━━\n\n");
  if (result.status === "unchanged") {
    process.stdout.write(`No genuinely new assumptions were added. ${result.entryCount} remain in ${REGISTER_FILENAME}.\n`);
  } else {
    process.stdout.write(`${result.addedCount} new untested product assumptions were added to ${REGISTER_FILENAME}; ${result.entryCount} total.\n`);
  }
  if (result.topRisks.length > 0) {
    process.stdout.write("\nHighest-risk drafts:\n");
    for (const risk of result.topRisks) {
      process.stdout.write(`  ${risk.id} · ${risk.title} (${risk.severity})\n`);
    }
  }
  process.stdout.write("\nCode can reveal the bet. Customer evidence is needed to answer it.\n");
  process.stdout.write(`${result.providerDisclosure}\n\n`);
  process.stdout.write(`Optional next step: ${result.nextStep}\n`);
}

function errorEnvelope(options, error) {
  return {
    schemaVersion: SCHEMA_VERSION,
    command: options?.command ?? "audit",
    ok: false,
    status: "error",
    agent: options?.selectedAgent ?? options?.agent ?? null,
    targetPath: options?.resolvedTargetPath ?? (options?.path ? path.resolve(options.path) : process.cwd()),
    scope: options?.resolvedScope ?? null,
    registerPath: options?.resolvedRegisterPath ?? null,
    entryCount: null,
    addedCount: 0,
    topRisks: [],
    providerDisclosure: options?.selectedAgent ? providerDisclosure(options.selectedAgent) : null,
    nextStep: NEXT_STEP,
    error: { code: error.code, message: error.message, ...(error.hint ? { hint: error.hint } : {}) },
  };
}

function normalizeError(error) {
  if (error && typeof error === "object" && typeof error.message === "string") {
    return {
      code: typeof error.code === "string" ? error.code : "internal_error",
      message: error.message,
      hint: typeof error.hint === "string" ? error.hint : undefined,
    };
  }
  return { code: "internal_error", message: String(error) };
}

function printVersion(options) {
  if (options.json) {
    process.stdout.write(`${JSON.stringify({ name: PACKAGE_JSON.name, version: PACKAGE_JSON.version })}\n`);
  } else process.stdout.write(`${PACKAGE_JSON.version}\n`);
}

function printHelp(options) {
  const help = `Sightspool ${PACKAGE_JSON.version}

Usage:
  sightspool audit [path] [--agent auto|claude|codex|prompt] [--json]

Commands:
  audit [path]  Find consequential product assumptions encoded in a repository.

Options:
  --agent       Reuse Claude Code, Codex CLI, or export a host-neutral prompt.
                auto selects only when exactly one supported runtime is present.
  --json        Emit the stable v1 result envelope as JSON.
  -h, --help    Show help.
  -v, --version Show the package version.

The CLI writes only ux-assumptions.md. It sends no repository content,
telemetry, or account data to Sightspool. The selected coding-agent provider
may process repository context under that provider's terms.
`;
  if (options.json) process.stdout.write(`${JSON.stringify({ help })}\n`);
  else process.stdout.write(help);
}
