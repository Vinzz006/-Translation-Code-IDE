"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Editor from "@monaco-editor/react";
import {
  Play,
  RotateCcw,
  Sparkles,
  FolderTree,
  FileCode2,
  Copy,
  Check,
  Download,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  Layers,
  Cpu,
  RefreshCw,
  UploadCloud,
  PanelLeft,
  PanelLeftClose,
  Image as ImageIcon,
  X,
  ChevronRight,
  User,
  LogIn,
  LogOut,
  ShieldCheck,
  Github,
  Wrench,
  LayoutDashboard,
  Bot,
  FolderUp,
  FileUp,
  Sliders,
} from "lucide-react";

import {
  ProjectFile,
  ProjectAnalysis,
  ReferenceImagePayload,
  TranslationResponse,
  AuthUser,
  OAuthConfig,
  TranslationAttemptRecord,
} from "../../src/types";

import {
  SUPPORTED_LANGUAGES,
  TARGET_FRONTEND_OPTIONS,
  TARGET_BACKEND_OPTIONS,
  PRESET_PROJECTS,
  SQL_DIALECTS,
} from "../../src/data/presets";

import {
  detectLanguageFromExtension,
  detectPrimaryLanguage,
  getMonacoLanguage,
} from "../../src/lib/languages";

import {
  scanUploadedFileList,
  getInitialCheckedFilePaths,
  setFileProcessingCap,
  getFileProcessingCap,
  getLastScanAuditReport,
} from "../../src/lib/fileScanner";

import {
  FolderScanAuditReport,
  DEFAULT_FILE_CAP,
  FILE_CAP_OPTIONS,
  buildFolderScanAuditReport,
} from "../../src/lib/scanAudit";

import { downloadFilesAsZip } from "../../src/lib/zipUtils";
import {
  runBatchedConversion,
  retryFailedBatches,
  downloadCombinedProjectZip,
  splitFilesIntoBatches,
  BatchConversionProgress,
  BatchConversionResult,
  FileBatch,
  FailedFileInfo,
  DEFAULT_BATCH_OPTIONS,
  BATCH_SIZE_OPTIONS,
} from "../../src/lib/batchConverter";
import { BatchProgressBanner } from "../../src/components/BatchProgressBanner";
import { BatchConversionSummaryModal } from "../../src/components/BatchConversionSummaryModal";
import { classifyFolder, FolderClassification } from "../../src/lib/folderClassify";
import { TreeNode, toggleNodeCheck, flattenRedundantPathWrappers } from "../../src/lib/treeUtils";
import { buildPreviewDocument } from "../../src/lib/previewBuilder";
import { extractMockSeedData, MockSeedData, PreviewMockApiMap } from "../../src/lib/mockSeedExtractor";

import { CodeConverterLogo } from "../../src/components/CodeConverterLogo";
import { FileTree } from "../../src/components/FileTree";
import { OutputExplorer, OutputTreeSidebar } from "../../src/components/OutputExplorer";
import { TargetConfigPanel } from "../../src/components/TargetConfigPanel";
import { FrontendPreviewConfig } from "../../src/components/FrontendPreviewConfig";
import { ProjectAnalysisBanner } from "../../src/components/ProjectAnalysisBanner";
import { TerminalPanel } from "../../src/components/TerminalPanel";
import { UploadZone } from "../../src/components/UploadZone";
import { ScopeConfirmationModal, TranslationScope } from "../../src/components/ScopeConfirmationModal";
import { FolderScanAuditModal } from "../../src/components/FolderScanAuditModal";
import { InteractiveLandingPage } from "../../src/components/InteractiveLandingPage";
import { OAuthModal } from "../../src/components/OAuthModal";
import { GeminiChatBot } from "../../src/components/GeminiChatBot";
import { TargetLanguageSpecDrawer } from "../../src/components/TargetLanguageSpecDrawer";

export default function CodeConverterApp() {
  // Mode: Snippet Mode vs Project Mode
  const [isProjectMode, setIsProjectMode] = useState<boolean>(true);

  // View State: "ide" or "landing"
  const [currentView, setCurrentView] = useState<"ide" | "landing">("ide");
  const [userEmail, setUserEmail] = useState<string>("");

  // OAuth Authentication & Profile State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [oauthConfig, setOAuthConfig] = useState<OAuthConfig | null>(null);
  const [showOAuthModal, setShowOAuthModal] = useState<boolean>(false);
  const [isOAuthAuthenticating, setIsOAuthAuthenticating] = useState<boolean>(false);
  const [oauthToast, setOauthToast] = useState<string | null>(null);

  // Files State
  const [sourceFiles, setSourceFiles] = useState<ProjectFile[]>([]);
  const [selectedSourcePath, setSelectedSourcePath] = useState<string>("");
  const [checkedFilePaths, setCheckedFilePaths] = useState<Set<string>>(new Set());

  // Folder Scan & Ingestion Audit State
  const [fileCap, setFileCap] = useState<number>(() => {
    try {
      const saved = localStorage.getItem("ais_file_cap");
      return saved !== null ? Number(saved) : DEFAULT_FILE_CAP;
    } catch {
      return DEFAULT_FILE_CAP;
    }
  });
  const [scanAuditReport, setScanAuditReport] = useState<FolderScanAuditReport | null>(null);
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);

  // Batched Conversion State (Prevents HTTP 413 on projects with large file counts)
  const [batchSize, setBatchSize] = useState<number>(() => {
    try {
      const saved = localStorage.getItem("ais_batch_size");
      if (saved) {
        const val = parseInt(saved, 10);
        if ([20, 30, 50, 75].includes(val)) return val;
      }
    } catch {}
    return 30;
  });
  const [batchProgress, setBatchProgress] = useState<BatchConversionProgress | null>(null);
  const [batchResult, setBatchResult] = useState<BatchConversionResult | null>(null);
  const [showBatchSummaryModal, setShowBatchSummaryModal] = useState<boolean>(false);
  const [isRetryingFailedBatches, setIsRetryingFailedBatches] = useState<boolean>(false);
  const batchAbortControllerRef = useRef<AbortController | null>(null);

  const handleUpdateBatchSize = (size: number) => {
    setBatchSize(size);
    try {
      localStorage.setItem("ais_batch_size", String(size));
    } catch {}
  };

  const handleCancelBatchConversion = () => {
    if (batchAbortControllerRef.current) {
      batchAbortControllerRef.current.abort();
      setTerminalOutput((prev) => `${prev}\n\n[Batch Conversion Stopped] Remaining batches cancelled. Completed files have been preserved in the workspace.`);
    }
  };

  // Snippet Mode State
  const [snippetCode, setSnippetCode] = useState<string>(
    `# Code Transition V4.0 Source Code Snippet
def calculate_fibonacci(n: int) -> list[int]:
    """Return the first n Fibonacci numbers with algorithmic optimization."""
    if n <= 0:
        return []
    if n == 1:
        return [0]
    fibs = [0, 1]
    while len(fibs) < n:
        fibs.append(fibs[-1] + fibs[-2])
    return fibs

if __name__ == '__main__':
    series = calculate_fibonacci(10)
    print(f'Computed Fibonacci series: {series}')`
  );

  // Output Files State
  const [translatedFiles, setTranslatedFiles] = useState<ProjectFile[]>([]);
  const [selectedOutputPath, setSelectedOutputPath] = useState<string>("");
  const [showOutputTree, setShowOutputTree] = useState<boolean>(true);

  // Languages & Architecture Frameworks
  const [sourceLang, setSourceLang] = useState<string>("python");
  const [targetLang, setTargetLang] = useState<string>("typescript");
  const [sourceSqlDialect, setSourceSqlDialect] = useState<string>("mysql");
  const [targetSqlDialect, setTargetSqlDialect] = useState<string>("postgres");
  const [targetFrontend, setTargetFrontend] = useState<string>("React 18 + Tailwind CSS (Vite)");
  const [targetBackend, setTargetBackend] = useState<string>("None (Pure Client-Side / Static Web)");
  const [pipelineError, setPipelineError] = useState<{ message: string; actionableAdvice: string } | null>(null);
  const [translationHistory, setTranslationHistory] = useState<TranslationAttemptRecord[]>([]);

  // Advanced Options & Multimodal
  const [conversionInstructions, setConversionInstructions] = useState<string>("");
  const [previewDescription, setPreviewDescription] = useState<string>("");
  const [referenceImage, setReferenceImage] = useState<ReferenceImagePayload | null>(null);
  const [maxAttempts, setMaxAttempts] = useState<number>(3);
  const [isChatBotOpen, setIsChatBotOpen] = useState<boolean>(false);
  const [isTargetSpecOpen, setIsTargetSpecOpen] = useState<boolean>(false);
  const [showUploadDropdown, setShowUploadDropdown] = useState<boolean>(false);
  const headerFolderInputRef = useRef<HTMLInputElement>(null);
  const headerFileInputRef = useRef<HTMLInputElement>(null);
  const uploadDropdownRef = useRef<HTMLDivElement>(null);

  // Workspace Layout & Resizing State (VS Code Style)
  const [sidebarWidth, setSidebarWidth] = useState<number>(260);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const isResizingSidebar = useRef<boolean>(false);

  const [editorSplit, setEditorSplit] = useState<number>(50);
  const isResizingEditor = useRef<boolean>(false);
  const workspaceContainerRef = useRef<HTMLDivElement>(null);

  // Project Stack Analysis
  const [projectAnalysis, setProjectAnalysis] = useState<ProjectAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  // Translation & Execution Runtime
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [terminalOutput, setTerminalOutput] = useState<string>(
    "Code Transition V4.0 Runtime initialized.\nZero-auth developer workspace active.\nReady for multi-file architectural transition and sandboxed execution."
  );
  const [activeTab, setActiveTab] = useState<"terminal" | "history" | "preview" | "config">("terminal");
  const [lastResponse, setLastResponse] = useState<TranslationResponse | null>(null);
  const [currentAttempt, setCurrentAttempt] = useState<number>(0);
  const [isPanelMinimized, setIsPanelMinimized] = useState<boolean>(false);
  const [isPanelMaximized, setIsPanelMaximized] = useState<boolean>(false);
  const [previewKey, setPreviewKey] = useState<number>(1);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mockSeedData, setMockSeedData] = useState<MockSeedData | undefined>(undefined);
  const [previewMockApi, setPreviewMockApi] = useState<PreviewMockApiMap | undefined>(undefined);
  const [viewportMode, setViewportMode] = useState<"full" | "tablet" | "mobile">("full");
  const [hasCopiedOutput, setHasCopiedOutput] = useState<boolean>(false);

  const clearPreviewMockStorage = () => {
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("__preview_mock_api_")) {
          window.localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore restricted storage contexts
    }
  };

  const updateLivePreview = (
    files: ProjectFile[],
    opts?: {
      htmlOverride?: string;
      mockSeedOverride?: MockSeedData;
      previewMockApiOverride?: PreviewMockApiMap;
      resetMockStorage?: boolean;
      terminalOutputText?: string;
      startCmdText?: string;
    }
  ) => {
    if (opts?.resetMockStorage) {
      clearPreviewMockStorage();
    }
    const resolvedSeed = opts?.mockSeedOverride || extractMockSeedData(sourceFiles, files);
    const resolvedMockApi = opts?.previewMockApiOverride ?? previewMockApi;
    setMockSeedData(resolvedSeed);
    if (opts?.previewMockApiOverride !== undefined) {
      setPreviewMockApi(opts.previewMockApiOverride);
    }
    const assembled = buildPreviewDocument({
      files,
      sourceFiles,
      mockSeedData: resolvedSeed,
      previewMockApi: resolvedMockApi,
      targetLang,
      targetFrontend,
      targetBackend,
      terminalOutput: opts?.terminalOutputText,
      startCmd: opts?.startCmdText,
    });
    const html = opts?.htmlOverride && opts.htmlOverride.trim() ? opts.htmlOverride : assembled.html;
    setPreviewHtml(html);
    setPreviewUrl("/api/preview/live");
    if (html && html.trim()) {
      fetch("/api/preview/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html }),
      }).catch(() => {});
    }
    return { ...assembled, html, mockSeedData: resolvedSeed, previewMockApi: resolvedMockApi };
  };

  // Modals & Settings
  const [backendHealth, setBackendHealth] = useState<any>(null);

  // Scope confirmation modal
  const [scopeModalOpen, setScopeModalOpen] = useState<boolean>(false);
  const [pendingClassification, setPendingClassification] = useState<FolderClassification | null>(null);
  const [pendingFiles, setPendingFiles] = useState<ProjectFile[]>([]);
  const hasInitialLoadedRef = useRef<boolean>(false);

  // Sidebar drag resizer
  const handleSidebarResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizingSidebar.current = true;
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingSidebar.current) return;
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.max(180, Math.min(480, startWidth + delta));
      setSidebarWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizingSidebar.current = false;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // Editor dual-split drag resizer
  const handleEditorResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizingEditor.current = true;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingEditor.current || !workspaceContainerRef.current) return;
      const rect = workspaceContainerRef.current.getBoundingClientRect();
      const relativeX = moveEvent.clientX - rect.left;
      const percent = Math.max(20, Math.min(80, (relativeX / rect.width) * 100));
      setEditorSplit(percent);
    };

    const onMouseUp = () => {
      isResizingEditor.current = false;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  // Verify server health
  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setBackendHealth(data))
      .catch((err) => console.warn("Backend health check:", err));
  }, []);

  // Initialize with the first Preset on first visit if no files are loaded
  useEffect(() => {
    if (!hasInitialLoadedRef.current && sourceFiles.length === 0 && PRESET_PROJECTS.length > 0) {
      hasInitialLoadedRef.current = true;
      loadPreset(0);
    }
  }, []);

  // Automatically select the active source file content
  const activeSourceContent = useMemo(() => {
    if (!isProjectMode) return snippetCode;
    const file = sourceFiles.find((f) => f.path === selectedSourcePath);
    return file ? file.content : "";
  }, [isProjectMode, snippetCode, sourceFiles, selectedSourcePath]);

  // Automatically select the active output file content
  const activeOutputContent = useMemo(() => {
    if (translatedFiles.length === 0) return "";
    const file = translatedFiles.find((f) => f.path === selectedOutputPath);
    return file ? file.content : translatedFiles[0]?.content || "";
  }, [translatedFiles, selectedOutputPath]);

  // Load preset project
  const loadPreset = (index: number) => {
    hasInitialLoadedRef.current = true;
    const preset = PRESET_PROJECTS[index];
    if (!preset) return;

    setIsProjectMode(true);
    setSourceFiles(preset.files);
    setSelectedSourcePath(preset.files[0]?.path || "");
    setCheckedFilePaths(new Set(preset.files.map((f) => f.path)));
    setSourceLang(preset.sourceLang || "python");

    if (preset.defaultTargetFrontend) {
      setTargetFrontend(preset.defaultTargetFrontend);
    }
    if (preset.defaultTargetBackend) {
      setTargetBackend(preset.defaultTargetBackend);
    }

    // Reset translation output
    setTranslatedFiles([]);
    setSelectedOutputPath("");
    setLastResponse(null);
    setIsPanelMinimized(false);

    // Trigger stack analysis for the new preset files
    analyzeProjectFiles(preset.files);
  };

  // Run Tech Stack Analysis
  const analyzeProjectFiles = async (files: ProjectFile[]) => {
    if (!files || files.length === 0) return;
    setIsAnalyzing(true);

    try {
      const res = await fetch("/api/analyze-project", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ files }),
      });

      const data = await res.json();
      if (data.analysis) {
        setProjectAnalysis(data.analysis);
      }
    } catch (err: any) {
      console.warn("Analysis failed:", err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Update File Processing Cap
  const handleUpdateFileCap = (newCap: number) => {
    setFileCap(newCap);
    setFileProcessingCap(newCap);
    try {
      localStorage.setItem("ais_file_cap", String(newCap));
    } catch {
      // ignore
    }
  };

  // Handle Files Upload
  const handleFilesLoaded = (loaded: ProjectFile[], isSingleSnippet: boolean = false) => {
    hasInitialLoadedRef.current = true;

    // Capture audit report from scanner
    const audit = (loaded as any).auditReport || getLastScanAuditReport();
    if (audit) {
      setScanAuditReport(audit);
    }

    if (isSingleSnippet && loaded.length === 1) {
      setIsProjectMode(false);
      setSnippetCode(loaded[0].content);
      const detected = detectLanguageFromExtension(loaded[0].path);
      setSourceLang(detected);
      setTranslatedFiles([]);
      setIsPanelMinimized(false);
      return;
    }

    // Automatically detect primary language from project files and set as initial default
    const detectedLang = detectPrimaryLanguage(loaded);
    setSourceLang(detectedLang);

    // Classify Folder into frontend/backend/fullstack
    const classification = classifyFolder(loaded);
    setPendingClassification(classification);
    setPendingFiles(loaded);
    setScopeModalOpen(true);
  };

  // Dynamic live audit report matching current checked files state
  const liveAuditReport = useMemo(() => {
    if (!scanAuditReport) return null;
    const currentFiles = sourceFiles.length > 0 ? sourceFiles : pendingFiles;
    return buildFolderScanAuditReport({
      rawBrowserTotal: scanAuditReport.rawBrowserTotal,
      loadedFiles: currentFiles,
      droppedFiles: scanAuditReport.droppedFiles,
      checkedFilePaths,
      fileCap,
    });
  }, [scanAuditReport, sourceFiles, pendingFiles, checkedFilePaths, fileCap]);

  // Confirm Scope from Modal
  const handleConfirmScope = (scope: TranslationScope) => {
    setScopeModalOpen(false);
    setIsProjectMode(true);
    setSourceFiles(pendingFiles);
    setSelectedSourcePath(pendingFiles[0]?.path || "");
    setCheckedFilePaths(getInitialCheckedFilePaths(pendingFiles));

    // Auto-select initial target frameworks based on detected classification
    if (scope === "frontend") {
      setTargetFrontend("React 18 + Tailwind CSS (Vite)");
      setTargetBackend("None (Pure Client-Side / Static Web)");
    } else if (scope === "backend") {
      setTargetFrontend("None (CLI / Pure Console / Backend)");
      setTargetBackend("Python (FastAPI + Pydantic)");
    } else {
      setTargetFrontend("React 18 + Tailwind CSS (Vite)");
      setTargetBackend("Node.js (Express.js)");
    }

    analyzeProjectFiles(pendingFiles);
    setIsPanelMinimized(false);
  };

  // Close upload dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (uploadDropdownRef.current && !uploadDropdownRef.current.contains(e.target as Node)) {
        setShowUploadDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const processUploadedFileList = async (fileList: FileList) => {
    const loadedFiles = await scanUploadedFileList(fileList);
    if (loadedFiles.length > 0) {
      const flattened = flattenRedundantPathWrappers(loadedFiles);
      handleFilesLoaded(flattened, loadedFiles.length === 1 && !fileList[0]?.webkitRelativePath);
    }
  };

  const handleHeaderFolderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processUploadedFileList(e.target.files);
    }
    if (headerFolderInputRef.current) headerFolderInputRef.current.value = "";
    setShowUploadDropdown(false);
  };

  const handleHeaderFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processUploadedFileList(e.target.files);
    }
    if (headerFileInputRef.current) headerFileInputRef.current.value = "";
    setShowUploadDropdown(false);
  };

  // Add a new file to the source tree
  const handleAddFile = (filePath: string) => {
    if (!filePath.trim()) return;
    const cleanPath = filePath.trim();
    if (sourceFiles.some((f) => f.path === cleanPath)) {
      setOauthToast(`File "${cleanPath}" already exists.`);
      setTimeout(() => setOauthToast(null), 3000);
      return;
    }

    const newFiles = [...sourceFiles, { path: cleanPath, content: "" }];
    setSourceFiles(newFiles);
    setSelectedSourcePath(cleanPath);
    setCheckedFilePaths((prev) => new Set([...prev, cleanPath]));
  };

  // Delete a file from the source tree
  const handleDeleteFile = (filePath: string) => {
    const updated = sourceFiles.filter((f) => f.path !== filePath);
    setSourceFiles(updated);
    if (selectedSourcePath === filePath) {
      setSelectedSourcePath(updated[0]?.path || "");
    }
    setCheckedFilePaths((prev) => {
      const next = new Set(prev);
      next.delete(filePath);
      return next;
    });
  };

  // Update content of the active source file
  const handleSourceCodeChange = (newVal: string | undefined) => {
    const text = newVal ?? "";
    if (!isProjectMode) {
      setSnippetCode(text);
      return;
    }
    setSourceFiles((prev) =>
      prev.map((f) => (f.path === selectedSourcePath ? { ...f, content: text } : f))
    );
  };

  // Main Action: Convert & Run
  const handleTranslateAndRun = async () => {
    if (isTranslating) return;
    setIsPanelMinimized(false);

    // Determine files to include
    let filesToSend: ProjectFile[] = [];
    if (isProjectMode) {
      // Ensure the complete file tree is packaged:
      const backendExtRegex = /\.(java|py|go|rs|cs|cpp|c|rb|php|kt|swift|scala)$/i;
      const hasBackendInSource = sourceFiles.some(
        (f) =>
          backendExtRegex.test(f.path) ||
          f.path.includes("backend/") ||
          f.path.includes("server/") ||
          f.path.includes("controller") ||
          f.path.includes("src/main/java")
      );

      const filtered = sourceFiles.filter(
        (f) => checkedFilePaths.size === 0 || checkedFilePaths.has(f.path)
      );

      const hasBackendInFiltered = filtered.some(
        (f) =>
          backendExtRegex.test(f.path) ||
          f.path.includes("backend/") ||
          f.path.includes("server/") ||
          f.path.includes("controller") ||
          f.path.includes("src/main/java")
      );

      filesToSend = filtered.length > 0 ? filtered : [...sourceFiles];

      if (filesToSend.length === 0) {
        alert("Please select at least one source file to convert.");
        return;
      }
    } else {
      if (!snippetCode.trim()) {
        alert("Please enter code snippet to convert.");
        return;
      }
      filesToSend = [
        {
          path: `snippet.${sourceLang === "python" ? "py" : sourceLang === "javascript" ? "js" : "txt"}`,
          content: snippetCode,
        },
      ];
    }

    // =========================================================================
    // 1. PROJECT MODE: BATCHED CONVERSION PIPELINE (Prevents HTTP 413)
    // =========================================================================
    if (isProjectMode) {
      setIsTranslating(true);
      setPipelineError(null);
      batchAbortControllerRef.current = new AbortController();

      const totalEstimatedBatches = Math.ceil(filesToSend.length / batchSize);
      setBatchProgress({
        totalBatches: totalEstimatedBatches,
        completedBatches: 0,
        failedBatches: 0,
        currentBatchIndex: 0,
        currentBatchNumber: 1,
        currentBatchLabel: "Initializing file batches...",
        totalSourceFiles: filesToSend.length,
        convertedFilesCount: 0,
        failedFilesCount: 0,
        percent: 0,
        statusText: `Preparing ${filesToSend.length} files in batches of ${batchSize}...`,
        isProcessing: true,
        isCompleted: false,
        hasErrors: false,
        failedFiles: [],
        elapsedSeconds: 0,
      });

      setTerminalOutput(
        `[Batched Conversion Pipeline Initiated]\n` +
        `• Target: ${targetLang} (${targetFrontend} / ${targetBackend})\n` +
        `• Total Files: ${filesToSend.length} project files\n` +
        `• Batch Size: ${batchSize} files per request (concurrency: 2)\n` +
        `• Strategy: Folders grouped by module, preserving relative paths & combining into 1 single project ZIP.\n` +
        `=======================================================\n`
      );

      const isJspSource =
        sourceLang === "jsp" ||
        filesToSend.some((f) => f.path.endsWith(".jsp") || f.path.endsWith(".jspf"));

      const payloadBase = {
        source_language: sourceLang,
        source_frontend: projectAnalysis?.sourceFrontend,
        source_backend: projectAnalysis?.sourceBackend,
        target_language: targetLang,
        target_frontend: targetFrontend,
        target_backend: targetBackend,
        sql_dialects:
          sourceLang === "sql" || targetLang === "sql"
            ? { source: sourceSqlDialect, target: targetSqlDialect }
            : undefined,
        is_jsp_split: isJspSource,
        conversion_instructions: conversionInstructions,
        preview_description: previewDescription,
        target_description: previewDescription,
        reference_image: referenceImage,
        target_image: referenceImage,
        max_attempts: 1,
        is_project_mode: true,
      };

      try {
        const result = await runBatchedConversion(
          filesToSend,
          payloadBase,
          {
            batchSize,
            maxRetries: 3,
            concurrency: 2,
            groupByFolder: true,
          },
          {
            onBatchStart: (batch, progress) => {
              setBatchProgress(progress);
              setTerminalOutput((prev) => `${prev}\n[Batch ${batch.batchNumber}/${batch.totalBatches}] Processing ${batch.label}...`);
            },
            onBatchProgress: (progress) => {
              setBatchProgress(progress);
            },
            onBatchComplete: (batch, accumulatedFiles, progress) => {
              setBatchProgress(progress);
              setTranslatedFiles(accumulatedFiles);
              if (!selectedOutputPath && accumulatedFiles[0]) {
                setSelectedOutputPath(accumulatedFiles[0].path);
              }
              setTerminalOutput((prev) => `${prev}\n✓ [Batch ${batch.batchNumber}/${batch.totalBatches}] Converted in ${batch.duration}s (${progress.convertedFilesCount}/${progress.totalSourceFiles} files done)`);
            },
            onBatchFailed: (batch, error, progress) => {
              setBatchProgress(progress);
              setTerminalOutput((prev) => `${prev}\n⚠️ [Batch ${batch.batchNumber}/${batch.totalBatches}] Failed: ${error}`);
            },
          },
          batchAbortControllerRef.current.signal
        );

        setBatchResult(result);
        setTranslatedFiles(result.allOutputFiles);
        if (result.allOutputFiles.length > 0 && !selectedOutputPath) {
          setSelectedOutputPath(result.allOutputFiles[0].path);
        }
        setIsTranslating(false);
        setBatchProgress((prev) => (prev ? { ...prev, isProcessing: false, isCompleted: true } : null));

        const summaryText =
          `\n=======================================================\n` +
          `[Batched Project Conversion Complete]\n` +
          `• Total Files Targeted: ${result.totalSourceFiles}\n` +
          `• Total Files Converted: ${result.convertedSourceFilesCount} (${result.totalSourceFiles > 0 ? Math.round((result.convertedSourceFilesCount / result.totalSourceFiles) * 100) : 0}%)\n` +
          `• Total Files Failed/Skipped: ${result.failedSourceFilesCount}\n` +
          `• Total Files in Combined Final ZIP: ${result.totalOutputFilesCount}\n` +
          `• Total Batches Processed: ${result.batches.length}\n` +
          `• Pipeline Elapsed Time: ${result.duration}s\n` +
          `=======================================================\n` +
          (result.failedSourceFilesCount > 0
            ? `⚠️ Warning: ${result.failedSourceFilesCount} files failed. Click 'ZIP' in header to review or retry failed batches.`
            : `✓ Ready for download. Click 'ZIP' in the header to view summary and download the single combined archive.`);

        setTerminalOutput((prev) => `${prev}${summaryText}`);

        const builtPreview = updateLivePreview(result.allOutputFiles, {
          previewMockApiOverride: result.previewMockApi,
          resetMockStorage: true,
          terminalOutputText: result.terminalOutput || summaryText,
          startCmdText: result.startCmd || "",
        });

        setLastResponse({
          success: result.success,
          is_project_mode: true,
          source_language: sourceLang,
          source_frontend: projectAnalysis?.sourceFrontend,
          source_backend: projectAnalysis?.sourceBackend,
          target_language: targetLang,
          target_frontend: targetFrontend,
          target_backend: targetBackend,
          translated_files: result.allOutputFiles,
          final_code: result.allOutputFiles[0]?.content || "",
          start_cmd: result.startCmd || "",
          preview_url: "/api/preview/live",
          preview_html: builtPreview.html,
          preview_mock_api: result.previewMockApi,
          terminal_output: summaryText,
          attempts_used: 1,
          max_attempts: maxAttempts,
          history: [],
          total_duration: result.duration,
        });

        // Record in translation history
        const now = Date.now();
        const historyRecord: TranslationAttemptRecord = {
          id: `batch-attempt-${now}`,
          timestamp: now,
          formattedTime: new Date(now).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          sourceLang,
          targetLang,
          targetFrontend,
          targetBackend,
          status: result.success ? "success" : "warning",
          attemptsUsed: 1,
          maxAttempts: 3,
          filesCount: result.totalOutputFilesCount,
          duration: result.duration,
          summary: `Batched conversion: ${result.convertedSourceFilesCount}/${result.totalSourceFiles} files converted (${result.batches.length} batches).`,
          code: result.allOutputFiles[0]?.content || "",
          steps: [],
          files: result.allOutputFiles,
        };
        setTranslationHistory((prev) => [historyRecord, ...prev]);

        // If some batches failed, alert user and show summary modal so they can retry or inspect
        if (result.failedSourceFilesCount > 0) {
          setShowBatchSummaryModal(true);
        } else {
          setIsPanelMinimized(false);
          setActiveTab("preview");
          setPreviewKey((k) => k + 1);
        }
      } catch (batchErr: any) {
        setIsTranslating(false);
        setPipelineError({
          message: batchErr?.message || "Batch conversion error",
          actionableAdvice: "Check network connectivity or retry failed batches.",
        });
        setTerminalOutput((prev) => `${prev}\n\n[Batch Error]: ${batchErr?.message || String(batchErr)}`);
      }
      return;
    }

    // =========================================================================
    // 2. SNIPPET MODE: SINGLE REQUEST TRANSLATION
    // =========================================================================
    setIsTranslating(true);
    setPipelineError(null);
    setCurrentAttempt(1);
    setTerminalOutput(
      `[Pipeline Initiated] Translating code snippet...\n` +
      (sourceLang === "sql"
        ? `SQL Dialect Conversion: ${sourceSqlDialect.toUpperCase()} -> ${targetSqlDialect.toUpperCase()}\n`
        : `Source: ${sourceLang} -> Target: ${targetLang} (${targetFrontend} / ${targetBackend})\n`) +
      `Analyzing dependencies, compiling AST, and binding server port 0.0.0.0:3000...`
    );

    try {
      const isJspSource =
        sourceLang === "jsp" ||
        filesToSend.some((f) => f.path.endsWith(".jsp") || f.path.endsWith(".jspf")) ||
        (!isProjectMode && typeof snippetCode === "string" && (snippetCode.includes("<%@ page") || snippetCode.includes("<%=") || snippetCode.includes("<% ")));

      const res = await fetch("/api/translate-and-run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          files: filesToSend,
          source_code: !isProjectMode ? snippetCode : undefined,
          source_language: sourceLang,
          source_frontend: projectAnalysis?.sourceFrontend,
          source_backend: projectAnalysis?.sourceBackend,
          target_language: targetLang,
          target_frontend: targetFrontend,
          target_backend: targetBackend,
          sql_dialects:
            sourceLang === "sql" || targetLang === "sql"
              ? { source: sourceSqlDialect, target: targetSqlDialect }
              : undefined,
          is_jsp_split: isJspSource,
          conversion_instructions: conversionInstructions,
          preview_description: previewDescription,
          target_description: previewDescription,
          reference_image: referenceImage,
          target_image: referenceImage,
          max_attempts: maxAttempts,
          is_project_mode: isProjectMode,
          file_manifest: {
            total_files: filesToSend.length,
            backend_files: filesToSend
              .filter(
                (f) =>
                  /\.(java|py|go|rs|cs|cpp|c|rb|php|kt|swift|scala)$/i.test(f.path) ||
                  f.path.includes("backend/") ||
                  f.path.includes("server/") ||
                  f.path.includes("controller") ||
                  f.path.includes("src/main/java")
              )
              .map((f) => f.path),
            frontend_files: filesToSend
              .filter(
                (f) =>
                  /\.(jsx?|tsx?|html|css|vue|svelte|jsp)$/i.test(f.path) ||
                  f.path.includes("frontend/") ||
                  f.path.includes("client/")
              )
              .map((f) => f.path),
          },
        }),
      });

      if (res.status === 413) {
        const errorMsg = `HTTP 413: Request Entity Too Large (${filesToSend.length} files selected)`;
        const advice = "The request payload exceeds the server limit. 1) Uncheck background/build folders (e.g. target/, build/, dist/, node_modules) in the Source Tree. 2) Batch the translation by selecting core source files (e.g. only files in src/). 3) Ensure large binary assets are excluded.";
        setPipelineError({
          message: errorMsg,
          actionableAdvice: advice,
        });
        setTerminalOutput((prev) => `${prev}\n\n[HTTP 413 - Request Entity Too Large]: Attempted to send ${filesToSend.length} project files in a single request.\n\nResolution Steps:\n1. Exclude Dependency and Build Folders: Uncheck build/, target/, .venv, node_modules in the Source Tree.\n2. Batch the Translation: Translate core source code in architectural batches (e.g., database models first, then controllers, then views).\n3. Check File Sizes: Ensure large static assets are not checked.`);
        return;
      }

      let data: (TranslationResponse & { error?: string; detail?: string }) | null = null;
      const rawText = await res.text();
      try {
        data = JSON.parse(rawText);
      } catch {
        const cleanSnippet = rawText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
        data = {
          success: false,
          error: `Server responded with HTTP ${res.status} (${res.statusText || "Error"})`,
          detail: cleanSnippet || "The server returned an unexpected response. If the container is cold-starting, please retry in a few seconds.",
          translated_files: [],
          final_code: "",
          total_duration: 0,
          attempts_used: 1,
          max_attempts: 1,
          history: [],
          terminal_output: "",
        };
      }

      if (!res.ok || data?.error) {
        const errorMsg = data?.error || `Request failed with status ${res.status}`;
        const detailMsg = data?.detail ? `\n${data.detail}` : "";
        setPipelineError({
          message: errorMsg,
          actionableAdvice: data?.detail || "Click 'Retry Transition' to resume or check your AST configuration.",
        });
        setTerminalOutput((prev) => `${prev}\n\n[Pipeline Error]: ${errorMsg}${detailMsg}`);
        return;
      }

      setLastResponse(data);
      setCurrentAttempt(data.attempts_used || 1);

      // Record this translation attempt in history
      const now = Date.now();
      const newAttemptRecord: TranslationAttemptRecord = {
        id: `attempt-${now}`,
        timestamp: now,
        formattedTime: new Date(now).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        sourceLang: sourceLang,
        targetLang: targetLang,
        targetFrontend: sourceLang === "sql" ? "SQL Dialect Migration" : targetFrontend,
        targetBackend: sourceLang === "sql" ? `${sourceSqlDialect.toUpperCase()} ➔ ${targetSqlDialect.toUpperCase()}` : targetBackend,
        status: data.success ? "success" : "error",
        attemptsUsed: data.attempts_used || 1,
        maxAttempts: maxAttempts,
        filesCount: data.translated_files?.length || (isProjectMode ? sourceFiles.length : 1),
        duration: data.total_duration || 1.8,
        summary: data.terminal_output
          ? data.terminal_output.slice(0, 220).replace(/[\n\r]+/g, " ")
          : `Transition targeting ${targetFrontend} + ${targetBackend} completed.`,
        code: data.final_code,
        steps: data.history || [],
        files: data.translated_files,
      };
      setTranslationHistory((prev) => [newAttemptRecord, ...prev]);

      const resolvedOutputFiles: ProjectFile[] =
        data.translated_files && data.translated_files.length > 0
          ? data.translated_files
          : data.final_code
          ? [{ path: `output.${targetLang === "python" ? "py" : targetLang === "java" ? "java" : "tsx"}`, content: data.final_code }]
          : [];

      if (resolvedOutputFiles.length > 0) {
        setTranslatedFiles(resolvedOutputFiles);
        setSelectedOutputPath(resolvedOutputFiles[0]?.path || "");
      }

      const terminalText = data.terminal_output || "Translation and runtime execution completed.";
      setTerminalOutput(terminalText);

      // Update live preview HTML immediately and switch to PREVIEW tab
      if (resolvedOutputFiles.length > 0 || data.preview_html) {
        updateLivePreview(resolvedOutputFiles, {
          htmlOverride: data.preview_html,
          mockSeedOverride: data.mock_seed_data,
          previewMockApiOverride: data.preview_mock_api,
          resetMockStorage: true,
          terminalOutputText: terminalText,
          startCmdText: data.start_cmd || "",
        });
        setIsPanelMinimized(false);
        setActiveTab("preview");
        setPreviewKey((k) => k + 1);
      } else {
        setActiveTab("terminal");
      }
    } catch (err: any) {
      let cause = "";
      let actionableAdvice = "";

      if (err.name === "AbortError" || err.message?.toLowerCase().includes("timeout")) {
        cause = "Request timed out during multi-file AST translation or sandbox container boot.";
        actionableAdvice = "The container may have been installing dependencies. Click 'Retry Transition' to re-run without re-uploading.";
      } else if (err.message?.toLowerCase().includes("failed to fetch") || !navigator.onLine) {
        cause = "Sandbox container or API server is unreachable (connection refused or cold boot).";
        actionableAdvice = "Verify local connection and click 'Retry Transition' to reconnect.";
      } else {
        cause = `API Error: ${err.message || "Unknown error"}`;
        actionableAdvice = "Review the syntax in your selected files or check the Agent Logs tab for detailed diagnostic traces.";
      }

      setPipelineError({
        message: cause,
        actionableAdvice,
      });

      // Record failed run in history
      const errTime = Date.now();
      const failedRecord: TranslationAttemptRecord = {
        id: `attempt-err-${errTime}`,
        timestamp: errTime,
        formattedTime: new Date(errTime).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        sourceLang: sourceLang,
        targetLang: targetLang,
        targetFrontend: targetFrontend,
        targetBackend: targetBackend,
        status: "error",
        attemptsUsed: 1,
        maxAttempts: maxAttempts,
        filesCount: isProjectMode ? sourceFiles.length : 1,
        duration: 1.2,
        summary: cause,
        steps: [
          {
            attempt: 1,
            code: "// Pipeline failure trace",
            status: "error",
            stdout: "",
            stderr: cause,
            error: cause,
            execution_time: 1.2,
            timestamp: errTime / 1000,
            explanation: actionableAdvice,
          },
        ],
      };
      setTranslationHistory((prev) => [failedRecord, ...prev]);

      setTerminalOutput(
        (prev) =>
          `${prev}\n\n======================================================\n` +
          `[ACTIONABLE PIPELINE DIAGNOSTIC]\n` +
          `Cause: ${cause}\n` +
          `Recommended Action: ${actionableAdvice}\n` +
          `======================================================`
      );
    } finally {
      setIsTranslating(false);
    }
  };

  // Reset Session & New Upload
  const handleNewUpload = async () => {
    try {
      fetch("/api/reset-session", { method: "POST" }).catch(() => {});
      fetch("/api/sandbox/teardown", { method: "POST" }).catch(() => {});
    } catch (err) {
      console.warn("Reset error:", err);
    }

    // Clear ALL client state: uploaded files, classification, selections, output, preview
    setSourceFiles([]);
    setSelectedSourcePath("");
    setCheckedFilePaths(new Set());
    setPendingFiles([]);
    setPendingClassification(null);
    setProjectAnalysis(null);
    setTranslatedFiles([]);
    setSelectedOutputPath("");
    setLastResponse(null);
    setPreviewHtml(null);
    setPreviewUrl(null);
    setMockSeedData(undefined);
    setPreviewMockApi(undefined);
    clearPreviewMockStorage();
    setPipelineError(null);
    setPreviewDescription("");
    setReferenceImage(null);
    setConversionInstructions("");
    setTerminalOutput("Session reset cleanly. Upload project files or drop a folder to begin.");
    setActiveTab("terminal");
    setIsProjectMode(true);
    // Collapse bottom panel so UploadZone has full workspace height and is never cut off
    setIsPanelMinimized(true);
    setIsPanelMaximized(false);
    setOauthToast("Workspace cleared. Choose your project files or drop a folder below.");
    setTimeout(() => setOauthToast(null), 3500);
  };

  // Listen for cross-origin OAuth completion message from popup
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith(".run.app") && !origin.includes("localhost") && !origin.includes("127.0.0.1")) {
        return;
      }
      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        const user = event.data.user as AuthUser;
        if (user) {
          setCurrentUser(user);
          setUserEmail(user.email);
          setIsOAuthAuthenticating(false);
          setShowOAuthModal(false);
          setOauthToast(`Welcome, ${user.name}! Authenticated via ${user.provider || "OAuth"}.`);
          try {
            localStorage.setItem("polyglot_user", JSON.stringify(user));
            localStorage.setItem("polyglot_user_email", user.email);
          } catch (e) {}
          setTimeout(() => setOauthToast(null), 5000);
        }
      }
    };

    window.addEventListener("message", handleOAuthMessage);
    return () => window.removeEventListener("message", handleOAuthMessage);
  }, []);

  // Fetch OAuth configuration & existing session on initial mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("polyglot_user");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.email) {
          setCurrentUser(parsed);
          setUserEmail(parsed.email);
        }
      }
    } catch (e) {}

    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setCurrentUser(data.user);
          setUserEmail(data.user.email);
          try {
            localStorage.setItem("polyglot_user", JSON.stringify(data.user));
          } catch (e) {}
        }
      })
      .catch(() => {});

    fetch("/api/auth/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg) setOAuthConfig(cfg);
      })
      .catch(() => {});
  }, []);

  const handleInitiateOAuth = async (provider: "github" | "google") => {
    setIsOAuthAuthenticating(true);
    try {
      const res = await fetch(`/api/auth/url?provider=${provider}`);
      if (!res.ok) throw new Error("Failed to get OAuth authorization URL");
      const data = await res.json();
      if (!data.url) throw new Error("Missing authorization URL in response");

      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      const popup = window.open(
        data.url,
        "oauth_popup",
        `width=${width},height=${height},left=${left},top=${top},status=no,toolbar=no,menubar=no`
      );

      if (!popup) {
        alert("OAuth popup was blocked by your browser. Please allow popups to sign in.");
        setIsOAuthAuthenticating(false);
      } else {
        popup.focus();
      }
    } catch (err: any) {
      console.error("OAuth trigger error:", err);
      alert(err.message || "Failed to trigger OAuth flow.");
      setIsOAuthAuthenticating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (e) {}
    setCurrentUser(null);
    setUserEmail("");
    try {
      localStorage.removeItem("polyglot_user");
      localStorage.removeItem("polyglot_user_email");
    } catch (e) {}
    setOauthToast("Signed out successfully.");
    setTimeout(() => setOauthToast(null), 3000);
  };

  // Download converted files as combined ZIP
  const handleDownloadZip = () => {
    if (translatedFiles.length === 0 || isTranslating) return;
    if (isProjectMode) {
      setShowBatchSummaryModal(true);
    } else {
      downloadFilesAsZip(translatedFiles, targetLang);
    }
  };

  // Retry only the failed batches from a previous run
  const handleRetryFailedBatches = async () => {
    if (!batchResult) return;
    const failedBatches = batchResult.batches.filter((b) => b.status === "failed");
    if (failedBatches.length === 0) return;

    setIsRetryingFailedBatches(true);
    setTerminalOutput((prev) => `${prev}\n\n[Retrying Failed Batches] Retrying ${failedBatches.length} failed batch(es)...`);

    const payloadBase = {
      source_language: sourceLang,
      source_frontend: projectAnalysis?.sourceFrontend,
      source_backend: projectAnalysis?.sourceBackend,
      target_language: targetLang,
      target_frontend: targetFrontend,
      target_backend: targetBackend,
      sql_dialects:
        sourceLang === "sql" || targetLang === "sql"
          ? { source: sourceSqlDialect, target: targetSqlDialect }
          : undefined,
      conversion_instructions: conversionInstructions,
      preview_description: previewDescription,
      target_description: previewDescription,
      reference_image: referenceImage,
      target_image: referenceImage,
      max_attempts: 1,
      is_batch: true,
      skip_scaffold: true,
      is_project_mode: true,
    };

    try {
      const retryResult = await retryFailedBatches(
        failedBatches,
        translatedFiles,
        payloadBase,
        {
          onBatchStart: (batch) => {
            setTerminalOutput((prev) => `${prev}\n[Retrying Batch ${batch.batchNumber}] ${batch.label}...`);
          },
          onBatchComplete: (batch, accumulated) => {
            setTranslatedFiles(accumulated);
            setTerminalOutput((prev) => `${prev}\n✓ [Batch ${batch.batchNumber}] Successfully re-converted!`);
          },
          onBatchFailed: (batch, err) => {
            setTerminalOutput((prev) => `${prev}\n⚠️ [Batch ${batch.batchNumber}] Still failed: ${err}`);
          },
        }
      );

      setBatchResult(retryResult);
      setTranslatedFiles(retryResult.allOutputFiles);
      if (retryResult.allOutputFiles.length > 0) {
        const mergedRetryMockApi = { ...(previewMockApi || {}), ...(retryResult.previewMockApi || {}) };
        updateLivePreview(retryResult.allOutputFiles, {
          previewMockApiOverride: Object.keys(mergedRetryMockApi).length > 0 ? mergedRetryMockApi : undefined,
          resetMockStorage: true,
          terminalOutputText: retryResult.terminalOutput || terminalOutput,
          startCmdText: retryResult.startCmd || lastResponse?.start_cmd || "",
        });
        setPreviewKey((k) => k + 1);
      }
      if (retryResult.failedFiles.length === 0) {
        setTerminalOutput((prev) => `${prev}\n✓ All batches have succeeded! Total output files in final ZIP: ${retryResult.allOutputFiles.length}`);
        setIsPanelMinimized(false);
        setActiveTab("preview");
      }
    } catch (err: any) {
      setTerminalOutput((prev) => `${prev}\n[Retry Error]: ${err?.message || String(err)}`);
    } finally {
      setIsRetryingFailedBatches(false);
    }
  };

  // Copy code to clipboard
  const handleCopyCode = () => {
    if (!activeOutputContent) return;
    navigator.clipboard.writeText(activeOutputContent);
    setHasCopiedOutput(true);
    setTimeout(() => setHasCopiedOutput(false), 2000);
  };

  // Monaco languages
  const sourceMonacoLang = useMemo(() => {
    if (!isProjectMode) {
      const match = SUPPORTED_LANGUAGES.find((l) => l.id === sourceLang);
      return match ? match.monacoLang : "python";
    }
    return getMonacoLanguage(selectedSourcePath, sourceLang);
  }, [isProjectMode, selectedSourcePath, sourceLang]);

  const outputMonacoLang = useMemo(() => {
    return getMonacoLanguage(selectedOutputPath, targetLang);
  }, [selectedOutputPath, targetLang]);

  const isJspSplitActive = useMemo(() => {
    const hasFrontend = translatedFiles.some(
      (f) =>
        /\.(tsx|jsx|html|vue|svelte|css)$/i.test(f.path) ||
        f.path.includes("components/") ||
        f.path.includes("frontend/") ||
        f.path.includes("src/App.")
    );
    const hasBackend = translatedFiles.some(
      (f) =>
        /\.(java|py|go|rs|cs|php|kt)$/i.test(f.path) ||
        f.path.includes("controller") ||
        f.path.includes("service") ||
        f.path.includes("backend/") ||
        f.path.includes("server/") ||
        f.path.includes("src/main/java") ||
        (f.path.endsWith(".ts") && (f.path.includes("server") || f.path.includes("api") || f.path.includes("routes")))
    );
    return Boolean(lastResponse?.is_jsp_split_performed) ||
      (translatedFiles.length >= 2 && hasFrontend && hasBackend && (sourceLang === "jsp" || sourceFiles.some((f) => f.path.endsWith(".jsp"))));
  }, [translatedFiles, lastResponse, sourceLang, sourceFiles]);

  if (currentView === "landing") {
    return (
      <InteractiveLandingPage
        onEnterWorkspace={(email, profile) => {
          if (email) {
            setUserEmail(email);
            if (profile) {
              setCurrentUser(profile);
            }
            try {
              localStorage.setItem("polyglot_user_email", email);
              if (profile) {
                localStorage.setItem("polyglot_user", JSON.stringify(profile));
              }
            } catch {}
          }
          setCurrentView("ide");
        }}
        onLoadPreset={(idx) => {
          loadPreset(idx);
          setCurrentView("ide");
        }}
        onSelectMode={(isProj) => {
          setIsProjectMode(isProj);
          setCurrentView("ide");
        }}
        onConfigureTransition={(cfg) => {
          setSourceLang(cfg.sourceLang);
          setTargetLang(cfg.targetLang);
          setTargetFrontend(cfg.targetFrontend);
          setTargetBackend(cfg.targetBackend);
          setCurrentView("ide");
        }}
        currentConfig={{
          sourceLang,
          targetLang,
          targetFrontend,
          targetBackend,
          filesCount: sourceFiles.length,
          isProjectMode,
        }}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-[#07090E] text-white select-none overflow-hidden font-sans">
      {/* ========================================================================= */}
      {/* 1. TOP APPLICATION NAVIGATION BAR                                          */}
      {/* ========================================================================= */}
      <header className="h-11 bg-[#090B10] border-b border-[#1A1E2B] px-3 flex items-center justify-between shrink-0 z-30 gap-2">
        {/* Left: Sidebar Toggle, Logo & Workspace Mode Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isProjectMode && sourceFiles.length > 0 && (
            <button
              id="toggle-sidebar-btn"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={sidebarCollapsed ? "Expand Explorer" : "Collapse Explorer"}
              className={`p-1.5 rounded-md border text-xs transition-colors cursor-pointer ${
                !sidebarCollapsed
                  ? "bg-[#141724] border-[#252B3E] text-cyan-400 hover:text-white"
                  : "bg-transparent border-transparent text-zinc-400 hover:text-white hover:bg-[#121522]"
              }`}
            >
              {sidebarCollapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}

          <div className="flex items-center gap-2">
            <CodeConverterLogo size={24} />
            <span className="font-bold text-xs sm:text-sm tracking-tight text-white font-mono flex items-center gap-1.5">
              Code Transition
              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 hidden sm:inline">
                V4.0
              </span>
            </span>
          </div>

          {/* View Switcher: Dashboard vs Studio */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#121522] border border-[#23283B]">
            <button
              id="nav-dashboard-view-btn"
              onClick={() => setCurrentView("landing")}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                currentView === "landing" ? "bg-cyan-500 text-black font-semibold shadow-sm" : "text-zinc-400 hover:text-white"
              }`}
              title="Open Code Transition V4.0 Dashboard"
            >
              <LayoutDashboard className="w-3 h-3" />
              <span>Dashboard</span>
            </button>
            <button
              id="nav-studio-view-btn"
              onClick={() => setCurrentView("ide")}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                currentView === "ide" ? "bg-cyan-500 text-black font-semibold shadow-sm" : "text-zinc-400 hover:text-white"
              }`}
              title="Open Transition Code Studio"
            >
              <FileCode2 className="w-3 h-3" />
              <span>Studio</span>
            </button>
          </div>

          {/* Mode Switcher: Project vs Snippet */}
          <div className="hidden sm:flex items-center p-0.5 rounded-lg bg-[#121522] border border-[#23283B]">
            <button
              id="switch-project-mode-btn"
              onClick={() => setIsProjectMode(true)}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                isProjectMode ? "bg-[#1E253A] text-cyan-300 font-semibold" : "text-zinc-400 hover:text-white"
              }`}
            >
              <FolderTree className="w-3 h-3" />
              <span>Project</span>
            </button>
            <button
              id="switch-snippet-mode-btn"
              onClick={() => setIsProjectMode(false)}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                !isProjectMode ? "bg-[#1E253A] text-cyan-300 font-semibold" : "text-zinc-400 hover:text-white"
              }`}
            >
              <FileCode2 className="w-3 h-3" />
              <span>Snippet</span>
            </button>
          </div>
        </div>

        {/* Right: Actions, Presets, Keys, and Transition & Run */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Presets selector dropdown */}
          <div className="hidden md:flex items-center gap-1.5 bg-[#121522] border border-[#23283B] rounded-md px-2 py-1 text-xs">
            <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="text-zinc-400 text-[10px] font-mono uppercase">Preset:</span>
            <select
              id="quick-preset-select"
              onChange={(e) => {
                const idx = parseInt(e.target.value, 10);
                if (!isNaN(idx)) loadPreset(idx);
              }}
              className="bg-transparent text-amber-300 font-medium focus:outline-none cursor-pointer text-xs max-w-[150px] truncate"
              defaultValue=""
            >
              <option value="" disabled className="bg-[#121522] text-zinc-400">Load sample project...</option>
              {PRESET_PROJECTS.map((p, idx) => (
                <option key={idx} value={idx} className="bg-[#121522] text-white">
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Download Final Combined ZIP Button - only appears when full conversion is complete */}
          {!isTranslating && translatedFiles.length > 0 && (
            <button
              id="top-download-zip-btn"
              onClick={handleDownloadZip}
              title={`Download all ${translatedFiles.length} converted files as a single combined ZIP`}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer shadow-sm active:scale-95 ${
                batchResult?.failedFiles && batchResult.failedFiles.length > 0
                  ? "bg-amber-950/60 hover:bg-amber-900/60 border-amber-700/60 text-amber-300"
                  : "bg-emerald-950/60 hover:bg-emerald-900/60 border-emerald-700/60 text-emerald-300"
              }`}
            >
              <Download className={`w-3.5 h-3.5 ${batchResult?.failedFiles && batchResult.failedFiles.length > 0 ? "text-amber-400" : "text-emerald-400"}`} />
              <span className="hidden sm:inline">ZIP</span>
              <span className="px-1 py-0.2 rounded text-[10px] font-mono bg-black/40">
                {translatedFiles.length}
              </span>
            </button>
          )}

          {/* Project Mode: New Upload Button with Dropdown (Folder / Files / Dropzone) */}
          {isProjectMode && (
            <div className="relative flex items-center" ref={uploadDropdownRef}>
              <div className="inline-flex rounded-lg bg-[#141724] border border-[#252B3E] hover:border-cyan-500/50 shadow-sm transition-all overflow-hidden">
                <button
                  id="new-upload-btn"
                  onClick={handleNewUpload}
                  title="Start a new project upload (clears current workspace to upload new files or folders)"
                  className="flex items-center gap-1.5 px-2.5 py-1 text-zinc-300 hover:text-white hover:bg-[#1C2033] text-xs font-medium transition-colors cursor-pointer active:scale-95"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden sm:inline">New Upload</span>
                </button>
                <button
                  id="new-upload-dropdown-toggle"
                  onClick={() => setShowUploadDropdown(!showUploadDropdown)}
                  title="Upload options (folder or files)"
                  className="px-1.5 py-1 border-l border-[#252B3E] text-zinc-400 hover:text-white hover:bg-[#1C2033] transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>

              {/* Upload Dropdown Menu */}
              {showUploadDropdown && (
                <div className="absolute top-full right-0 mt-1.5 w-52 py-1 bg-[#121626] border border-[#232B45] rounded-xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 text-xs">
                  <button
                    onClick={() => {
                      headerFolderInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-200 hover:bg-cyan-500/10 hover:text-cyan-300 transition-colors text-left cursor-pointer"
                  >
                    <FolderUp className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div>
                      <div className="font-medium">Upload Project Folder</div>
                      <div className="text-[10px] text-zinc-400">Select directory from computer</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      headerFileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-200 hover:bg-cyan-500/10 hover:text-cyan-300 transition-colors text-left cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-indigo-400 shrink-0" />
                    <div>
                      <div className="font-medium">Upload Code Files</div>
                      <div className="text-[10px] text-zinc-400">Select multiple source files</div>
                    </div>
                  </button>
                  <div className="h-px bg-[#232B45] my-1" />
                  <button
                    onClick={() => {
                      handleNewUpload();
                      setShowUploadDropdown(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-300 hover:bg-rose-500/10 hover:text-rose-300 transition-colors text-left cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <div>
                      <div className="font-medium">Reset to Upload Dropzone</div>
                      <div className="text-[10px] text-zinc-500">Clear workspace and show dropzone</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Snippet Mode: Upload File & Clear Snippet actions */}
          {!isProjectMode && (
            <button
              id="upload-snippet-file-btn"
              onClick={() => headerFileInputRef.current?.click()}
              title="Upload single code snippet file"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141724] hover:bg-[#1C2033] border border-[#252B3E] hover:border-cyan-500/50 text-zinc-300 hover:text-white text-xs font-medium transition-all cursor-pointer active:scale-95"
            >
              <FileUp className="w-3 h-3 text-cyan-400" />
              <span className="hidden sm:inline">Upload File</span>
            </button>
          )}

          {!isProjectMode && snippetCode.trim().length > 0 && (
            <button
              id="clear-snippet-btn"
              onClick={() => {
                setSnippetCode("");
                setTranslatedFiles([]);
                setSelectedOutputPath("");
              }}
              title="Clear current snippet code"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141724] hover:bg-[#1C2033] border border-[#252B3E] hover:border-zinc-500 text-zinc-400 hover:text-white text-xs font-medium transition-all cursor-pointer active:scale-95"
            >
              <RotateCcw className="w-3 h-3 text-zinc-400 hover:text-rose-400" />
              <span className="hidden sm:inline">Clear Snippet</span>
            </button>
          )}

          {/* Hidden inputs for header direct file/folder upload in project mode */}
          <input
            ref={headerFolderInputRef}
            type="file"
            multiple
            // @ts-ignore
            webkitdirectory="true"
            directory=""
            className="hidden"
            onChange={handleHeaderFolderChange}
          />
          <input
            ref={headerFileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleHeaderFileChange}
          />

          {/* Gemini AI Architect Chatbot Toggle Button */}
          <button
            id="header-gemini-chat-btn"
            onClick={() => setIsChatBotOpen(!isChatBotOpen)}
            title="Open Gemini AI Architecture & Code Transition Assistant"
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95 shrink-0 ${
              isChatBotOpen
                ? "bg-gradient-to-r from-cyan-600 to-indigo-600 border-cyan-400 text-white shadow-[0_0_12px_rgba(6,182,212,0.35)]"
                : "bg-[#141828] hover:bg-[#1C223A] border-cyan-500/40 hover:border-cyan-400 text-cyan-300 hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="hidden sm:inline">Gemini AI Bot</span>
            <span className="sm:hidden">AI Bot</span>
            {(previewDescription || referenceImage) && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Target Spec & Image Active" />
            )}
          </button>

          {/* PRIMARY ACTION: Transition & Run */}
          <button
            id="translate-and-run-btn"
            disabled={isTranslating}
            onClick={handleTranslateAndRun}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-500 hover:from-blue-500 hover:to-teal-400 text-white font-semibold text-xs transition-all shadow-[0_0_12px_rgba(6,182,212,0.35)] active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {isTranslating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Transitioning...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Transition & Run</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. TARGET ARCHITECTURE & CONVERSION CONTROL RIBBON (TWO-TIER HIERARCHY)   */}
      {/* ========================================================================= */}
      <div className="bg-[#0C0F17] border-b border-[#1E2333] flex flex-col shrink-0 z-20 shadow-sm divide-y divide-[#1A2030]/80">
        {/* Tier 1: Base Language Conversion (FROM / TO) + Presets + Repair Loops */}
        <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-[#0A0D15]">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {/* Simpler, separate FROM/TO Language Dropdown */}
            <div className="flex items-center gap-1.5 bg-[#141724] border border-[#252B3E] rounded-md px-2.5 py-1 text-xs shadow-sm">
              <span className="text-zinc-400 text-[10px] uppercase font-mono tracking-wider font-semibold">From:</span>
              <select
                id="source-language-select"
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer text-xs pr-1"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id} className="bg-[#141724] text-white">
                    {lang.name}
                  </option>
                ))}
              </select>

              <span className="text-cyan-400 font-mono text-xs px-0.5">→</span>

              <span className="text-zinc-400 text-[10px] uppercase font-mono tracking-wider font-semibold">To:</span>
              <select
                id="target-language-select"
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="bg-transparent text-cyan-300 font-semibold focus:outline-none cursor-pointer text-xs pr-1"
              >
                {/* Exclude JSP from target options to prevent broken 1:1 rewrite! */}
                {SUPPORTED_LANGUAGES.filter((l) => l.id !== "jsp").map((lang) => (
                  <option key={lang.id} value={lang.id} className="bg-[#141724] text-white">
                    {lang.name}
                  </option>
                ))}
              </select>
            </div>

            {/* SQL Dialect Conversion Controls & Note (when source or target is SQL) */}
            {(sourceLang === "sql" || targetLang === "sql") && (
              <div className="flex items-center gap-2 bg-amber-950/40 border border-amber-500/50 rounded-md px-2.5 py-1 text-xs text-amber-200 shadow-sm animate-fadeIn">
                <span className="text-[10px] font-mono uppercase font-bold text-amber-300">Dialect:</span>
                <select
                  id="source-sql-dialect-select"
                  value={sourceSqlDialect}
                  onChange={(e) => setSourceSqlDialect(e.target.value)}
                  className="bg-transparent text-white font-medium focus:outline-none cursor-pointer text-xs"
                >
                  {SQL_DIALECTS.map((d) => (
                    <option key={d.id} value={d.id} className="bg-[#141724] text-white">
                      {d.name}
                    </option>
                  ))}
                </select>
                <span className="text-amber-400 font-mono">→</span>
                <select
                  id="target-sql-dialect-select"
                  value={targetSqlDialect}
                  onChange={(e) => setTargetSqlDialect(e.target.value)}
                  className="bg-transparent text-amber-300 font-semibold focus:outline-none cursor-pointer text-xs"
                >
                  {SQL_DIALECTS.map((d) => (
                    <option key={d.id} value={d.id} className="bg-[#141724] text-white">
                      {d.name}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/60 text-amber-300 font-mono">
                  Dialect Mode (DDL & Query Migration • Web frameworks bypassed)
                </span>
              </div>
            )}

            {/* JSP Architectural Split Alert Badge - ONLY displayed when JSP split actually occurred with both frontend and backend files generated */}
            {isJspSplitActive && (
              <div
                id="jsp-split-badge"
                className="flex items-center gap-1.5 bg-cyan-950/60 border border-cyan-500/50 rounded-md px-2.5 py-1 text-xs text-cyan-200 shadow-sm animate-fadeIn"
              >
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span className="font-semibold text-cyan-300">Legacy JSP Split:</span>
                <span className="text-zinc-300 text-[11px]">
                  View &amp; JSTL decoupled to Frontend ({targetFrontend}) • Scriptlets &amp; Servlets decoupled to Backend ({targetBackend})
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Configurable Batch Size for Project Conversion */}
            <div
              className="flex items-center gap-1.5 bg-[#141724] border border-[#252B3E] rounded-md px-2 py-1 text-xs"
              title="Configurable batch size for project conversion requests (splits large projects into batches to avoid HTTP 413)"
            >
              <Layers className="w-3 h-3 text-indigo-400" />
              <span className="text-zinc-400 text-[10px] font-mono">Batch:</span>
              <select
                id="batch-size-select"
                value={batchSize}
                onChange={(e) => handleUpdateBatchSize(Number(e.target.value))}
                className="bg-transparent text-indigo-300 font-mono font-medium focus:outline-none cursor-pointer text-xs"
              >
                {BATCH_SIZE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#141724] text-white">
                    {opt.value} files
                  </option>
                ))}
              </select>
            </div>

            {/* Configurable File Processing Cap */}
            <div
              className="flex items-center gap-1.5 bg-[#141724] border border-[#252B3E] rounded-md px-2 py-1 text-xs"
              title="Configurable maximum files processed when loading a folder"
            >
              <Sliders className="w-3 h-3 text-zinc-400" />
              <span className="text-zinc-400 text-[10px] font-mono">Cap:</span>
              <select
                id="file-cap-select"
                value={fileCap}
                onChange={(e) => handleUpdateFileCap(Number(e.target.value))}
                className="bg-transparent text-cyan-300 font-mono font-medium focus:outline-none cursor-pointer text-xs"
              >
                {FILE_CAP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#141724] text-white">
                    {opt.value === 0 ? "Unlimited" : `${opt.value.toLocaleString()} files`}
                  </option>
                ))}
              </select>
            </div>

            {/* Ingestion Audit Log Button */}
            {liveAuditReport && (
              <button
                type="button"
                id="open-scan-audit-btn"
                onClick={() => setShowAuditModal(true)}
                className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#171B2B] hover:bg-[#20263C] text-zinc-300 hover:text-white border border-[#282F48] text-xs font-mono transition-colors cursor-pointer"
                title="View Folder Ingestion Audit (dropped files & unchecked breakdown)"
              >
                <FolderTree className="w-3 h-3 text-cyan-400" />
                <span>Audit</span>
                {liveAuditReport.droppedFiles.length > 0 && (
                  <span className="px-1 py-0.2 rounded text-[9px] bg-amber-950 text-amber-400 border border-amber-800">
                    -{liveAuditReport.droppedFiles.length}
                  </span>
                )}
                {liveAuditReport.uncheckedFiles.length > 0 && (
                  <span className="px-1 py-0.2 rounded text-[9px] bg-indigo-950 text-indigo-400 border border-indigo-800">
                    {liveAuditReport.uncheckedFiles.length} unchkd
                  </span>
                )}
              </button>
            )}

            {/* Configurable Retry Count Dropdown (1, 3, 5) */}
            <div className="flex items-center gap-1 bg-[#141724] border border-[#252B3E] rounded-md px-2 py-1 text-xs">
              <Wrench className="w-3 h-3 text-zinc-400" />
              <span className="text-zinc-400 text-[10px] font-mono">Retries:</span>
              <select
                id="max-attempts-select"
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
                className="bg-transparent text-cyan-300 font-mono font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value={1} className="bg-[#141724] text-white">1 (Fast)</option>
                <option value={3} className="bg-[#141724] text-white">3 (Recommended)</option>
                <option value={5} className="bg-[#141724] text-white">5 (Deep Fix)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tier 2: Project Architecture (Frontend & Backend Frameworks) */}
        <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-[#0C0F17]">
          {sourceLang === "sql" ? (
            <div className="text-zinc-400 text-[11px] font-mono flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span>SQL dialect conversion mode active: Web application frameworks bypassed for direct schema & query syntax translation.</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {/* Target Frontend Selector */}
              <div className="flex items-center gap-1.5 bg-[#141724] border border-indigo-500/30 hover:border-indigo-500/50 rounded-md px-2.5 py-1 text-xs shadow-sm transition-colors">
                <Layers className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="text-indigo-300 text-[10px] uppercase font-mono tracking-wider font-semibold whitespace-nowrap">
                  Frontend:
                </span>
                <select
                  id="target-frontend-select"
                  value={targetFrontend}
                  onChange={(e) => setTargetFrontend(e.target.value)}
                  className="bg-transparent text-indigo-200 font-medium focus:outline-none cursor-pointer text-xs max-w-[210px] truncate"
                >
                  {TARGET_FRONTEND_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.name} className="bg-[#141724] text-white">
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Target Backend Selector */}
              <div className="flex items-center gap-1.5 bg-emerald-950/30 border border-emerald-500/40 hover:border-emerald-500/70 rounded-md px-2.5 py-1 text-xs shadow-sm transition-colors ring-1 ring-emerald-500/20">
                <Cpu className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-emerald-300 text-[10px] uppercase font-mono tracking-wider font-bold whitespace-nowrap">
                  Backend:
                </span>
                <select
                  id="target-backend-select"
                  value={targetBackend}
                  onChange={(e) => setTargetBackend(e.target.value)}
                  className="bg-transparent text-emerald-200 font-semibold focus:outline-none cursor-pointer text-xs max-w-[220px] truncate"
                >
                  {TARGET_BACKEND_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.name} className="bg-[#141724] text-white">
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Target Architecture Specification & Multimodal Mockup Trigger Button */}
              <button
                id="toggle-target-spec-btn"
                onClick={() => setIsTargetSpecOpen(true)}
                title="Provide description and attach visual mockups for the targeted language so Gemini LLM understands more"
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-all cursor-pointer shrink-0 ${
                  previewDescription || referenceImage
                    ? "bg-gradient-to-r from-cyan-950/90 to-indigo-950/90 border-cyan-500/70 text-cyan-200 shadow-sm"
                    : "bg-[#141724] border-[#252B3E] hover:border-cyan-500/40 text-zinc-300 hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Target Spec & Visuals</span>
                {(previewDescription || referenceImage) ? (
                  <span className="flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[9px] font-mono">
                    <span>Active</span>
                    {referenceImage && <ImageIcon className="w-2.5 h-2.5" />}
                  </span>
                ) : (
                  <span className="text-[10px] text-zinc-400 font-normal hidden lg:inline">
                    (Prompt & Mockup)
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Right: Architecture Summary Badge */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-semibold border bg-[#141724] border-[#252B3E] text-zinc-300 shadow-sm">
              {sourceLang === "sql"
                ? "⚡ SQL Dialect Engine"
                : targetFrontend !== "None (CLI / Pure Console / Backend)" && targetBackend !== "None (Pure Client-Side / Static Web)"
                ? "⚡ Full-Stack 1:1 Architecture"
                : targetBackend !== "None (Pure Client-Side / Static Web)"
                ? "⚡ Backend Microservice"
                : "⚡ Client-Side Web"}
            </span>
          </div>
        </div>
      </div>

      {/* Real-Time Batched Conversion Progress Banner */}
      {batchProgress && (
        <BatchProgressBanner
          progress={batchProgress}
          onCancel={handleCancelBatchConversion}
        />
      )}

      {/* ========================================================================= */}
      {/* MAIN WORKSPACE: VS CODE-STYLE RESIZABLE SIDEBAR + DUAL EDITORS             */}
      {/* ========================================================================= */}
      <main className="flex-1 flex overflow-hidden relative" ref={workspaceContainerRef}>
        {/* VS Code Left Sidebar (Explorer: Files to include) */}
        {isProjectMode && sourceFiles.length > 0 && (
          <div
            style={{ width: sidebarCollapsed ? "48px" : `${sidebarWidth}px` }}
            className="h-full flex flex-row shrink-0 relative select-none bg-[#0D0F17]"
          >
            {sidebarCollapsed ? (
              <div className="w-12 bg-[#0A0C13] border-r border-[#1C202F] flex flex-col items-center py-3 gap-3">
                <button
                  id="expand-sidebar-rail-btn"
                  onClick={() => setSidebarCollapsed(false)}
                  title="Expand File Tree Explorer"
                  className="p-2 rounded text-zinc-400 hover:text-white hover:bg-[#1A1F30] cursor-pointer"
                >
                  <FolderTree className="w-5 h-5 text-cyan-400" />
                </button>
                <span className="text-[10px] font-mono text-zinc-500 [writing-mode:vertical-lr] rotate-180">
                  {sourceFiles.length} FILES
                </span>
              </div>
            ) : (
              <div className="flex-1 h-full overflow-hidden flex flex-col">
                <FileTree
                  className="w-full h-full border-r border-[#1C202F]"
                  files={sourceFiles}
                  selectedPath={selectedSourcePath}
                  onSelectFile={setSelectedSourcePath}
                  onUploadFolder={(loaded) => handleFilesLoaded(loaded, false)}
                  onAddFile={handleAddFile}
                  onDeleteFile={handleDeleteFile}
                  checkedFilePaths={checkedFilePaths}
                  onToggleNodeCheck={(node: TreeNode) => {
                    setCheckedFilePaths((prev) => toggleNodeCheck(node, prev));
                  }}
                  onToggleAllCheck={(includeAll: boolean) => {
                    if (includeAll) {
                      setCheckedFilePaths(new Set(sourceFiles.map((f) => f.path)));
                    } else {
                      setCheckedFilePaths(new Set());
                    }
                  }}
                  auditReport={liveAuditReport}
                  onOpenAuditModal={() => setShowAuditModal(true)}
                />
              </div>
            )}

            {/* Resizer Handle for Sidebar */}
            {!sidebarCollapsed && (
              <div
                onMouseDown={handleSidebarResizeStart}
                title="Drag to resize file tree"
                className="w-1 hover:w-1.5 cursor-col-resize bg-transparent hover:bg-cyan-500/50 absolute top-0 right-0 bottom-0 z-20 transition-all"
              />
            )}
          </div>
        )}

        {/* Main Dual Editor Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!isPanelMaximized && (
            isProjectMode && sourceFiles.length === 0 ? (
              <UploadZone onFilesLoaded={handleFilesLoaded} onSelectPreset={loadPreset} />
            ) : (
              <div className="flex-1 flex overflow-hidden relative">
                {/* Left Editor: Original Source */}
                <div
                  style={{ width: isProjectMode ? `${editorSplit}%` : "50%" }}
                  className="h-full flex flex-col overflow-hidden border-r border-[#1C202F] bg-[#0A0D14]"
                >
                  {/* File Header Bar */}
                  <div className="h-8 bg-[#0E1018] border-b border-[#1C202F] px-3 flex items-center justify-between text-xs text-zinc-400 shrink-0">
                    <div className="flex items-center gap-2 truncate">
                      <span className="text-[11px] font-mono text-cyan-400 truncate">
                        {isProjectMode ? selectedSourcePath || "No file selected" : `snippet.${sourceLang}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase text-zinc-500">
                        {sourceMonacoLang}
                      </span>
                      <button
                        onClick={() => {
                          if (activeSourceContent) {
                            navigator.clipboard.writeText(activeSourceContent);
                          }
                        }}
                        title="Copy Source Code"
                        className="p-1 hover:bg-[#1A1F30] rounded text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Monaco Source Editor */}
                  <div className="flex-1 relative">
                    <Editor
                      height="100%"
                      language={sourceMonacoLang}
                      theme="vs-dark"
                      value={activeSourceContent}
                      onChange={handleSourceCodeChange}
                      options={{
                        fontSize: 13,
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        tabSize: 2,
                        lineNumbers: "on",
                        glyphMargin: false,
                        folding: true,
                      }}
                    />
                  </div>
                </div>

                {/* Resizer Handle between Left and Right Editor */}
                <div
                  onMouseDown={handleEditorResizeStart}
                  title="Drag to resize source & output editors"
                  className="w-1 hover:w-1.5 cursor-col-resize bg-transparent hover:bg-cyan-500/50 relative z-20 transition-all shrink-0"
                />

                {/* Right Editor: Converted / Translated Output */}
                <div
                  style={{ width: isProjectMode ? `${100 - editorSplit}%` : "50%" }}
                  className="h-full flex flex-col overflow-hidden bg-[#0A0D14]"
                >
                  <OutputExplorer
                    files={translatedFiles}
                    selectedPath={selectedOutputPath}
                    onSelectFile={setSelectedOutputPath}
                    onCopyAll={handleCopyCode}
                    hasCopied={hasCopiedOutput}
                    showTreeSidebar={showOutputTree}
                    onToggleTreeSidebar={() => setShowOutputTree(!showOutputTree)}
                    isProjectMode={isProjectMode}
                    onDownloadZip={handleDownloadZip}
                    isConverting={isTranslating}
                  />

                  {translatedFiles.length === 0 ? (
                    /* Empty State Guide */
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400 bg-[#07090E]">
                      <div className="w-14 h-14 rounded-2xl bg-[#0F1320] border border-[#1E2538] flex items-center justify-center text-cyan-400 mb-4 shadow-lg">
                        <Sparkles className="w-7 h-7" />
                      </div>
                      <h3 className="text-base font-semibold text-white mb-2">
                        Ready for Code Transition
                      </h3>
                      <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed mb-6">
                        Confirm your Target Frameworks in the header above, then click{" "}
                        <span className="text-cyan-400 font-semibold">Transition & Run</span> to translate your project files and boot the live sandbox preview.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono">
                        <span className="px-2.5 py-1 rounded-md bg-[#10131E] border border-indigo-500/30 text-indigo-300">
                          Frontend: {targetFrontend}
                        </span>
                        <span className="text-zinc-600">•</span>
                        <span className="px-2.5 py-1 rounded-md bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-semibold shadow-sm">
                          Backend: {targetBackend}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex overflow-hidden">
                      {(isProjectMode || translatedFiles.length > 1) && showOutputTree && (
                        <OutputTreeSidebar
                          files={translatedFiles}
                          selectedPath={selectedOutputPath}
                          onSelectFile={setSelectedOutputPath}
                        />
                      )}

                      <div className="flex-1 relative">
                        <Editor
                          height="100%"
                          language={outputMonacoLang}
                          theme="vs-dark"
                          value={activeOutputContent}
                          options={{
                            readOnly: true,
                            fontSize: 13,
                            minimap: { enabled: false },
                            scrollBeyondLastLine: false,
                            automaticLayout: true,
                            tabSize: 2,
                            lineNumbers: "on",
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {/* Bottom Runtime Panel */}
          <TerminalPanel
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            terminalOutput={terminalOutput}
            onClearTerminal={() => setTerminalOutput("")}
            lastResponse={lastResponse}
            currentAttempt={currentAttempt}
            maxAttempts={maxAttempts}
            isPanelExpanded={isPanelMaximized}
            isPanelMinimized={isPanelMinimized}
            onToggleMinimize={() => {
              setIsPanelMinimized((prev) => !prev);
              if (!isPanelMinimized) setIsPanelMaximized(false);
            }}
            isPanelMaximized={isPanelMaximized}
            onToggleMaximize={() => {
              setIsPanelMaximized((prev) => !prev);
              if (!isPanelMaximized) setIsPanelMinimized(false);
            }}
            onToggleExpand={() => {
              if (isPanelMinimized) {
                setIsPanelMinimized(false);
              } else {
                setIsPanelMaximized((prev) => !prev);
              }
            }}
            onInspectAttemptCode={(code) => {
              if (translatedFiles.length > 0) {
                setTranslatedFiles([{ path: "repaired_attempt.ts", content: code }]);
                setSelectedOutputPath("repaired_attempt.ts");
              }
            }}
            previewUrl={previewUrl}
            previewHtml={previewHtml}
            startCmd={lastResponse?.start_cmd || ""}
            targetLang={targetLang}
            targetFrontend={targetFrontend}
            targetBackend={targetBackend}
            onRun={handleTranslateAndRun}
            isTranslating={isTranslating}
            pipelineError={pipelineError}
            onRetry={handleTranslateAndRun}
            translatedFiles={translatedFiles}
            sourceFiles={sourceFiles}
            mockSeedData={mockSeedData}
            previewMockApi={previewMockApi}
            previewKey={previewKey}
            viewportMode={viewportMode}
            onSetViewportMode={setViewportMode}
            onRefreshPreview={() => setPreviewKey((k) => k + 1)}
            backendHealth={backendHealth}
            isProjectMode={isProjectMode}
            translationHistory={translationHistory}
            onRestoreConfig={(cfg) => {
              if (cfg.sourceLang) setSourceLang(cfg.sourceLang);
              if (cfg.targetLang) setTargetLang(cfg.targetLang);
              if (cfg.targetFrontend) setTargetFrontend(cfg.targetFrontend);
              if (cfg.targetBackend) setTargetBackend(cfg.targetBackend);
            }}
          />
        </div>
      </main>

      {/* ========================================================================= */}
      {/* MODALS & DIALOGS                                                          */}
      {/* ========================================================================= */}
      <ScopeConfirmationModal
        isOpen={scopeModalOpen}
        classification={pendingClassification}
        auditReport={liveAuditReport}
        onOpenAuditModal={() => setShowAuditModal(true)}
        onConfirm={handleConfirmScope}
        onClose={() => setScopeModalOpen(false)}
      />

      {/* Folder Ingestion & Filter Audit Modal */}
      <FolderScanAuditModal
        isOpen={showAuditModal}
        onClose={() => setShowAuditModal(false)}
        report={liveAuditReport}
        fileCap={fileCap}
        onUpdateFileCap={handleUpdateFileCap}
        onToggleIncludePath={(path, include) => {
          setCheckedFilePaths((prev) => {
            const next = new Set(prev);
            if (include) next.add(path);
            else next.delete(path);
            return next;
          });
        }}
        onIncludeGroup={(paths) => {
          setCheckedFilePaths((prev) => {
            const next = new Set(prev);
            paths.forEach((p) => next.add(p));
            return next;
          });
        }}
        checkedPaths={checkedFilePaths}
      />

      {/* Batched Conversion & Final Combined ZIP Summary Modal */}
      <BatchConversionSummaryModal
        isOpen={showBatchSummaryModal}
        onClose={() => setShowBatchSummaryModal(false)}
        totalSourceFiles={batchResult?.totalSourceFiles || (isProjectMode ? sourceFiles.length : 1)}
        convertedFilesCount={batchResult?.convertedSourceFilesCount || translatedFiles.length}
        failedFiles={batchResult?.failedFiles || []}
        finalZipFiles={translatedFiles}
        targetLanguage={targetLang}
        targetFrontend={targetFrontend}
        targetBackend={targetBackend}
        duration={batchResult?.duration}
        batches={batchResult?.batches}
        onDownloadZip={() => {
          downloadCombinedProjectZip(translatedFiles, targetLang);
        }}
        onRetryFailedBatches={handleRetryFailedBatches}
        isRetrying={isRetryingFailedBatches}
      />

      {/* OAuth 2.0 Management & Authentication Modal */}
      <OAuthModal
        isOpen={showOAuthModal}
        onClose={() => setShowOAuthModal(false)}
        currentUser={currentUser}
        oauthConfig={oauthConfig}
        onLogin={handleInitiateOAuth}
        onLogout={handleLogout}
        isAuthenticating={isOAuthAuthenticating}
      />

      {/* Floating OAuth Toast */}
      {oauthToast && (
        <div className="fixed bottom-20 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#141A2D] border border-cyan-500/50 shadow-2xl text-xs text-white animate-fadeIn font-medium">
          <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>{oauthToast}</span>
        </div>
      )}

      {/* Target Language Specification & Multimodal Mockup Modal Drawer */}
      <TargetLanguageSpecDrawer
        isOpen={isTargetSpecOpen}
        onClose={() => setIsTargetSpecOpen(false)}
        targetLang={targetLang}
        targetFrontend={targetFrontend}
        targetBackend={targetBackend}
        targetDescription={previewDescription}
        onSetTargetDescription={setPreviewDescription}
        targetImage={referenceImage}
        onSetTargetImage={setReferenceImage}
        onOpenChatBot={() => setIsChatBotOpen(true)}
      />

      {/* Gemini AI Polyglot Architecture & Code Transition Chat Bot */}
      <GeminiChatBot
        isOpen={isChatBotOpen}
        onClose={() => setIsChatBotOpen(false)}
        sourceLang={sourceLang}
        targetLang={targetLang}
        targetFrontend={targetFrontend}
        targetBackend={targetBackend}
        targetDescription={previewDescription}
        onSetTargetDescription={setPreviewDescription}
        targetImage={referenceImage}
        onSetTargetImage={setReferenceImage}
        sourceFiles={sourceFiles}
        currentCode={isProjectMode ? (sourceFiles.find((f) => f.path === selectedSourcePath)?.content || "") : snippetCode}
        onOpenTargetSpecModal={() => setIsTargetSpecOpen(true)}
      />

      {/* Floating Gemini AI Chat Bot Summon Button */}
      {!isChatBotOpen && (
        <button
          id="floating-gemini-chat-btn"
          onClick={() => setIsChatBotOpen(true)}
          title="Open Gemini AI Architecture & Code Assistant"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-cyan-600 via-indigo-600 to-teal-500 hover:from-cyan-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-2xl shadow-cyan-500/30 border border-cyan-300/40 transition-all hover:scale-105 active:scale-95 cursor-pointer animate-in fade-in"
        >
          <div className="relative">
            <Bot className="w-4 h-4 text-white" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </div>
          <span className="tracking-wide">Gemini AI Bot</span>
          {(previewDescription || referenceImage) && (
            <span className="px-1.5 py-0.2 rounded-full bg-cyan-950/80 border border-cyan-400/50 text-[10px] font-mono text-cyan-200">
              Context Active
            </span>
          )}
        </button>
      )}
    </div>
  );
}
