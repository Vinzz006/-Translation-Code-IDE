/**
 * Folder Scan Audit & Ingestion Tracker
 *
 * Tracks every single file from raw browser scan to Source Tree inclusion:
 * 1. Raw browser files count
 * 2. Dropped files during scan (node_modules, .git, binary media, unreadable, file cap)
 * 3. Files loaded in Source Tree
 * 4. Files unchecked by default (ide-metadata, sourcemaps, unrecognized types)
 * 5. Configurable file processing cap
 */

import { ProjectFile } from "../types";
import { classifyFile, FileCategory } from "./fileClassification";

export type DropReason =
  | "node_modules"
  | "version_control"
  | "system_cache"
  | "compiled_artifact"
  | "binary_media"
  | "build_directory"
  | "virtual_environment"
  | "binary_or_unreadable"
  | "file_cap_exceeded";

export interface DroppedFileRecord {
  path: string;
  reason: DropReason;
  label: string;
  detail?: string;
}

export interface UncheckedFileRecord {
  path: string;
  category: FileCategory;
  categoryLabel: string;
  badgeClass: string;
  reason: string;
}

export interface DroppedGroupSummary {
  reason: DropReason;
  label: string;
  count: number;
  files: string[];
}

export interface UncheckedGroupSummary {
  category: FileCategory | "user_excluded";
  label: string;
  badgeClass: string;
  count: number;
  files: string[];
}

export interface FolderScanAuditReport {
  rawBrowserTotal: number;
  loadedInTreeTotal: number;
  initiallyCheckedTotal: number;
  fileCap: number; // e.g. 2500 or Infinity
  hitFileCap: boolean;
  fileCapExceededCount: number;

  droppedFiles: DroppedFileRecord[];
  droppedSummary: DroppedGroupSummary[];

  uncheckedFiles: UncheckedFileRecord[];
  uncheckedSummary: UncheckedGroupSummary[];

  timestamp: number;
}

export const DEFAULT_FILE_CAP = 2500;
export const FILE_CAP_OPTIONS = [
  { value: 500, label: "500 files" },
  { value: 1000, label: "1,000 files" },
  { value: 2500, label: "2,500 files (Default)" },
  { value: 5000, label: "5,000 files" },
  { value: 10000, label: "10,000 files" },
  { value: 0, label: "Unlimited (No Cap)" },
];

/**
 * Identify exact drop reason for an ignored or unreadable path.
 */
export function identifyDropReason(relPath: string): { reason: DropReason; label: string; detail?: string } {
  const lower = relPath.toLowerCase().replace(/\\/g, "/");
  const segments = lower.split("/").filter(Boolean);
  const filename = segments[segments.length - 1] || "";

  if (segments.includes("node_modules")) {
    return {
      reason: "node_modules",
      label: "Dependency Directory (node_modules)",
      detail: "Third-party dependencies are skipped to keep source conversion fast and focused.",
    };
  }

  if (segments.some((s) => s === "target" || s === "build" || s === "dist" || s === "out" || s === ".gradle")) {
    return {
      reason: "build_directory",
      label: "Build & Output Directory (target, build, dist)",
      detail: "Compiled build outputs and generated packaging targets are excluded from source translation.",
    };
  }

  if (segments.some((s) => s === ".venv" || s === "venv" || s === "vendor")) {
    return {
      reason: "virtual_environment",
      label: "Virtual Environment & Vendor Directory (.venv, vendor)",
      detail: "Isolated virtual environments and vendored packages are excluded from source translation.",
    };
  }

  if (segments.some((s) => s === ".git" || s === ".svn" || s === ".hg")) {
    return {
      reason: "version_control",
      label: "Version Control Metadata (.git, .svn, .hg)",
      detail: "Git and VCS internal commit logs and object trees.",
    };
  }

  if (
    segments.includes("__pycache__") ||
    filename === ".ds_store" ||
    filename === "thumbs.db"
  ) {
    return {
      reason: "system_cache",
      label: "System Cache & OS Metadata (.DS_Store, __pycache__)",
      detail: "Operating system file indexers and Python bytecode caches.",
    };
  }

  const compiledExts = [".pyc", ".class", ".o", ".obj", ".exe", ".dll", ".so", ".dylib"];
  if (compiledExts.some((ext) => filename.endsWith(ext))) {
    return {
      reason: "compiled_artifact",
      label: "Compiled Binary Artifact (.class, .pyc, .o, .exe)",
      detail: "Pre-compiled bytecode and binaries cannot be converted directly as source text.",
    };
  }

  const mediaExts = [
    ".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".pdf",
    ".woff", ".woff2", ".ttf", ".eot", ".mp3", ".mp4", ".wav", ".svgz"
  ];
  if (mediaExts.some((ext) => filename.endsWith(ext))) {
    return {
      reason: "binary_media",
      label: "Binary Asset / Media (images, fonts, audio, PDF)",
      detail: "Binary non-code assets excluded from source text translation.",
    };
  }

  return {
    reason: "binary_or_unreadable",
    label: "Binary or Unreadable File",
    detail: "File contains null bytes or could not be decoded as UTF-8 text.",
  };
}

/**
 * Builds a comprehensive audit report given raw scan numbers, loaded files, dropped files, and checked paths.
 */
export function buildFolderScanAuditReport(params: {
  rawBrowserTotal: number;
  loadedFiles: ProjectFile[];
  droppedFiles: DroppedFileRecord[];
  checkedFilePaths?: Set<string>;
  fileCap?: number;
}): FolderScanAuditReport {
  const {
    rawBrowserTotal,
    loadedFiles,
    droppedFiles,
    checkedFilePaths,
    fileCap = DEFAULT_FILE_CAP,
  } = params;

  // Group dropped files by reason
  const droppedMap = new Map<DropReason, { label: string; files: string[] }>();
  let capExceededCount = 0;

  for (const d of droppedFiles) {
    if (d.reason === "file_cap_exceeded") {
      capExceededCount++;
    }
    if (!droppedMap.has(d.reason)) {
      droppedMap.set(d.reason, { label: d.label, files: [] });
    }
    droppedMap.get(d.reason)!.files.push(d.path);
  }

  const droppedSummary: DroppedGroupSummary[] = Array.from(droppedMap.entries()).map(
    ([reason, info]) => ({
      reason,
      label: info.label,
      count: info.files.length,
      files: info.files,
    })
  );

  // Group unchecked files
  const uncheckedFiles: UncheckedFileRecord[] = [];
  const uncheckedMap = new Map<string, { label: string; badgeClass: string; files: string[] }>();

  for (const file of loadedFiles) {
    const isChecked = checkedFilePaths ? checkedFilePaths.has(file.path) : true;
    if (!isChecked) {
      const classification = classifyFile(file.path, file.content);
      const categoryKey = classification.category;
      
      let categoryLabel = "";
      if (categoryKey === "ide-metadata") {
        categoryLabel = "IDE & Build Tool Metadata (.settings/*, org.eclipse.*, .jsdtscope)";
      } else if (categoryKey === "sourcemap") {
        categoryLabel = "Auto-Generated Source Maps (*.map)";
      } else if (categoryKey === "unrecognized") {
        categoryLabel = "Unrecognized File Type (unknown extension or format)";
      } else {
        categoryLabel = `User Excluded (${classification.label})`;
      }

      uncheckedFiles.push({
        path: file.path,
        category: classification.category,
        categoryLabel,
        badgeClass: classification.badgeClass,
        reason: classification.reason,
      });

      if (!uncheckedMap.has(categoryKey)) {
        uncheckedMap.set(categoryKey, {
          label: categoryLabel,
          badgeClass: classification.badgeClass,
          files: [],
        });
      }
      uncheckedMap.get(categoryKey)!.files.push(file.path);
    }
  }

  const uncheckedSummary: UncheckedGroupSummary[] = Array.from(uncheckedMap.entries()).map(
    ([category, info]) => ({
      category: category as FileCategory,
      label: info.label,
      badgeClass: info.badgeClass,
      count: info.files.length,
      files: info.files,
    })
  );

  return {
    rawBrowserTotal,
    loadedInTreeTotal: loadedFiles.length,
    initiallyCheckedTotal: checkedFilePaths ? checkedFilePaths.size : loadedFiles.length,
    fileCap,
    hitFileCap: capExceededCount > 0,
    fileCapExceededCount: capExceededCount,
    droppedFiles,
    droppedSummary,
    uncheckedFiles,
    uncheckedSummary,
    timestamp: Date.now(),
  };
}

/**
 * Format audit report as Markdown text for easy copying.
 */
export function formatAuditReportAsMarkdown(report: FolderScanAuditReport): string {
  const lines: string[] = [];
  lines.push("# Code Transition IDE — Folder Ingestion Audit Report");
  lines.push(`Generated: ${new Date(report.timestamp).toLocaleString()}`);
  lines.push("");
  lines.push("## Summary of Counts");
  lines.push(`- Raw Browser Files Detected: ${report.rawBrowserTotal.toLocaleString()}`);
  lines.push(`- Loaded in Source Tree: ${report.loadedInTreeTotal.toLocaleString()}`);
  lines.push(`- Dropped During Scan: ${report.droppedFiles.length.toLocaleString()}`);
  lines.push(`- Included for Conversion: ${report.initiallyCheckedTotal.toLocaleString()}`);
  lines.push(`- Unchecked by Default: ${report.uncheckedFiles.length.toLocaleString()}`);
  lines.push(`- Configured File Cap: ${report.fileCap === 0 ? "Unlimited" : report.fileCap.toLocaleString() + " files"}`);
  if (report.hitFileCap) {
    lines.push(`  ⚠️ File cap was reached: ${report.fileCapExceededCount.toLocaleString()} files excluded by limit.`);
  }
  lines.push("");

  lines.push("## Dropped Files Breakdown");
  if (report.droppedSummary.length === 0) {
    lines.push("No files were dropped during scanning.");
  } else {
    for (const group of report.droppedSummary) {
      lines.push(`### ${group.label} (${group.count.toLocaleString()} files)`);
      group.files.slice(0, 50).forEach((f) => lines.push(`- ${f}`));
      if (group.files.length > 50) {
        lines.push(`- ...and ${group.files.length - 50} more files`);
      }
      lines.push("");
    }
  }

  lines.push("## Unchecked Files Breakdown");
  if (report.uncheckedSummary.length === 0) {
    lines.push("All loaded files are currently included for conversion.");
  } else {
    for (const group of report.uncheckedSummary) {
      lines.push(`### ${group.label} (${group.count.toLocaleString()} files)`);
      group.files.slice(0, 50).forEach((f) => lines.push(`- ${f}`));
      if (group.files.length > 50) {
        lines.push(`- ...and ${group.files.length - 50} more files`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}
