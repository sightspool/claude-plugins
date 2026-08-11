import { constants } from "node:fs";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { codedError } from "./register.mjs";

export const SUPPORTED_AGENTS = ["claude", "codex", "prompt"];

export async function detectAgent(pathValue = process.env.PATH ?? "") {
  const available = [];
  for (const agent of ["claude", "codex"]) {
    if (await findExecutable(agent, pathValue)) available.push(agent);
  }
  if (available.length === 1) return available[0];
  if (available.length > 1) {
    throw codedError(
      "ambiguous_agent",
      "Both Claude Code and Codex CLI are available; auto-selection would be ambiguous.",
      "Choose --agent claude or --agent codex.",
    );
  }
  throw codedError(
    "agent_not_found",
    "No supported coding-agent runtime was found on PATH.",
    "Install Claude Code or Codex CLI, or use --agent prompt with Cursor or another agent.",
  );
}

export async function ensureAgentAvailable(agent, pathValue = process.env.PATH ?? "") {
  if (agent === "prompt") return;
  if (!(await findExecutable(agent, pathValue))) {
    throw codedError(
      "agent_not_found",
      `${agent === "claude" ? "Claude Code" : "Codex CLI"} was not found on PATH.`,
      `Install or authenticate ${agent}, or use --agent prompt.`,
    );
  }
}

export async function runAgent({ agent, prompt, cwd, env = process.env }) {
  if (agent === "claude") return runClaude({ prompt, cwd, env });
  if (agent === "codex") return runCodex({ prompt, cwd, env });
  throw codedError("unsupported_agent", `Unsupported coding-agent adapter: ${agent}.`);
}

async function runClaude({ prompt, cwd, env }) {
  const result = await runChild(
    "claude",
    [
      "-p",
      "--output-format",
      "json",
      "--permission-mode",
      "dontAsk",
      "--no-session-persistence",
      "--mcp-config",
      '{"mcpServers":{}}',
      "--strict-mcp-config",
      "--tools",
      "Read,Glob,Grep",
    ],
    { cwd, input: prompt, env },
  );
  if (result.code !== 0) throw agentFailure("claude", result);

  let envelope;
  try {
    envelope = JSON.parse(result.stdout);
  } catch {
    throw codedError(
      "invalid_agent_output",
      "Claude Code completed but did not return its documented JSON envelope.",
      "Run `claude auth` if needed, then retry with --agent claude.",
    );
  }
  if (typeof envelope.result !== "string") {
    throw codedError(
      "invalid_agent_output",
      "Claude Code returned no final audit document.",
      "Retry with --agent claude or export the prompt with --agent prompt.",
    );
  }
  return normalizeMarkdown(envelope.result);
}

async function runCodex({ prompt, cwd, env }) {
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "sightspool-audit-"));
  const finalMessagePath = path.join(tempDirectory, "final.md");
  try {
    const result = await runChild(
      "codex",
      [
        "exec",
        "-C",
        cwd,
        "--sandbox",
        "read-only",
        "--ephemeral",
        "--disable",
        "apps",
        "--disable",
        "browser_use",
        "--disable",
        "browser_use_external",
        "--disable",
        "computer_use",
        "--disable",
        "in_app_browser",
        "--disable",
        "multi_agent",
        "--disable",
        "multi_agent_v2",
        "--disable",
        "network_proxy",
        "--disable",
        "remote_plugin",
        "--disable",
        "standalone_web_search",
        "--color",
        "never",
        "--output-last-message",
        finalMessagePath,
        "-",
      ],
      { cwd, input: prompt, env },
    );
    if (result.code !== 0) throw agentFailure("codex", result);
    let finalMessage;
    try {
      finalMessage = await readFile(finalMessagePath, "utf8");
    } catch {
      throw codedError(
        "invalid_agent_output",
        "Codex CLI completed but returned no final audit document.",
        "Run `codex login` if needed, then retry with --agent codex.",
      );
    }
    return normalizeMarkdown(finalMessage);
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
}

function normalizeMarkdown(value) {
  const trimmed = value.trim();
  const fenced = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i.exec(trimmed);
  return `${(fenced ? fenced[1] : trimmed).trim()}\n`;
}

function agentFailure(agent, result) {
  let providerMessage = "";
  if (agent === "claude") {
    try {
      const envelope = JSON.parse(result.stdout);
      if (typeof envelope.result === "string") {
        providerMessage = ` ${envelope.result.replace(/\s+/g, " ").trim().slice(0, 500)}`;
      }
    } catch {
      // Keep provider output private unless it is the documented Claude JSON result.
    }
  }
  return codedError(
    "agent_failed",
    `${agent === "claude" ? "Claude Code" : "Codex CLI"} exited with status ${result.code}.${providerMessage}`,
    `Check the ${agent} installation/authentication, then retry or use --agent prompt.`,
  );
}

function runChild(command, args, { cwd, input, env }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      if (stdout.length > 20_000_000) child.kill("SIGTERM");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      if (stderr.length > 5_000_000) child.kill("SIGTERM");
    });
    child.on("error", (error) => reject(error));
    child.on("close", (code, signal) =>
      resolve({ code: code ?? (signal ? 128 : 1), stdout, stderr }),
    );
    child.stdin.end(input);
  });
}

async function findExecutable(command, pathValue) {
  const extensions = process.platform === "win32"
    ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")
    : [""];
  for (const directory of pathValue.split(path.delimiter).filter(Boolean)) {
    for (const extension of extensions) {
      try {
        await access(path.join(directory, `${command}${extension}`), constants.X_OK);
        return true;
      } catch {
        // Keep searching PATH.
      }
    }
  }
  return false;
}
