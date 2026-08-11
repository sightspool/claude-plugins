import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");
const temp = await mkdtemp(path.join(os.tmpdir(), "sightspool-pack-"));

try {
  const { stdout: packOutput } = await exec(
    "npm",
    ["pack", "--json", "--pack-destination", temp],
    { cwd: root },
  );
  const packed = JSON.parse(packOutput);
  const tarball = path.join(temp, packed[0].filename);
  const installRoot = path.join(temp, "consumer");
  const fixtureRoot = path.join(installRoot, "fixture");
  await mkdir(path.join(fixtureRoot, ".git"), { recursive: true });
  await writeFile(
    path.join(installRoot, "package.json"),
    `${JSON.stringify({ name: "sightspool-pack-smoke", private: true }, null, 2)}\n`,
  );
  await exec(
    "npm",
    ["install", "--ignore-scripts", "--no-audit", "--no-fund", tarball],
    { cwd: installRoot },
  );
  const binary = path.join(installRoot, "node_modules", ".bin", "sightspool");
  const { stdout: version } = await exec(binary, ["--version"], { cwd: fixtureRoot });
  if (!/^0\.1\.0\s*$/.test(version)) throw new Error(`Unexpected installed version: ${version}`);

  const { stdout: auditOutput } = await exec(
    binary,
    ["audit", fixtureRoot, "--agent", "prompt", "--json"],
    { cwd: fixtureRoot },
  );
  const envelope = JSON.parse(auditOutput);
  if (envelope.schemaVersion !== 1 || envelope.status !== "prompt_ready") {
    throw new Error("Installed CLI did not emit the stable prompt-ready envelope.");
  }
  if (!envelope.prompt.includes("<sightspool-audit-protocol>")) {
    throw new Error("Installed package omitted the shared audit protocol.");
  }
  await readFile(tarball);
  process.stdout.write(`Packed, installed, and executed ${packed[0].filename}.\n`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
