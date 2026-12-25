import { ProjectFile } from "../types";
import { apiUrl } from "./apiConfig";
import { reconcileTargetScaffold } from "./scaffold";
import { downloadFilesAsZip } from "./zipUtils";
import { sanitizeProjectFiles } from "./codeSanitizer";
import type { PreviewMockApiMap } from "./mockSeedExtractor";

export interface BatchOptions {
  batchSize: number; // e.g. 20, 30, 50, 75 (default: 30)
  maxRetries: number; // default: 3
  concurrency: number; // default: 2 (limit concurrency to avoid server overload)
  groupByFolder?: boolean; // default: true
}

export interface FileBatch {
  id: string;
  batchIndex: number; // 0-based
  batchNumber: number; // 1-based
  totalBatches: number;
  label: string;
  folderPath: string;
  files: ProjectFile[];
  status: "pending" | "processing" | "completed" | "failed";
  attempts: number;
  maxAttempts: number;
  outputFiles: ProjectFile[];
  error?: string;
  duration?: number;
}

export interface FailedFileInfo {
  path: string;
  batchNumber: number;
  batchLabel: string;
  reason: string;
}

export interface BatchConversionProgress {
  totalBatches: number;
  completedBatches: number;
  failedBatches: number;
  currentBatchIndex: number;
  currentBatchNumber: number;
  currentBatchLabel: string;
  totalSourceFiles: number;
  convertedFilesCount: number;
  failedFilesCount: number;
  percent: number;
  statusText: string;
  isProcessing: boolean;
  isCompleted: boolean;
  hasErrors: boolean;
  failedFiles: FailedFileInfo[];
  elapsedSeconds: number;
}

export interface BatchConversionResult {
  success: boolean;
  isPartial: boolean;
  totalSourceFiles: number;
  convertedSourceFilesCount: number;
  failedSourceFilesCount: number;
  totalOutputFilesCount: number;
  failedFiles: FailedFileInfo[];
  batches: FileBatch[];
  allOutputFiles: ProjectFile[];
  previewMockApi?: PreviewMockApiMap;
  startCmd?: string;
  terminalOutput?: string;
  duration: number;
  summary: {
    totalFilesTargeted: number;
    totalFilesConverted: number;
    totalFilesFailed: number;
    totalZipFiles: number;
  };
}

export const DEFAULT_BATCH_OPTIONS: BatchOptions = {
  batchSize: 4,
  maxRetries: 3,
  concurrency: 1,
  groupByFolder: true,
};

export const BATCH_SIZE_OPTIONS = [
  { value: 2, label: "2 files / batch (Safest for huge files)" },
  { value: 4, label: "4 files / batch (Default • Recommended)" },
  { value: 8, label: "8 files / batch (Balanced)" },
  { value: 15, label: "15 files / batch (High throughput)" },
];

const MAX_BATCH_CHARS = 15000;
const FRONTEND_REQUEST_TIMEOUT_MS = 420000; // 7 min (> backend worst-case retries + fallbacks)

/**
 * Extracts shared class names, API routes, and function signatures from translated files
 * so subsequent batches stay consistent.
 */
function extractSharedSymbols(files: ProjectFile[]): string[] {
  const symbols: string[] = [];
  const patterns = [
    /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function|class|interface|type|enum)\s+[A-Za-z0-9_]+[^\n{]*/gm,
    /^\s*(?:def|class|async\s+def)\s+[A-Za-z0-9_]+\s*\([^)]*\)[^\n:]*/gm,
    /^\s*(?:@app\.|@router\.|app\.|router\.)(?:get|post|put|delete|patch)\s*\([^\n)]+\)/gim,
    /^\s*@(?:GetMapping|PostMapping|PutMapping|DeleteMapping|RequestMapping)\s*\([^\n)]+\)/gm,
  ];
  for (const f of files) {
    for (const pat of patterns) {
      const matches = f.content.match(pat);
      if (matches) {
        for (const m of matches) {
          const line = `${f.path}: ${m.trim()}`;
          if (!symbols.includes(line)) symbols.push(line);
          if (symbols.length >= 60) return symbols;
        }
      }
    }
  }
  return symbols;
}

/**
 * Splits a list of project files into semantic batches grouped by directory/module
 * so that related files are translated together with shared context.
 */
export function splitFilesIntoBatches(
  files: ProjectFile[],
  options: Partial<BatchOptions> = {}
): FileBatch[] {
  const batchSize = Math.max(1, options.batchSize || DEFAULT_BATCH_OPTIONS.batchSize);
  const groupByFolder = options.groupByFolder !== false;

  if (!files || files.length === 0) return [];

  // Normalize paths and sort alphabetically so sibling files stay together
  const sortedFiles = [...files].sort((a, b) => {
    const normA = a.path.replace(/\\/g, "/");
    const normB = b.path.replace(/\\/g, "/");
    return normA.localeCompare(normB);
  });

  if (!groupByFolder) {
    // Simple sequential chunking respecting batchSize and MAX_BATCH_CHARS (never skipping >15k single files)
    const batches: FileBatch[] = [];
    let chunk: ProjectFile[] = [];
    let chunkChars = 0;
    for (const f of sortedFiles) {
      const fChars = f.content?.length || 0;
      if (chunk.length > 0 && (chunk.length >= batchSize || chunkChars + fChars > MAX_BATCH_CHARS)) {
        const batchIdx = batches.length;
        batches.push({
          id: `batch-${batchIdx + 1}`,
          batchIndex: batchIdx,
          batchNumber: batchIdx + 1,
          totalBatches: 0,
          label: `Batch ${batchIdx + 1} (${chunk.length} files)`,
          folderPath: "root",
          files: chunk,
          status: "pending",
          attempts: 0,
          maxAttempts: options.maxRetries || 3,
          outputFiles: [],
        });
        chunk = [];
        chunkChars = 0;
      }
      chunk.push(f);
      chunkChars += fChars;
    }
    if (chunk.length > 0) {
      const batchIdx = batches.length;
      batches.push({
        id: `batch-${batchIdx + 1}`,
        batchIndex: batchIdx,
        batchNumber: batchIdx + 1,
        totalBatches: 0,
        label: `Batch ${batchIdx + 1} (${chunk.length} files)`,
        folderPath: "root",
        files: chunk,
        status: "pending",
        attempts: 0,
        maxAttempts: options.maxRetries || 3,
        outputFiles: [],
      });
    }
    for (const b of batches) b.totalBatches = batches.length;
    return batches;
  }

  // Group files by parent directory
  const folderGroups = new Map<string, ProjectFile[]>();
  for (const f of sortedFiles) {
    const normPath = f.path.replace(/\\/g, "/");
    const lastSlash = normPath.lastIndexOf("/");
    const folder = lastSlash >= 0 ? normPath.slice(0, lastSlash) : "root";
    if (!folderGroups.has(folder)) {
      folderGroups.set(folder, []);
    }
    folderGroups.get(folder)!.push(f);
  }

  // Pack folder groups into batches of approximately batchSize and <= MAX_BATCH_CHARS
  const batches: FileBatch[] = [];
  let currentAccumulator: ProjectFile[] = [];
  let currentFolders: string[] = [];
  let currentChars = 0;

  const flushAccumulator = () => {
    if (currentAccumulator.length === 0) return;
    const batchIdx = batches.length;
    const label =
      currentFolders.length === 1
        ? `${currentFolders[0]}/ (${currentAccumulator.length} files)`
        : currentFolders.length <= 3
        ? `${currentFolders.map((f) => f.split("/").pop()).join(", ")} (${currentAccumulator.length} files)`
        : `${currentFolders[0]} + ${currentFolders.length - 1} folders (${currentAccumulator.length} files)`;

    batches.push({
      id: `batch-${batchIdx + 1}`,
      batchIndex: batchIdx,
      batchNumber: batchIdx + 1,
      totalBatches: 0, // will be patched below
      label,
      folderPath: currentFolders[0] || "root",
      files: [...currentAccumulator],
      status: "pending",
      attempts: 0,
      maxAttempts: options.maxRetries || 3,
      outputFiles: [],
    });

    currentAccumulator = [];
    currentFolders = [];
    currentChars = 0;
  };

  for (const [folder, groupFiles] of folderGroups.entries()) {
    const groupChars = groupFiles.reduce((sum, f) => sum + (f.content?.length || 0), 0);
    // If a single folder exceeds batchSize or MAX_BATCH_CHARS, chunk that folder
    if (groupFiles.length > batchSize || groupChars > MAX_BATCH_CHARS) {
      flushAccumulator();
      let subChunk: ProjectFile[] = [];
      let subChars = 0;
      let subIndex = 1;
      for (const gf of groupFiles) {
        const gfChars = gf.content?.length || 0;
        if (subChunk.length > 0 && (subChunk.length >= batchSize || subChars + gfChars > MAX_BATCH_CHARS)) {
          const batchIdx = batches.length;
          batches.push({
            id: `batch-${batchIdx + 1}`,
            batchIndex: batchIdx,
            batchNumber: batchIdx + 1,
            totalBatches: 0,
            label: `${folder}/ [part ${subIndex}] (${subChunk.length} files)`,
            folderPath: folder,
            files: subChunk,
            status: "pending",
            attempts: 0,
            maxAttempts: options.maxRetries || 3,
            outputFiles: [],
          });
          subChunk = [];
          subChars = 0;
          subIndex++;
        }
        subChunk.push(gf);
        subChars += gfChars;
      }
      if (subChunk.length > 0) {
        const batchIdx = batches.length;
        batches.push({
          id: `batch-${batchIdx + 1}`,
          batchIndex: batchIdx,
          batchNumber: batchIdx + 1,
          totalBatches: 0,
          label: subIndex > 1 ? `${folder}/ [part ${subIndex}] (${subChunk.length} files)` : `${folder}/ (${subChunk.length} files)`,
          folderPath: folder,
          files: subChunk,
          status: "pending",
          attempts: 0,
          maxAttempts: options.maxRetries || 3,
          outputFiles: [],
        });
      }
    } else {
      // If adding this folder would exceed batchSize or MAX_BATCH_CHARS, flush previous
      if (
        currentAccumulator.length > 0 &&
        (currentAccumulator.length + groupFiles.length > batchSize || currentChars + groupChars > MAX_BATCH_CHARS)
      ) {
        flushAccumulator();
      }
      currentAccumulator.push(...groupFiles);
      currentChars += groupChars;
      if (!currentFolders.includes(folder)) {
        currentFolders.push(folder);
      }
    }
  }

  flushAccumulator();

  // Patch totalBatches count
  const total = batches.length;
  for (const b of batches) {
    b.totalBatches = total;
  }

  return batches;
}

/**
 * Normalizes relative file paths so that original directory hierarchy is preserved
 */
export function preserveRelativeOutputPaths(
  sourceFiles: ProjectFile[],
  outputFiles: ProjectFile[]
): ProjectFile[] {
  const result: ProjectFile[] = [];

  // Create a map from basename -> source directory
  const baseToSourceFolder = new Map<string, string>();
  for (const src of sourceFiles) {
    const norm = src.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const parts = norm.split("/");
    const baseWithExt = parts.pop() || "";
    const baseWithoutExt = baseWithExt.replace(/\.[^.]+$/, "");
    const folder = parts.join("/");

    if (folder) {
      baseToSourceFolder.set(baseWithExt.toLowerCase(), folder);
      baseToSourceFolder.set(baseWithoutExt.toLowerCase(), folder);
    }
  }

  for (const out of outputFiles) {
    let cleanPath = out.path.replace(/\\/g, "/").replace(/^\/+/, "");
    
    // If output path already has directories (e.g. "src/components/Header.tsx"), keep it
    if (cleanPath.includes("/")) {
      result.push({
        path: cleanPath,
        content: out.content,
      });
      continue;
    }

    // If output is bare filename (e.g. "Header.tsx" or "user_controller.py"),
    // check if any source file had a matching name or prefix
    const outBase = cleanPath.replace(/\.[^.]+$/, "").toLowerCase();
    const outFullName = cleanPath.toLowerCase();
    const stripSeparators = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const outStripped = stripSeparators(outBase);

    // 1. Direct match on full name or basename
    let matchedFolder = baseToSourceFolder.get(outFullName) || baseToSourceFolder.get(outBase);

    // 2. Exact match after stripping separators (PascalCase <-> snake_case <-> kebab-case)
    if (!matchedFolder) {
      for (const [key, folder] of baseToSourceFolder.entries()) {
        if (stripSeparators(key) === outStripped) {
          matchedFolder = folder;
          break;
        }
      }
    }

    // 3. Fallback to longest substring match if necessary
    if (!matchedFolder) {
      let longestMatchLen = 0;
      for (const [key, folder] of baseToSourceFolder.entries()) {
        const keyStripped = stripSeparators(key);
        if (keyStripped && (outStripped.includes(keyStripped) || keyStripped.includes(outStripped))) {
          const matchLen = Math.min(keyStripped.length, outStripped.length);
          if (matchLen > longestMatchLen) {
            longestMatchLen = matchLen;
            matchedFolder = folder;
          }
        }
      }
    }

    if (matchedFolder) {
      cleanPath = `${matchedFolder}/${cleanPath}`;
    }

    result.push({
      path: cleanPath,
      content: out.content,
    });
  }

  return result;
}

export interface ConvertBatchPayload {
  files: ProjectFile[];
  source_language: string;
  source_frontend?: string;
  source_backend?: string;
  target_language: string;
  target_frontend: string;
  target_backend: string;
  sql_dialects?: { source: string; target: string };
  is_jsp_split?: boolean;
  conversion_instructions?: string;
  preview_description?: string;
  target_description?: string;
  reference_image?: any;
  target_image?: any;
  userApiKey?: string;
  max_attempts?: number;
  is_batch?: boolean;
  batch_index?: number;
  total_batches?: number;
  skip_scaffold?: boolean;
  is_project_mode?: boolean;
  shared_context?: string;
}

function parseRetryAfterHeaderMs(raw: string | null): number {
  if (!raw) return 0;
  const sec = Number(raw);
  if (!Number.isNaN(sec) && sec > 0) {
    return Math.min(sec * 1000, 60000);
  }
  const dateMs = Date.parse(raw);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, Math.min(dateMs - Date.now(), 60000));
  }
  return 0;
}

/**
 * Sends a single batch to the translation API with automatic retry and 413 bisecting.
 */
async function sendBatchRequest(
  batch: FileBatch,
  payloadBase: Omit<ConvertBatchPayload, "files" | "batch_index" | "total_batches">,
  onAttempt?: (attempt: number, errorMsg?: string) => void,
  abortSignal?: AbortSignal
): Promise<{ success: boolean; outputFiles: ProjectFile[]; previewMockApi?: PreviewMockApiMap; startCmd?: string; terminalOutput?: string; error?: string }> {
  let lastError = "";
  let timeoutRetries = 0;

  for (let attempt = 1; attempt <= batch.maxAttempts; attempt++) {
    if (abortSignal?.aborted) {
      throw new Error("Conversion cancelled by user.");
    }
    batch.attempts = attempt;
    if (onAttempt) onAttempt(attempt);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FRONTEND_REQUEST_TIMEOUT_MS);
    const onUserAbort = () => controller.abort();
    abortSignal?.addEventListener("abort", onUserAbort, { once: true });

    try {
      const res = await fetch(apiUrl("/api/translate-and-run"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(payloadBase.userApiKey ? { "x-gemini-api-key": payloadBase.userApiKey } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          ...payloadBase,
          files: batch.files,
          is_batch: true,
          batch_index: batch.batchIndex,
          total_batches: batch.totalBatches,
          skip_scaffold: true,
          is_project_mode: true,
        }),
      });

      // Special 413 Handling: if payload is too large, dynamically bisect batch if size > 4
      if (res.status === 413) {
        if (batch.files.length > 4) {
          console.warn(`[Batch ${batch.batchNumber}] HTTP 413 detected. Auto-bisecting ${batch.files.length} files into 2 sub-batches.`);
          const mid = Math.ceil(batch.files.length / 2);
          const subBatch1: FileBatch = {
            ...batch,
            id: `${batch.id}-a`,
            files: batch.files.slice(0, mid),
            label: `${batch.label} (part 1)`,
          };
          const subBatch2: FileBatch = {
            ...batch,
            id: `${batch.id}-b`,
            files: batch.files.slice(mid),
            label: `${batch.label} (part 2)`,
          };

          const res1 = await sendBatchRequest(subBatch1, payloadBase, onAttempt);
          const res2 = await sendBatchRequest(subBatch2, payloadBase, onAttempt);

          if (res1.success && res2.success) {
            return {
              success: true,
              outputFiles: [...res1.outputFiles, ...res2.outputFiles],
              previewMockApi: { ...(res1.previewMockApi || {}), ...(res2.previewMockApi || {}) },
              startCmd: res1.startCmd || res2.startCmd,
              terminalOutput: [res1.terminalOutput, res2.terminalOutput].filter(Boolean).join("\n"),
            };
          } else {
            throw new Error(res1.error || res2.error || "Bisected batch translation failed");
          }
        } else {
          throw new Error(`HTTP 413: Request Entity Too Large (${batch.files.length} files in batch exceed server payload limit)`);
        }
      }

      const rawText = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        const err: any = new Error(`Server returned HTTP ${res.status}: ${rawText.slice(0, 150)}`);
        err.status = res.status;
        err.retryAfterHeader = res.headers.get("Retry-After");
        throw err;
      }

      if (!res.ok || data?.error) {
        const msg = data?.error || `Request failed with HTTP ${res.status}`;
        const err: any = new Error(msg);
        err.status = res.status;
        err.retryAfterHeader = res.headers.get("Retry-After");
        throw err;
      }

      let parsedFiles: ProjectFile[] = data?.translated_files || [];
      if (parsedFiles.length === 0 && data?.final_code) {
        parsedFiles = [
          {
            path: `converted_batch_${batch.batchNumber}.${payloadBase.target_language === "python" ? "py" : "ts"}`,
            content: data.final_code,
          },
        ];
      }

      // Sanitize generated code (strip Markdown fences, stray horizontal rules, trailing prose)
      const sanitizedFiles = sanitizeProjectFiles(parsedFiles);

      // Preserve original relative directory paths
      const normalizedOutput = preserveRelativeOutputPaths(batch.files, sanitizedFiles);

      return {
        success: true,
        outputFiles: normalizedOutput,
        previewMockApi: data?.preview_mock_api && typeof data.preview_mock_api === "object" ? data.preview_mock_api : undefined,
        startCmd: typeof data?.start_cmd === "string" && data.start_cmd.trim() ? data.start_cmd.trim() : undefined,
        terminalOutput: typeof data?.terminal_output === "string" && data.terminal_output.trim() ? data.terminal_output.trim() : undefined,
      };
    } catch (err: any) {
      const isTimeoutErr =
        err?.status === 504 ||
        err?.name === "AbortError" ||
        err?.name === "TimeoutError" ||
        String(err?.message || "").toLowerCase().includes("timed out");

      lastError =
        err?.name === "AbortError"
          ? `Request timed out after ${Math.round(FRONTEND_REQUEST_TIMEOUT_MS / 1000)}s`
          : err?.message || String(err);
      const status: number | undefined = err?.status;
      console.warn(`[Batch ${batch.batchNumber} Attempt ${attempt}/${batch.maxAttempts} Failed]:`, lastError);

      // Do not retry permanent 4xx client/auth/validation errors
      if (status && [400, 401, 403, 404, 422].includes(status)) {
        break;
      }

      // Do not automatically repeat a timed-out request more than once
      if (isTimeoutErr) {
        if (timeoutRetries >= 1) {
          break;
        }
        timeoutRetries++;
      }

      if (attempt < batch.maxAttempts) {
        const retryAfterMs = parseRetryAfterHeaderMs(err?.retryAfterHeader || null);
        const expBackoffMs = Math.min(30000, 2000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 1000);
        const delayMs = Math.max(retryAfterMs, expBackoffMs);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    } finally {
      clearTimeout(timeoutId);
      abortSignal?.removeEventListener("abort", onUserAbort);
    }
  }

  return {
    success: false,
    outputFiles: [],
    error: lastError || "Failed after maximum retry attempts.",
  };
}

export interface RunBatchConversionCallbacks {
  onBatchStart?: (batch: FileBatch, progress: BatchConversionProgress) => void;
  onBatchProgress?: (progress: BatchConversionProgress) => void;
  onBatchComplete?: (batch: FileBatch, accumulatedFiles: ProjectFile[], progress: BatchConversionProgress) => void;
  onBatchFailed?: (batch: FileBatch, error: string, progress: BatchConversionProgress) => void;
}

/**
 * Runs the complete batched conversion pipeline with limited concurrency,
 * progress updates, in-memory accumulation, and single combined project reconciliation.
 */
export async function runBatchedConversion(
  sourceFiles: ProjectFile[],
  payloadBase: Omit<ConvertBatchPayload, "files" | "batch_index" | "total_batches">,
  options: Partial<BatchOptions> = {},
  callbacks: RunBatchConversionCallbacks = {},
  abortSignal?: AbortSignal
): Promise<BatchConversionResult> {
  const startTime = Date.now();
  const batches = splitFilesIntoBatches(sourceFiles, options);
  const concurrency = 1; // Sequential execution to avoid 429 rate limits and preserve shared context
  const sharedSymbols: string[] = [];

  // Shared in-memory map of output files (path -> ProjectFile)
  const accumulatedMap = new Map<string, ProjectFile>();
  const convertedSourcePaths = new Set<string>();
  const failedFiles: FailedFileInfo[] = [];

  let completedBatchesCount = 0;
  let failedBatchesCount = 0;
  let capturedStartCmd: string | undefined;
  let accumulatedPreviewMockApi: PreviewMockApiMap = {};
  const capturedTerminalOutputs: string[] = [];

  const buildProgress = (currentBatch?: FileBatch): BatchConversionProgress => {
    const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);
    const convertedFilesCount = convertedSourcePaths.size;
    const failedFilesCount = failedFiles.length;
    const totalFiles = sourceFiles.length;
    const percent = totalFiles > 0 ? Math.round((convertedFilesCount / totalFiles) * 100) : 0;

    let statusText = `Batch ${completedBatchesCount} of ${batches.length} complete — ${convertedFilesCount}/${totalFiles} files converted`;
    if (currentBatch && currentBatch.status === "processing") {
      statusText = `Batch ${currentBatch.batchNumber} of ${batches.length} converting (${currentBatch.label}) — ${convertedFilesCount}/${totalFiles} files converted (${percent}%)`;
    }

    return {
      totalBatches: batches.length,
      completedBatches: completedBatchesCount,
      failedBatches: failedBatchesCount,
      currentBatchIndex: currentBatch ? currentBatch.batchIndex : completedBatchesCount,
      currentBatchNumber: currentBatch ? currentBatch.batchNumber : Math.min(completedBatchesCount + 1, batches.length),
      currentBatchLabel: currentBatch ? currentBatch.label : "",
      totalSourceFiles: totalFiles,
      convertedFilesCount,
      failedFilesCount,
      percent,
      statusText,
      isProcessing: completedBatchesCount + failedBatchesCount < batches.length,
      isCompleted: completedBatchesCount + failedBatchesCount >= batches.length,
      hasErrors: failedFiles.length > 0,
      failedFiles: [...failedFiles],
      elapsedSeconds,
    };
  };

  // Queue of batch indices to process
  const pendingQueue: number[] = batches.map((_, idx) => idx);

  // Worker loop for limited concurrency (e.g. 2 workers)
  const worker = async () => {
    while (pendingQueue.length > 0) {
      if (abortSignal?.aborted) break;

      const batchIdx = pendingQueue.shift();
      if (batchIdx === undefined) break;

      const batch = batches[batchIdx];
      batch.status = "processing";
      const batchStartTime = Date.now();

      if (callbacks.onBatchStart) {
        callbacks.onBatchStart(batch, buildProgress(batch));
      }

      const batchPayload = {
        ...payloadBase,
        ...(sharedSymbols.length > 0 ? { shared_context: sharedSymbols.join("\n").slice(0, 3000) } : {}),
      };

      const result = await sendBatchRequest(
        batch,
        batchPayload,
        (attempt) => {
          if (callbacks.onBatchProgress) {
            callbacks.onBatchProgress({
              ...buildProgress(batch),
              statusText: `Batch ${batch.batchNumber} of ${batches.length}: Attempt ${attempt}/${batch.maxAttempts} in progress...`,
            });
          }
        },
        abortSignal
      );

      batch.duration = Number(((Date.now() - batchStartTime) / 1000).toFixed(2));

      if (result.success) {
        batch.status = "completed";
        batch.outputFiles = result.outputFiles;
        completedBatchesCount++;

        // Mark source files as converted
        for (const sf of batch.files) {
          convertedSourcePaths.add(sf.path);
        }

        // Add output files to shared in-memory project & collect shared symbols
        for (const out of result.outputFiles) {
          accumulatedMap.set(out.path, out);
        }
        for (const sym of extractSharedSymbols(result.outputFiles)) {
          if (!sharedSymbols.includes(sym) && sharedSymbols.length < 60) {
            sharedSymbols.push(sym);
          }
        }

        if (!capturedStartCmd && result.startCmd) {
          capturedStartCmd = result.startCmd;
        }
        if (result.previewMockApi && Object.keys(result.previewMockApi).length > 0) {
          accumulatedPreviewMockApi = { ...accumulatedPreviewMockApi, ...result.previewMockApi };
        }
        if (result.terminalOutput) {
          capturedTerminalOutputs.push(`[Batch ${batch.batchNumber}] ${result.terminalOutput}`);
        }

        const currentAccumulated = Array.from(accumulatedMap.values());
        if (callbacks.onBatchComplete) {
          callbacks.onBatchComplete(batch, currentAccumulated, buildProgress(batch));
        }
      } else {
        batch.status = "failed";
        batch.error = result.error;
        failedBatchesCount++;

        // Record failed files
        for (const sf of batch.files) {
          failedFiles.push({
            path: sf.path,
            batchNumber: batch.batchNumber,
            batchLabel: batch.label,
            reason: result.error || "Batch translation failed after 3 retries",
          });
        }

        if (callbacks.onBatchFailed) {
          callbacks.onBatchFailed(batch, result.error || "Batch failed", buildProgress(batch));
        }
      }

      if (callbacks.onBatchProgress) {
        callbacks.onBatchProgress(buildProgress());
      }
    }
  };

  // Launch concurrent workers
  const workerPromises: Promise<void>[] = [];
  for (let i = 0; i < concurrency; i++) {
    workerPromises.push(worker());
  }
  await Promise.all(workerPromises);

  // Combine all outputs and reconcile scaffolding for the entire unified project
  let finalFiles = Array.from(accumulatedMap.values());

  if (finalFiles.length > 0) {
    try {
      const scaffoldResult = reconcileTargetScaffold(
        finalFiles,
        payloadBase.target_language,
        payloadBase.target_frontend,
        payloadBase.target_backend
      );
      finalFiles = scaffoldResult.files;
    } catch (e) {
      console.warn("[Scaffold Reconciliation Warning]:", e);
    }
  }

  const totalDuration = Number(((Date.now() - startTime) / 1000).toFixed(2));
  const isAllSuccess = failedBatchesCount === 0 && failedFiles.length === 0;

  return {
    success: isAllSuccess,
    isPartial: !isAllSuccess && finalFiles.length > 0,
    totalSourceFiles: sourceFiles.length,
    convertedSourceFilesCount: convertedSourcePaths.size,
    failedSourceFilesCount: failedFiles.length,
    totalOutputFilesCount: finalFiles.length,
    failedFiles,
    batches,
    allOutputFiles: finalFiles,
    previewMockApi: accumulatedPreviewMockApi,
    startCmd: capturedStartCmd,
    terminalOutput: capturedTerminalOutputs.length > 0 ? capturedTerminalOutputs.join("\n") : undefined,
    duration: totalDuration,
    summary: {
      totalFilesTargeted: sourceFiles.length,
      totalFilesConverted: convertedSourcePaths.size,
      totalFilesFailed: failedFiles.length,
      totalZipFiles: finalFiles.length,
    },
  };
}

/**
 * Retries ONLY the failed batches from a previous run, merging new outputs
 * into the existing accumulated project files.
 */
export async function retryFailedBatches(
  failedBatches: FileBatch[],
  existingAccumulatedFiles: ProjectFile[],
  payloadBase: Omit<ConvertBatchPayload, "files" | "batch_index" | "total_batches">,
  callbacks: RunBatchConversionCallbacks = {}
): Promise<BatchConversionResult> {
  const startTime = Date.now();
  const accumulatedMap = new Map<string, ProjectFile>();
  for (const f of existingAccumulatedFiles) {
    accumulatedMap.set(f.path, f);
  }

  const remainingFailedFiles: FailedFileInfo[] = [];
  let retryPreviewMockApi: PreviewMockApiMap = {};
  let newlyConvertedCount = 0;

  for (const batch of failedBatches) {
    batch.status = "processing";
    if (callbacks.onBatchStart) {
      callbacks.onBatchStart(batch, {
        totalBatches: failedBatches.length,
        completedBatches: newlyConvertedCount,
        failedBatches: remainingFailedFiles.length,
        currentBatchIndex: batch.batchIndex,
        currentBatchNumber: batch.batchNumber,
        currentBatchLabel: batch.label,
        totalSourceFiles: failedBatches.reduce((acc, b) => acc + b.files.length, 0),
        convertedFilesCount: newlyConvertedCount,
        failedFilesCount: remainingFailedFiles.length,
        percent: 0,
        statusText: `Retrying batch ${batch.batchNumber}: ${batch.label}...`,
        isProcessing: true,
        isCompleted: false,
        hasErrors: false,
        failedFiles: [],
        elapsedSeconds: 0,
      });
    }

    const res = await sendBatchRequest(batch, payloadBase);

    if (res.success) {
      batch.status = "completed";
      batch.outputFiles = res.outputFiles;
      newlyConvertedCount++;

      for (const out of res.outputFiles) {
        accumulatedMap.set(out.path, out);
      }
      if (res.previewMockApi && Object.keys(res.previewMockApi).length > 0) {
        retryPreviewMockApi = { ...retryPreviewMockApi, ...res.previewMockApi };
      }

      if (callbacks.onBatchComplete) {
        callbacks.onBatchComplete(batch, Array.from(accumulatedMap.values()), {
          totalBatches: failedBatches.length,
          completedBatches: newlyConvertedCount,
          failedBatches: remainingFailedFiles.length,
          currentBatchIndex: batch.batchIndex,
          currentBatchNumber: batch.batchNumber,
          currentBatchLabel: batch.label,
          totalSourceFiles: failedBatches.reduce((acc, b) => acc + b.files.length, 0),
          convertedFilesCount: newlyConvertedCount,
          failedFilesCount: remainingFailedFiles.length,
          percent: 50,
          statusText: `Batch ${batch.batchNumber} retried successfully!`,
          isProcessing: true,
          isCompleted: false,
          hasErrors: false,
          failedFiles: [],
          elapsedSeconds: 0,
        });
      }
    } else {
      batch.status = "failed";
      batch.error = res.error;
      for (const sf of batch.files) {
        remainingFailedFiles.push({
          path: sf.path,
          batchNumber: batch.batchNumber,
          batchLabel: batch.label,
          reason: res.error || "Retry attempt failed",
        });
      }
    }
  }

  let finalFiles = Array.from(accumulatedMap.values());
  try {
    const scaffoldResult = reconcileTargetScaffold(
      finalFiles,
      payloadBase.target_language,
      payloadBase.target_frontend,
      payloadBase.target_backend
    );
    finalFiles = scaffoldResult.files;
  } catch (e) {
    console.warn("[Scaffold Reconciliation Warning]:", e);
  }

  const duration = Number(((Date.now() - startTime) / 1000).toFixed(2));

  return {
    success: remainingFailedFiles.length === 0,
    isPartial: remainingFailedFiles.length > 0 && finalFiles.length > 0,
    totalSourceFiles: existingAccumulatedFiles.length,
    convertedSourceFilesCount: finalFiles.length,
    failedSourceFilesCount: remainingFailedFiles.length,
    totalOutputFilesCount: finalFiles.length,
    failedFiles: remainingFailedFiles,
    batches: failedBatches,
    allOutputFiles: finalFiles,
    previewMockApi: retryPreviewMockApi,
    duration,
    summary: {
      totalFilesTargeted: existingAccumulatedFiles.length,
      totalFilesConverted: finalFiles.length,
      totalFilesFailed: remainingFailedFiles.length,
      totalZipFiles: finalFiles.length,
    },
  };
}

/**
 * Generates and downloads the final single combined project ZIP.
 */
export async function downloadCombinedProjectZip(
  files: ProjectFile[],
  targetLanguage: string = "project"
): Promise<void> {
  if (!files || files.length === 0) {
    throw new Error("No converted files available to download.");
  }
  return downloadFilesAsZip(files, targetLanguage);
}
