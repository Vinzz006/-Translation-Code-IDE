import JSZip from "jszip";
import { ProjectFile } from "../types";
import { SUPPORTED_LANGUAGES } from "../data/presets";
import { flattenRedundantPathWrappers } from "./treeUtils";
import { classifyFile, classifyFileType, FileCategory, FileClassificationResult } from "./fileClassification";
import {
  identifyDropReason,
  buildFolderScanAuditReport,
  FolderScanAuditReport,
  DroppedFileRecord,
  DEFAULT_FILE_CAP,
} from "./scanAudit";

export { classifyFile, classifyFileType, type FileCategory, type FileClassificationResult };

let activeFileCap: number = DEFAULT_FILE_CAP;

export function getFileProcessingCap(): number {
  return activeFileCap;
}

export function setFileProcessingCap(cap: number): void {
  activeFileCap = cap;
}

let lastScanAuditReport: FolderScanAuditReport | null = null;

export function getLastScanAuditReport(): FolderScanAuditReport | null {
  return lastScanAuditReport;
}

export function setLastScanAuditReport(report: FolderScanAuditReport | null): void {
  lastScanAuditReport = report;
}

/**
 * Language extensions mapped to SUPPORTED_LANGUAGES.
 * Adding an extension here or in presets.ts automatically makes it scannable.
 */
export const LANGUAGE_EXTENSIONS_MAP: Record<string, string[]> = {
  python: [".py", ".pyw", ".ipynb"],
  javascript: [".js", ".jsx", ".mjs", ".cjs"],
  typescript: [".ts", ".tsx", ".mts", ".cts"],
  html: [".html", ".htm", ".xhtml"],
  java: [".java"],
  go: [".go"],
  rust: [".rs"],
  cpp: [".cpp", ".c", ".cc", ".cxx", ".h", ".hpp", ".hxx"],
  csharp: [".cs", ".csx"],
  ruby: [".rb", ".erb", ".rake"],
  php: [".php", ".phtml", ".php5", ".php7", ".php8"],
  kotlin: [".kt", ".kts"],
  swift: [".swift"],
  bash: [".sh", ".bash", ".zsh"],
  sql: [".sql"],
  jsp: [".jsp", ".jspx", ".jspf", ".tag"],
};

/**
 * Recognized project configuration and web stylesheet / document extensions.
 */
export const PROJECT_CONFIG_EXTENSIONS: string[] = [
  ".json", ".yaml", ".yml", ".toml", ".xml", ".env", ".properties",
  ".ini", ".conf", ".cfg", ".gradle", ".mod", ".sum", ".lock",
  ".css", ".scss", ".sass", ".less", ".svg", ".txt", ".md", ".markdown"
];

/**
 * Standard known configuration and build filenames without regular extensions.
 */
export const KNOWN_CONFIG_FILENAMES: Set<string> = new Set([
  "dockerfile", "makefile", "procfile", "gemfile", "pipfile",
  "license", "readme", ".gitignore", ".env", ".editorconfig",
  "web.xml", "pom.xml", "build.gradle", "settings.gradle",
  "go.mod", "go.sum", "cargo.toml", "cargo.lock", "package.json", "tsconfig.json"
]);

/**
 * All recognized programming language extensions dynamically derived from SUPPORTED_LANGUAGES.
 */
export const ALL_SUPPORTED_LANGUAGE_EXTENSIONS: string[] = Array.from(
  new Set(
    SUPPORTED_LANGUAGES.flatMap((lang) => {
      const extra = LANGUAGE_EXTENSIONS_MAP[lang.id] || [];
      return [lang.ext.toLowerCase(), ...extra.map((e) => e.toLowerCase())];
    })
  )
);

/**
 * Complete set of recognized code, configuration, and web extensions.
 */
export const ALL_RECOGNIZED_EXTENSIONS: Set<string> = new Set([
  ...ALL_SUPPORTED_LANGUAGE_EXTENSIONS,
  ...PROJECT_CONFIG_EXTENSIONS.map((e) => e.toLowerCase()),
]);

/**
 * Check if a file is a recognized project file (source code, config, IDE metadata, or sourcemap).
 * Only returns false if the file is completely unrecognized.
 */
export function isRecognizedProjectFile(path: string): boolean {
  if (!path) return false;
  const classification = classifyFile(path);
  return classification.category !== "unrecognized";
}

/**
 * Ignored paths (system metadata, caches, version control, and compiled binaries).
 */
export function shouldIgnorePath(relPath: string): boolean {
  if (!relPath) return true;
  const lower = relPath.toLowerCase().replace(/\\/g, "/");

  // Skip internal VCS directories, dependencies, build outputs, and OS metadata
  const segments = lower.split("/");
  if (
    segments.some(
      (seg) =>
        seg === "node_modules" ||
        seg === ".git" ||
        seg === "__pycache__" ||
        seg === ".svn" ||
        seg === ".hg" ||
        seg === "target" ||
        seg === "build" ||
        seg === "dist" ||
        seg === "out" ||
        seg === ".gradle" ||
        seg === ".venv" ||
        seg === "venv" ||
        seg === "vendor"
    )
  ) {
    return true;
  }

  const filename = segments[segments.length - 1] || "";
  if (filename === ".ds_store" || filename === "thumbs.db") {
    return true;
  }

  // Skip compiled binary artifacts and binary media that cannot be code
  const binaryExts = [
    ".pyc", ".class", ".o", ".obj", ".exe", ".dll", ".so", ".dylib",
    ".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".pdf",
    ".woff", ".woff2", ".ttf", ".eot", ".mp3", ".mp4", ".wav"
  ];

  return binaryExts.some((ext) => filename.endsWith(ext));
}

/**
 * Determine default checked files:
 * - Source code and active configuration files are checked by default.
 * - IDE metadata (e.g. org.eclipse.*, .settings/*), source maps (*.map),
 *   and unrecognized files remain visible in the tree but are unchecked by default.
 */
export function getInitialCheckedFilePaths(files: ProjectFile[]): Set<string> {
  const checked = new Set<string>();
  for (const file of files) {
    const classification = classifyFile(file.path, file.content);
    if (classification.shouldConvert) {
      checked.add(file.path);
    }
  }
  // Fallback: if no files qualify, check all so the user isn't blocked
  if (checked.size === 0 && files.length > 0) {
    files.forEach((f) => checked.add(f.path));
  }
  return checked;
}

/**
 * Scan a FileList (from folder or file inputs, or zip files).
 * Unpacks zip archives automatically, includes all readable files,
 * never silently drops files with unrecognized extensions, and
 * records a full audit log of all dropped/filtered items.
 */
export async function scanUploadedFileList(
  fileList: FileList | File[],
  options?: { fileCap?: number }
): Promise<ProjectFile[]> {
  const cap = options?.fileCap !== undefined ? options.fileCap : activeFileCap;
  const loadedFiles: ProjectFile[] = [];
  const droppedFiles: DroppedFileRecord[] = [];
  const rawTotal = fileList.length;

  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    const relPath = file.webkitRelativePath || file.name;

    if (shouldIgnorePath(relPath)) {
      const reasonInfo = identifyDropReason(relPath);
      droppedFiles.push({ path: relPath, ...reasonInfo });
      continue;
    }

    if (cap > 0 && loadedFiles.length >= cap) {
      droppedFiles.push({
        path: relPath,
        reason: "file_cap_exceeded",
        label: "Hit File Cap Limit",
        detail: `Exceeded file processing cap of ${cap.toLocaleString()} files`,
      });
      continue;
    }

    const lowerName = file.name.toLowerCase();

    // Check if this is a zip archive (e.g. notes-jsp-app.zip)
    if (lowerName.endsWith(".zip")) {
      try {
        const buffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buffer);
        const zipLoaded: ProjectFile[] = [];

        for (const [entryPath, zipEntry] of Object.entries(zip.files)) {
          if (zipEntry.dir) continue;
          if (shouldIgnorePath(entryPath)) {
            const reasonInfo = identifyDropReason(entryPath);
            droppedFiles.push({ path: entryPath, ...reasonInfo });
            continue;
          }

          if (cap > 0 && loadedFiles.length + zipLoaded.length >= cap) {
            droppedFiles.push({
              path: entryPath,
              reason: "file_cap_exceeded",
              label: "Hit File Cap Limit",
              detail: `Exceeded file processing cap of ${cap.toLocaleString()} files`,
            });
            continue;
          }

          try {
            const content = await zipEntry.async("text");
            // Basic sanity check to avoid reading raw binary blobs
            if (!content.includes("\0")) {
              zipLoaded.push({
                path: entryPath.replace(/\\/g, "/").replace(/^\/+/, ""),
                content,
              });
            } else {
              droppedFiles.push({
                path: entryPath,
                reason: "binary_or_unreadable",
                label: "Binary or Unreadable File",
                detail: "Zip entry contains null bytes or binary content",
              });
            }
          } catch (zipErr) {
            droppedFiles.push({
              path: entryPath,
              reason: "binary_or_unreadable",
              label: "Binary or Unreadable File",
              detail: `Could not decode zip entry: ${zipErr}`,
            });
          }
        }

        // If all files share a single common root folder (e.g. notes-jsp-app/...), strip it
        if (zipLoaded.length > 0) {
          const splitList = zipLoaded.map((f) => f.path.split("/").filter(Boolean));
          if (splitList.every((segs) => segs.length >= 2)) {
            const firstDir = splitList[0][0];
            if (splitList.every((segs) => segs[0] === firstDir)) {
              zipLoaded.forEach((f) => {
                f.path = f.path.split("/").filter(Boolean).slice(1).join("/");
              });
            }
          }
          loadedFiles.push(...zipLoaded);
        }
      } catch (err) {
        droppedFiles.push({
          path: relPath,
          reason: "binary_or_unreadable",
          label: "Binary or Unreadable File",
          detail: `Could not unpack zip archive: ${err}`,
        });
      }
      continue;
    }

    // Regular file: read content
    try {
      const text = await file.text();
      // Ensure file is text readable (no null bytes)
      if (!text.includes("\0")) {
        loadedFiles.push({ path: relPath, content: text });
      } else {
        droppedFiles.push({
          path: relPath,
          reason: "binary_or_unreadable",
          label: "Binary or Unreadable File",
          detail: "Contains binary data or null bytes",
        });
      }
    } catch (err) {
      droppedFiles.push({
        path: relPath,
        reason: "binary_or_unreadable",
        label: "Binary or Unreadable File",
        detail: `Could not read file: ${err}`,
      });
    }
  }

  const initialChecked = getInitialCheckedFilePaths(loadedFiles);
  const auditReport = buildFolderScanAuditReport({
    rawBrowserTotal: rawTotal,
    loadedFiles,
    droppedFiles,
    checkedFilePaths: initialChecked,
    fileCap: cap,
  });

  lastScanAuditReport = auditReport;
  (loadedFiles as any).auditReport = auditReport;

  return loadedFiles;
}

/**
 * Recursively scan dropped items from DragEvent.
 * Supports directory traversal, individual files, and zip archives.
 */
export async function scanDroppedItems(
  dataTransfer: DataTransfer,
  options?: { fileCap?: number }
): Promise<ProjectFile[]> {
  const items = dataTransfer.items;
  if (!items || items.length === 0) {
    if (dataTransfer.files && dataTransfer.files.length > 0) {
      return scanUploadedFileList(dataTransfer.files, options);
    }
    return [];
  }

  const cap = options?.fileCap !== undefined ? options.fileCap : activeFileCap;
  const loadedFiles: ProjectFile[] = [];
  const droppedFiles: DroppedFileRecord[] = [];
  let rawCount = 0;

  const readEntry = async (entry: any, currentPath: string = ""): Promise<void> => {
    if (!entry) return;

    if (entry.isFile) {
      rawCount++;
      const file: File = await new Promise((resolve, reject) => {
        entry.file(resolve, reject);
      });

      const fullPath = currentPath ? `${currentPath}/${file.name}` : file.name;
      if (shouldIgnorePath(fullPath)) {
        const reasonInfo = identifyDropReason(fullPath);
        droppedFiles.push({ path: fullPath, ...reasonInfo });
        return;
      }

      if (cap > 0 && loadedFiles.length >= cap) {
        droppedFiles.push({
          path: fullPath,
          reason: "file_cap_exceeded",
          label: "Hit File Cap Limit",
          detail: `Exceeded file processing cap of ${cap.toLocaleString()} files`,
        });
        return;
      }

      const lowerName = file.name.toLowerCase();

      // Check if dropped file is a zip archive
      if (lowerName.endsWith(".zip")) {
        try {
          const buffer = await file.arrayBuffer();
          const zip = await JSZip.loadAsync(buffer);
          const zipLoaded: ProjectFile[] = [];

          for (const [entryPath, zipEntry] of Object.entries(zip.files)) {
            if (zipEntry.dir) continue;
            if (shouldIgnorePath(entryPath)) {
              const reasonInfo = identifyDropReason(entryPath);
              droppedFiles.push({ path: entryPath, ...reasonInfo });
              continue;
            }

            if (cap > 0 && loadedFiles.length + zipLoaded.length >= cap) {
              droppedFiles.push({
                path: entryPath,
                reason: "file_cap_exceeded",
                label: "Hit File Cap Limit",
                detail: `Exceeded file processing cap of ${cap.toLocaleString()} files`,
              });
              continue;
            }

            try {
              const content = await zipEntry.async("text");
              if (!content.includes("\0")) {
                zipLoaded.push({
                  path: entryPath.replace(/\\/g, "/").replace(/^\/+/, ""),
                  content,
                });
              } else {
                droppedFiles.push({
                  path: entryPath,
                  reason: "binary_or_unreadable",
                  label: "Binary or Unreadable File",
                  detail: "Contains binary data or null bytes",
                });
              }
            } catch (zipErr) {
              droppedFiles.push({
                path: entryPath,
                reason: "binary_or_unreadable",
                label: "Binary or Unreadable File",
                detail: `Could not decode zip entry: ${zipErr}`,
              });
            }
          }

          if (zipLoaded.length > 0) {
            const splitList = zipLoaded.map((f) => f.path.split("/").filter(Boolean));
            if (splitList.every((segs) => segs.length >= 2)) {
              const firstDir = splitList[0][0];
              if (splitList.every((segs) => segs[0] === firstDir)) {
                zipLoaded.forEach((f) => {
                  f.path = f.path.split("/").filter(Boolean).slice(1).join("/");
                });
              }
            }
            zipLoaded.forEach((f) => {
              const finalPath = currentPath ? `${currentPath}/${f.path}` : f.path;
              loadedFiles.push({ path: finalPath, content: f.content });
            });
          }
        } catch (err) {
          droppedFiles.push({
            path: fullPath,
            reason: "binary_or_unreadable",
            label: "Binary or Unreadable File",
            detail: `Could not unpack dropped zip: ${err}`,
          });
        }
        return;
      }

      // Read as text
      try {
        const text = await file.text();
        if (!text.includes("\0")) {
          loadedFiles.push({ path: fullPath, content: text });
        } else {
          droppedFiles.push({
            path: fullPath,
            reason: "binary_or_unreadable",
            label: "Binary or Unreadable File",
            detail: "Contains binary data or null bytes",
          });
        }
      } catch (err) {
        droppedFiles.push({
          path: fullPath,
          reason: "binary_or_unreadable",
          label: "Binary or Unreadable File",
          detail: `Could not read file: ${err}`,
        });
      }
    } else if (entry.isDirectory) {
      if (
        entry.name === "node_modules" ||
        entry.name === ".git" ||
        entry.name === "__pycache__" ||
        entry.name === ".svn"
      ) {
        droppedFiles.push({
          path: currentPath ? `${currentPath}/${entry.name}` : entry.name,
          reason: entry.name === "node_modules" ? "node_modules" : entry.name === "__pycache__" ? "system_cache" : "version_control",
          label: entry.name === "node_modules" ? "Dependency Directory (node_modules)" : entry.name === "__pycache__" ? "System Cache (__pycache__)" : "Version Control Metadata",
          detail: "Skipped whole ignored directory tree",
        });
        return;
      }

      const dirReader = entry.createReader();
      const nextPath = currentPath ? `${currentPath}/${entry.name}` : entry.name;

      // Chrome readEntries returns up to 100 entries per call, loop until empty
      let hasMore = true;
      while (hasMore) {
        const entries: any[] = await new Promise((resolve) => {
          dirReader.readEntries(resolve, () => resolve([]));
        });
        if (entries.length === 0) {
          hasMore = false;
        } else {
          for (const child of entries) {
            await readEntry(child, nextPath);
          }
        }
      }
    }
  };

  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
    if (entry) {
      await readEntry(entry);
    }
  }

  // Fallback to dataTransfer.files if webkitGetAsEntry produced nothing
  if (loadedFiles.length === 0 && dataTransfer.files && dataTransfer.files.length > 0) {
    return scanUploadedFileList(dataTransfer.files, options);
  }

  const initialChecked = getInitialCheckedFilePaths(loadedFiles);
  const auditReport = buildFolderScanAuditReport({
    rawBrowserTotal: rawCount || (loadedFiles.length + droppedFiles.length),
    loadedFiles,
    droppedFiles,
    checkedFilePaths: initialChecked,
    fileCap: cap,
  });

  lastScanAuditReport = auditReport;
  (loadedFiles as any).auditReport = auditReport;

  return loadedFiles;
}
