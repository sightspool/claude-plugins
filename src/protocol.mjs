import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const PROTOCOL_URL = new URL(
  "../plugins/ux-assumptions/protocol/audit.md",
  import.meta.url,
);

export async function loadAuditProtocol() {
  return readFile(fileURLToPath(PROTOCOL_URL), "utf8");
}

export async function buildAdapterPrompt({ scope }) {
  const protocol = await loadAuditProtocol();
  return `You are running a Sightspool product-assumption audit in ADAPTER MODE.

Repository root: your current working directory
Audit scope: ${scope}

The repository is read-only to you. Read the host-neutral protocol below in
full, inspect the repository using local read/search tools only, and return one
complete parser-valid ux-assumptions v1 candidate document as your final
message. Return markdown only: no code fence, preamble, report, or commentary.
If ux-assumptions.md already exists, include only genuinely new assumptions;
the Sightspool CLI will preserve existing entries and allocate final ids.

Do not use network tools or remote connectors. Sightspool receives no repository
content, telemetry, account data, or result from this command. Your coding-agent
provider may process repository context under its own terms.

<sightspool-audit-protocol>
${protocol.trim()}
</sightspool-audit-protocol>
`;
}

export async function buildPromptExport({ scope }) {
  const protocol = await loadAuditProtocol();
  return `Run a Sightspool product-assumption audit in DIRECT-AGENT MODE.

Repository root: the current repository
Audit scope: ${scope}

Read and follow the host-neutral contract below in full. Use only local
repository reads and local search. Make no network calls. Write exactly one
repository file: ux-assumptions.md at the repository root. Apply the safe
re-run rules if it already exists, then print the specified concise report.

Sightspool receives no repository content, telemetry, account data, or audit
result. This coding-agent provider may process repository context under its own
terms.

<sightspool-audit-protocol>
${protocol.trim()}
</sightspool-audit-protocol>
`;
}
