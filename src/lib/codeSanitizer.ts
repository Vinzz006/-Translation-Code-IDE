import { ProjectFile } from "../types";

const MARKDOWN_OR_YAML_EXT = /\.(md|markdown|mdx|yml|yaml|txt|rst)$/i;
const SQL_EXT = /\.sql$/i;

const FENCE_LINE_REGEX = /^[ \t]*```[a-zA-Z0-9_+#.-]*[ \t]*$/;
const CLOSING_FENCE_LINE_REGEX = /^[ \t]*```[ \t]*$/;
const HORIZONTAL_RULE_LINE_REGEX = /^[ \t]*(?:-{3,}|\*{3,}|={3,})[ \t]*$/;

/**
 * Heuristic check for whether a line looks like real source code
 * (so a stray `---` placed between two valid code blocks removes only the rule,
 * while a trailing `---` followed by explanatory prose truncates the prose).
 */
function looksLikeCodeLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Clear Markdown prose / headings / notes
  if (/^(?:#{1,6}\s|>\s|\*\*[A-Za-z]|[-*•]\s+(?:[A-Z]|[a-z])|note:|explanation:|summary:|changes:|todo:|usage:|run:|here\s+(?:is|are)|this\s+(?:file|component|module|code|class|endpoint)|the\s+above)/i.test(trimmed)) {
    return false;
  }
  // Clear source code keywords/tokens
  if (
    /^(?:import|export|from|const|let|var|function|async|class|interface|type|enum|return|if|else|for|while|switch|try|catch|package|public|private|protected|final|static|def|fn|func|struct|impl|use|mod|@|<!DOCTYPE|<html|<head|<body|<div|<script|<style|\.|\/\*|\/\/|\*\/|<!--)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  // Ends with code punctuation or contains strong code syntax
  if (/[;{}()=><[\]]/.test(trimmed) && !/^[A-Za-z][A-Za-z0-9\s,'".:()-]+\.$/.test(trimmed)) {
    return true;
  }
  return false;
}

function isTrailingProseAfterRule(lines: string[], ruleIndex: number): boolean {
  const after = lines.slice(ruleIndex + 1);
  let nonEmptyCount = 0;
  let codeLikeCount = 0;

  for (const line of after) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (HORIZONTAL_RULE_LINE_REGEX.test(trimmed) || CLOSING_FENCE_LINE_REGEX.test(trimmed)) {
      continue;
    }
    nonEmptyCount++;
    if (looksLikeCodeLine(trimmed)) {
      codeLikeCount++;
    }
  }

  // Only blank lines / rules / fences after separator -> definitely safe to truncate
  if (nonEmptyCount === 0) return true;
  // No code-looking lines after separator -> explanatory prose, safe to truncate
  return codeLikeCount === 0;
}

/**
 * Deterministically sanitizes LLM-generated file content by:
 * 1. Stripping leading/trailing Markdown code fences (e.g. ```tsx ... ```),
 *    including trailing prose after the closing fence.
 * 2. Removing stray standalone Markdown horizontal rules (`---`, `***`, `===`)
 *    and truncating trailing prose that appears after a trailing rule.
 */
export function sanitizeGeneratedCode(rawContent: string, filePath?: string): string {
  if (typeof rawContent !== "string") return "";

  const normalized = rawContent
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Strip stray @@@ delimiter lines or trailing/leading @@@ markers from all files
    .replace(/@@@\s*(?:FILE:[^\n@]*|START_CMD:[^\n@]*|PREVIEW_MOCK_API|END_PREVIEW_MOCK_API)\s*@@@/gi, "")
    .replace(/^[ \t]*@@@[ \t]*$/gm, "")
    .replace(/[ \t]*@@@[ \t]*$/g, "");
  if (!normalized.trim()) return "";

  const pathStr = (filePath || "").trim();
  const isDocOrYaml = pathStr ? MARKDOWN_OR_YAML_EXT.test(pathStr) : false;
  const isSql = pathStr ? SQL_EXT.test(pathStr) : false;

  // Preserve Markdown docs, YAML frontmatter/documents, and plain text as-is
  if (isDocOrYaml) {
    return normalized.trim();
  }

  let lines = normalized.split("\n");

  // Trim leading/trailing empty lines first
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();

  if (lines.length === 0) return "";

  // 1. Strip outer Markdown code fence (handles trailing `---` and prose after closing fence)
  if (FENCE_LINE_REGEX.test(lines[0])) {
    lines.shift();
    let closingIdx = -1;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (CLOSING_FENCE_LINE_REGEX.test(lines[i])) {
        closingIdx = i;
        break;
      }
    }
    if (closingIdx !== -1) {
      lines = lines.slice(0, closingIdx);
    }
  } else {
    // Strip stray trailing closing fence line if present at the end
    while (lines.length > 0 && CLOSING_FENCE_LINE_REGEX.test(lines[lines.length - 1])) {
      lines.pop();
    }
    // Strip stray leading fence line if present
    while (lines.length > 0 && FENCE_LINE_REGEX.test(lines[0])) {
      lines.shift();
    }
  }

  // Re-trim blank lines after fence removal
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();

  // 2. Remove stray standalone Markdown horizontal rules (`---`, `***`, `===`)
  //    and truncate trailing prose after a trailing separator line.
  //    (Skip rule removal for SQL files where `---` can be a valid SQL comment.)
  if (!isSql) {
    const cleaned: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (HORIZONTAL_RULE_LINE_REGEX.test(line)) {
        if (isTrailingProseAfterRule(lines, i)) {
          break;
        }
        // Stray mid-file rule: skip just the separator line
        continue;
      }
      cleaned.push(line);
    }
    lines = cleaned;
  }

  // Final cleanup of stray fences & surrounding blank lines
  while (lines.length > 0 && (lines[0].trim() === "" || FENCE_LINE_REGEX.test(lines[0]))) {
    lines.shift();
  }
  while (
    lines.length > 0 &&
    (lines[lines.length - 1].trim() === "" || CLOSING_FENCE_LINE_REGEX.test(lines[lines.length - 1]))
  ) {
    lines.pop();
  }

  return lines.join("\n").trim();
}

/**
 * Sanitizes every file in a ProjectFile array in a single pass.
 */
export function sanitizeProjectFiles(files: ProjectFile[]): ProjectFile[] {
  if (!Array.isArray(files)) return [];
  return files.map((file) => ({
    ...file,
    content: sanitizeGeneratedCode(file.content || "", file.path),
  }));
}
