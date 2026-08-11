import { readFile, realpath } from "node:fs/promises";
import path from "node:path";

export const FORMAT_VERSION = 1;
export const REGISTER_FILENAME = "ux-assumptions.md";

const MARKER = "<!-- ux-assumptions v1 -->";
const MARKER_RE = /<!--\s*ux-assumptions\s+v(\d+)\s*-->/;
const HEADING_RE = /^##\s+(A-\d+)\s+·\s+(.+?)\s*$/i;
const BULLET_RE = /^-\s+\*\*(.+?):\*\*\s*(.*)$/;
const PROVENANCE_RE = /^\s+-\s+(.+)$/;
const THRESHOLD_RE = /^at\s+(least|most)\s+(-?\d+(?:\.\d+)?)\s+(.+)$/i;
const FILE_LINE_RE = /^(.+):(\d+)(?::\d+)?$/;
const VERDICTS = new Set(["untested", "holds", "refuted", "verified"]);
const SEVERITIES = new Set(["high", "medium", "low"]);
const PROVENANCE_KINDS = new Set([
  "cluster",
  "pr",
  "commit",
  "session",
  "transcript",
  "claude_md",
  "file",
  "other",
]);

export function parseEntryId(id) {
  const match = /^a-(\d{1,9})$/i.exec(String(id).trim());
  if (!match) return null;
  const value = Number.parseInt(match[1], 10);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function formatEntryId(value) {
  return `A-${String(Math.floor(value)).padStart(3, "0")}`;
}

export function parseRegister(markdown) {
  const marker = MARKER_RE.exec(markdown);
  if (!marker) {
    return {
      error:
        "Not a ux-assumptions file: the version marker (<!-- ux-assumptions v1 -->) is missing.",
    };
  }
  if (Number.parseInt(marker[1], 10) !== FORMAT_VERSION) {
    return {
      error: `Unsupported ux-assumptions format v${marker[1]} (this CLI speaks v${FORMAT_VERSION}).`,
    };
  }

  const warnings = [];
  const entries = [];
  let section = null;

  const flush = () => {
    if (!section) return;
    const entry = parseSection(section.heading, section.body, warnings);
    if (entry) entries.push(entry);
    section = null;
  };

  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      flush();
      section = { heading: line, body: [] };
    } else if (section) {
      section.body.push(line);
    }
  }
  flush();

  return { entries, warnings };
}

function parseSection(heading, body, warnings) {
  const headingMatch = HEADING_RE.exec(heading);
  if (!headingMatch) {
    warnings.push(`Skipped a section with a non-entry heading: "${heading.trim()}"`);
    return null;
  }
  const entryNumber = parseEntryId(headingMatch[1]);
  if (entryNumber === null) {
    warnings.push(`Skipped an entry with an invalid id: "${headingMatch[1]}"`);
    return null;
  }

  let title = headingMatch[2].trim();
  let severity = "medium";
  const severityMatch = /^(.*?)\s*\(([a-z]+)\)$/.exec(title);
  if (severityMatch && SEVERITIES.has(severityMatch[2])) {
    title = severityMatch[1].trim();
    severity = severityMatch[2];
  }

  const bullets = [];
  const provenanceItems = [];
  let inProvenance = false;

  for (const line of body) {
    const bullet = BULLET_RE.exec(line);
    if (bullet) {
      inProvenance = bullet[1].trim().toLowerCase() === "provenance";
      if (!inProvenance) {
        bullets.push({ key: bullet[1].trim(), value: bullet[2].trim() });
      }
      continue;
    }
    if (inProvenance) {
      const item = PROVENANCE_RE.exec(line);
      if (item) {
        provenanceItems.push(item[1].trim());
      } else if (line.trim() && provenanceItems.length > 0) {
        provenanceItems[provenanceItems.length - 1] += ` ${line.trim()}`;
      }
      continue;
    }
    if (line.trim() && bullets.length > 0) {
      bullets[bullets.length - 1].value += ` ${line.trim()}`;
    }
  }

  const id = formatEntryId(entryNumber);
  const fields = new Map();
  const known = new Set([
    "belief",
    "falsifiable question",
    "signal",
    "threshold",
    "verdict",
    "observed",
    "note",
  ]);
  for (const bullet of bullets) {
    const key = bullet.key.toLowerCase();
    if (!known.has(key)) warnings.push(`${id}: unknown bullet "${bullet.key}" ignored.`);
    if (fields.has(key)) {
      warnings.push(`${id}: duplicate "${bullet.key}" bullet — keeping the first.`);
      continue;
    }
    fields.set(key, bullet.value.trim());
  }

  const belief = fields.get("belief");
  if (!belief) {
    warnings.push(`Skipped ${id}: no Belief bullet.`);
    return null;
  }

  const entry = {
    id,
    title,
    severity,
    belief,
    verdict: "untested",
    provenance: provenanceItems.map(parseProvenance),
  };
  if (fields.get("falsifiable question")) {
    entry.falsifiableQuestion = fields.get("falsifiable question");
  }
  if (fields.get("signal")) entry.signal = fields.get("signal");

  const threshold = fields.get("threshold");
  if (threshold) {
    const match = THRESHOLD_RE.exec(threshold);
    if (match) {
      entry.threshold = {
        direction: match[1].toLowerCase() === "least" ? "at_least" : "at_most",
        value: Number.parseFloat(match[2]),
        unit: match[3].trim(),
      };
    } else {
      warnings.push(`${id}: unparseable threshold "${threshold}".`);
    }
  }

  const verdict = fields.get("verdict")?.toLowerCase();
  if (verdict) {
    if (VERDICTS.has(verdict)) entry.verdict = verdict;
    else warnings.push(`${id}: unknown verdict "${verdict}".`);
  }

  const observed = fields.get("observed");
  if (observed) {
    const match = /^(-?\d+(?:\.\d+)?)/.exec(observed);
    if (match) entry.observedValue = Number.parseFloat(match[1]);
    else warnings.push(`${id}: unparseable observed value "${observed}".`);
  }
  if (fields.get("note")) entry.note = fields.get("note");
  return entry;
}

function parseProvenance(raw) {
  const kindMatch = /^([a-z_]+):\s*(.+)$/i.exec(raw);
  if (!kindMatch) return { kind: "other", ref: raw };
  const rest = kindMatch[2].trim();
  const dash = rest.indexOf(" — ");
  const rawKind = kindMatch[1].toLowerCase();
  const kind = PROVENANCE_KINDS.has(rawKind) ? rawKind : "other";
  const ref = dash === -1 ? rest : rest.slice(0, dash).trim();
  const note = dash === -1 ? "" : rest.slice(dash + 3).trim();
  return { kind, ref, ...(note ? { note } : {}) };
}

export function serializeRegister(entries) {
  const lines = ["# UX Assumptions", "", MARKER, "", summaryLine(entries)];
  for (const entry of entries) {
    lines.push("", ...serializeEntry(entry));
  }
  lines.push("");
  return lines.join("\n");
}

function serializeEntry(entry) {
  const lines = [`## ${entry.id} · ${entry.title} (${entry.severity})`, ""];
  lines.push(`- **Belief:** ${entry.belief}`);
  lines.push(`- **Falsifiable question:** ${entry.falsifiableQuestion}`);
  lines.push(`- **Signal:** ${entry.signal}`);
  const direction = entry.threshold.direction === "at_least" ? "at least" : "at most";
  lines.push(`- **Threshold:** ${direction} ${entry.threshold.value} ${entry.threshold.unit}`);
  lines.push(`- **Verdict:** ${entry.verdict}`);
  if (entry.observedValue !== undefined) lines.push(`- **Observed:** ${entry.observedValue}`);
  if (entry.note) lines.push(`- **Note:** ${entry.note}`);
  if (entry.provenance.length > 0) {
    lines.push("- **Provenance:**");
    for (const item of entry.provenance) {
      lines.push(`  - ${item.kind}: ${item.ref}${item.note ? ` — ${item.note}` : ""}`);
    }
  }
  return lines;
}

export function summaryLine(entries) {
  const counts = { untested: 0, holds: 0, refuted: 0, verified: 0 };
  for (const entry of entries) counts[entry.verdict] += 1;
  const noun = entries.length === 1 ? "belief" : "beliefs";
  return (
    `> ${entries.length} ${noun} · ${counts.untested} untested · ${counts.holds} holds` +
    ` · ${counts.refuted} refuted · ${counts.verified} verified`
  );
}

export async function validateDraftEntries(entries, options = {}) {
  const errors = [];
  const seenIds = new Set();
  const seenBeliefs = new Set();
  const verifyFiles = options.verifyFiles !== false;
  const root = options.root ? path.resolve(options.root) : null;
  const severityWeight = { high: 0, medium: 1, low: 2 };
  let previousSeverity = -1;
  let firstEntryNumber = null;

  if (!Array.isArray(entries)) return ["The agent returned an invalid entry collection."];
  // A safe re-run may genuinely find nothing new. An empty, parser-valid v1
  // candidate is therefore a successful unchanged result, not an error.
  if (entries.length === 0) return [];

  for (const [index, entry] of entries.entries()) {
    const prefix = entry.id || "Unknown entry";
    if (seenIds.has(entry.id)) errors.push(`${prefix}: duplicate candidate id.`);
    seenIds.add(entry.id);

    const entryNumber = parseEntryId(entry.id);
    if (entryNumber === null) errors.push(`${prefix}: invalid candidate id.`);
    else {
      if (firstEntryNumber === null) firstEntryNumber = entryNumber;
      if (entryNumber !== firstEntryNumber + index) {
        errors.push(`${prefix}: candidate ids must be sequential in file order.`);
      }
    }

    const normalizedBelief = normalizeBelief(entry.belief);
    if (seenBeliefs.has(normalizedBelief)) errors.push(`${prefix}: duplicate candidate assumption.`);
    seenBeliefs.add(normalizedBelief);

    if (!entry.title.trim()) errors.push(`${prefix}: title is required.`);
    if (!SEVERITIES.has(entry.severity)) errors.push(`${prefix}: invalid severity.`);
    else {
      const currentSeverity = severityWeight[entry.severity];
      if (currentSeverity < previousSeverity) {
        errors.push(`${prefix}: entries must stay severity-ordered (high, medium, low).`);
      }
      previousSeverity = currentSeverity;
    }
    if (!entry.belief.trim()) errors.push(`${prefix}: Belief is required.`);
    if (!entry.falsifiableQuestion?.trim()) {
      errors.push(`${prefix}: Falsifiable question is required.`);
    } else if (!/\d/.test(entry.falsifiableQuestion)) {
      errors.push(`${prefix}: Falsifiable question needs a concrete number.`);
    }
    if (!entry.signal?.trim()) errors.push(`${prefix}: Signal is required.`);
    if (!entry.threshold || !Number.isFinite(entry.threshold.value) || !entry.threshold.unit) {
      errors.push(`${prefix}: a numeric Threshold with a unit is required.`);
    }
    if (entry.verdict !== "untested") {
      errors.push(`${prefix}: every new entry must remain Verdict: untested.`);
    }
    if (entry.observedValue !== undefined) {
      errors.push(`${prefix}: a new audit draft cannot include Observed data.`);
    }

    const fileRefs = entry.provenance.filter((item) => item.kind === "file");
    if (fileRefs.length === 0) {
      errors.push(`${prefix}: at least one file: path:line provenance receipt is required.`);
    }
    for (const receipt of fileRefs) {
      const receiptErrors = await validateFileReceipt(receipt.ref, root, verifyFiles);
      errors.push(...receiptErrors.map((message) => `${prefix}: ${message}`));
    }
  }
  return errors;
}

async function validateFileReceipt(ref, root, verifyFiles) {
  const match = FILE_LINE_RE.exec(ref);
  if (!match) return [`file provenance must end in a real line number: "${ref}".`];
  const relativePath = match[1].replace(/^\.\//, "");
  const line = Number.parseInt(match[2], 10);
  if (path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes("..")) {
    return [`file provenance must be repository-relative: "${ref}".`];
  }
  if (!verifyFiles) return [];
  if (!root) return ["internal validation error: target root is missing."];

  const absolutePath = path.resolve(root, relativePath);
  const relativeToRoot = path.relative(root, absolutePath);
  if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot)) {
    return [`file provenance leaves the repository: "${ref}".`];
  }
  try {
    const [realRoot, realFile] = await Promise.all([realpath(root), realpath(absolutePath)]);
    const realRelative = path.relative(realRoot, realFile);
    if (realRelative.startsWith("..") || path.isAbsolute(realRelative)) {
      return [`file provenance resolves outside the repository: "${ref}".`];
    }
    const contents = await readFile(absolutePath, "utf8");
    const lineCount = contents.split(/\r?\n/).length;
    if (line < 1 || line > lineCount) {
      return [`file provenance line ${line} is outside ${relativePath} (${lineCount} lines).`];
    }
  } catch {
    return [`file provenance does not exist: "${ref}".`];
  }
  return [];
}

export function mergeRegister(existingText, draftEntries) {
  let existingEntries = [];
  if (existingText !== null) {
    const parsed = parseRegister(existingText);
    if ("error" in parsed) throw codedError("unsafe_existing_register", parsed.error);
    if (parsed.warnings.length > 0) {
      throw codedError(
        "unsafe_existing_register",
        `The existing register cannot be merged without risking client content: ${parsed.warnings.join(" ")}`,
      );
    }
    const ids = new Set();
    for (const entry of parsed.entries) {
      if (ids.has(entry.id)) {
        throw codedError("unsafe_existing_register", `The existing register repeats ${entry.id}.`);
      }
      ids.add(entry.id);
    }
    existingEntries = parsed.entries;
  }

  const existingBeliefs = new Set(existingEntries.map((entry) => normalizeBelief(entry.belief)));
  const seenDrafts = new Set();
  const uniqueDrafts = draftEntries.filter((entry) => {
    const key = normalizeBelief(entry.belief);
    if (existingBeliefs.has(key) || seenDrafts.has(key)) return false;
    seenDrafts.add(key);
    return true;
  });

  let nextId = existingEntries.reduce(
    (highest, entry) => Math.max(highest, parseEntryId(entry.id) ?? 0),
    0,
  );
  const added = uniqueDrafts.map((entry) => ({ ...entry, id: formatEntryId(++nextId) }));
  const allEntries = [...existingEntries, ...added];

  if (existingText === null) {
    return { markdown: serializeRegister(added), entries: allEntries, added };
  }
  if (added.length === 0) {
    return { markdown: existingText, entries: allEntries, added };
  }

  let base = replaceOrInsertSummary(existingText, summaryLine(allEntries));
  const serializedAdded = serializeRegister(added);
  const firstEntry = serializedAdded.indexOf("## ");
  const appendedSections = serializedAdded.slice(firstEntry).trimEnd();
  if (base.endsWith("\n\n")) base += appendedSections;
  else if (base.endsWith("\n")) base += `\n${appendedSections}`;
  else base += `\n\n${appendedSections}`;
  return { markdown: `${base}\n`, entries: allEntries, added };
}

function replaceOrInsertSummary(markdown, summary) {
  const summaryPattern = /^>\s+\d+\s+beliefs?\s+·\s+\d+\s+untested\s+·\s+\d+\s+holds\s+·\s+\d+\s+refuted\s+·\s+\d+\s+verified\s*$/m;
  if (summaryPattern.test(markdown)) return markdown.replace(summaryPattern, summary);
  return markdown.replace(MARKER, `${MARKER}\n\n${summary}`);
}

export function topRisks(entries, limit = 3) {
  const weight = { high: 0, medium: 1, low: 2 };
  return [...entries]
    .sort((a, b) => weight[a.severity] - weight[b.severity] || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map(({ id, title, severity }) => ({ id, title, severity }));
}

function normalizeBelief(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function codedError(code, message, hint) {
  const error = new Error(message);
  error.code = code;
  if (hint) error.hint = hint;
  return error;
}
