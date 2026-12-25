import React, { useState, useEffect, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  Code2,
  Sparkles,
  FolderTree,
  FileCode2,
  ArrowRight,
  Cpu,
  Boxes,
  Terminal,
  Layers,
  ArrowUpRight,
  Zap,
  MonitorPlay,
  Activity,
  CheckCircle2,
  Settings2,
  Workflow,
  Radio,
  FileText,
  Braces,
  ChevronRight,
  Globe,
} from "lucide-react";
import { CodeConverterLogo } from "./CodeConverterLogo";
import {
  TARGET_FRONTEND_OPTIONS,
  TARGET_BACKEND_OPTIONS,
  SUPPORTED_LANGUAGES,
  PRESET_PROJECTS,
} from "../data/presets";

interface InteractiveLandingPageProps {
  onEnterWorkspace: (userEmail?: string, userProfile?: any) => void;
  onLoadPreset?: (index: number) => void;
  onSelectMode?: (isProject: boolean) => void;
  onConfigureTransition?: (config: {
    sourceLang: string;
    targetLang: string;
    targetFrontend: string;
    targetBackend: string;
  }) => void;
  currentConfig?: {
    sourceLang: string;
    targetLang: string;
    targetFrontend: string;
    targetBackend: string;
    filesCount: number;
    isProjectMode: boolean;
  };
}

export function InteractiveLandingPage({
  onEnterWorkspace,
  onLoadPreset,
  onSelectMode,
  onConfigureTransition,
  currentConfig,
}: InteractiveLandingPageProps) {
  // Config state for the interactive configurator widget
  const [selectedSourceLang, setSelectedSourceLang] = useState<string>(
    currentConfig?.sourceLang || "python"
  );
  const [selectedTargetLang, setSelectedTargetLang] = useState<string>(
    currentConfig?.targetLang || "typescript"
  );
  const [selectedFrontend, setSelectedFrontend] = useState<string>(
    currentConfig?.targetFrontend || "React 18 + Tailwind CSS (Vite)"
  );
  const [selectedBackend, setSelectedBackend] = useState<string>(
    currentConfig?.targetBackend || "None (Pure Client-Side / Static Web)"
  );

  const [activeTab, setActiveTab] = useState<"overview" | "matrix" | "pipeline" | "quickstart">("overview");

  // Tilt animation capability
  const [canTilt, setCanTilt] = useState(false);
  useEffect(() => {
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCanTilt(isFinePointer && !prefersReducedMotion);
  }, []);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { damping: 25, stiffness: 150 };
  const smoothMouseX = useSpring(mouseX, springConfig);
  const smoothMouseY = useSpring(mouseY, springConfig);

  const blob1X = useTransform(smoothMouseX, [-500, 500], [-35, 35]);
  const blob1Y = useTransform(smoothMouseY, [-500, 500], [-35, 35]);
  const blob2X = useTransform(smoothMouseX, [-500, 500], [40, -40]);
  const blob2Y = useTransform(smoothMouseY, [-500, 500], [40, -40]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!canTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    mouseX.set(e.clientX - centerX);
    mouseY.set(e.clientY - centerY);
  };

  const handleLaunchWithConfig = () => {
    if (onConfigureTransition) {
      onConfigureTransition({
        sourceLang: selectedSourceLang,
        targetLang: selectedTargetLang,
        targetFrontend: selectedFrontend,
        targetBackend: selectedBackend,
      });
    }
    onEnterWorkspace("developer@codetransition.ide", {
      name: "Developer",
      email: "developer@codetransition.ide",
      provider: "session",
    });
  };

  const handleLaunchPreset = (idx: number) => {
    if (onLoadPreset) {
      onLoadPreset(idx);
    }
    onEnterWorkspace("developer@codetransition.ide", {
      name: "Developer",
      email: "developer@codetransition.ide",
      provider: "session",
    });
  };

  const handleLaunchSnippetMode = () => {
    if (onSelectMode) {
      onSelectMode(false);
    }
    onEnterWorkspace("developer@codetransition.ide", {
      name: "Developer",
      email: "developer@codetransition.ide",
      provider: "session",
    });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative min-h-screen w-full bg-[#05070C] text-zinc-100 flex flex-col font-sans select-none overflow-x-hidden"
    >
      {/* Dynamic Ambient Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <motion.div
          style={{ x: canTilt ? blob1X : 0, y: canTilt ? blob1Y : 0 }}
          className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-cyan-600/12 blur-[150px]"
        />
        <motion.div
          style={{ x: canTilt ? blob2X : 0, y: canTilt ? blob2Y : 0 }}
          className="absolute top-1/3 -right-40 w-[550px] h-[550px] rounded-full bg-blue-600/10 blur-[160px]"
        />
        <div className="absolute -bottom-40 left-1/3 w-[600px] h-[600px] rounded-full bg-indigo-600/10 blur-[150px]" />
        {/* Tech Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#111522_1px,transparent_1px),linear-gradient(to_bottom,#111522_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_45%,#000_70%,transparent_100%)] opacity-40" />
      </div>

      {/* ========================================================================= */}
      {/* 1. TOP DASHBOARD NAVIGATION BAR                                            */}
      {/* ========================================================================= */}
      <header className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between border-b border-[#1A2238]/60">
        <div className="flex items-center gap-3">
          <CodeConverterLogo size={36} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold tracking-tight text-white font-mono">
                Code Transition
              </span>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-md bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-semibold tracking-wider">
                V4.0 PRO
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 hidden sm:block">
              Intelligent Multi-File Code Transition & Architecture Migration Dashboard
            </p>
          </div>
        </div>

        {/* Right Navigation & Instant Access */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0F1424] border border-[#1E2742] text-xs font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-300 font-medium">Session Active</span>
            <span className="text-zinc-500">•</span>
            <span className="text-zinc-400">No Login Required</span>
          </div>

          <button
            id="launch-studio-nav-btn"
            onClick={() => onEnterWorkspace()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-blue-400 hover:from-cyan-300 hover:to-blue-300 transition-all cursor-pointer shadow-[0_0_20px_rgba(6,182,212,0.35)] active:scale-95"
          >
            <span>Open Transition Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. DASHBOARD MAIN CONTENT                                                 */}
      {/* ========================================================================= */}
      <main className="relative z-10 flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full flex flex-col gap-8">
        {/* Hero Section */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-[#0F1426]/90 to-[#0A0D1A]/90 border border-[#1D253F] shadow-2xl backdrop-blur-md">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-800/60 text-xs text-cyan-300 font-mono">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Full-Stack Codebase Transformation & Sandboxed Execution</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Code Transition V4.0
            </h1>

            <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed">
              Transition codebases between programming languages and frameworks with complete multi-file AST
              analysis, automated build scaffolding (<code className="text-cyan-300">package.json</code>,{" "}
              <code className="text-cyan-300">tsconfig</code>, <code className="text-cyan-300">vite.config</code>),
              multimodal visual styling, and instant in-browser sandboxed execution.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-[11px] font-mono text-zinc-400">Zero Authentication:</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#141A2E] text-emerald-300 border border-emerald-900/60">
                Direct Workspace Access
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#141A2E] text-cyan-300 border border-cyan-900/60">
                Multi-File Upload Ready
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#141A2E] text-indigo-300 border border-indigo-900/60">
                Instant Execution Sandbox
              </span>
            </div>
          </div>

          {/* Quick Action Box */}
          <div className="w-full lg:w-auto shrink-0 flex flex-col sm:flex-row lg:flex-col gap-2.5">
            <button
              id="hero-launch-ide-btn"
              onClick={() => onEnterWorkspace()}
              className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all cursor-pointer shadow-[0_0_24px_rgba(6,182,212,0.4)] active:scale-98"
            >
              <Zap className="w-4 h-4 text-slate-950 fill-slate-950" />
              <span>Enter Transition Studio</span>
              <ArrowRight className="w-4 h-4 text-slate-950" />
            </button>

            <button
              id="hero-load-demo-btn"
              onClick={() => handleLaunchPreset(0)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-zinc-200 bg-[#141829] hover:bg-[#1C223A] border border-[#263150] hover:border-cyan-500/50 transition-all cursor-pointer shadow-sm active:scale-98"
            >
              <Boxes className="w-3.5 h-3.5 text-amber-400" />
              <span>Load Full-Stack Demo Project</span>
            </button>

            <button
              id="hero-snippet-mode-btn"
              onClick={handleLaunchSnippetMode}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-white bg-[#0F1322] hover:bg-[#161C30] border border-[#1E263E] transition-all cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Quick Snippet Mode</span>
            </button>
          </div>
        </div>

        {/* Dashboard Navigation Tabs */}
        <div className="flex border-b border-[#1A2238] gap-4 text-xs font-mono overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab("overview")}
            className={`pb-2.5 px-2 border-b-2 font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "overview"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>SYSTEM DASHBOARD</span>
          </button>
          <button
            onClick={() => setActiveTab("matrix")}
            className={`pb-2.5 px-2 border-b-2 font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "matrix"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>TRANSITION STARTERS</span>
          </button>
          <button
            onClick={() => setActiveTab("pipeline")}
            className={`pb-2.5 px-2 border-b-2 font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "pipeline"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>ARCHITECTURE PIPELINE</span>
          </button>
          <button
            onClick={() => setActiveTab("quickstart")}
            className={`pb-2.5 px-2 border-b-2 font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "quickstart"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>STACK CONFIGURATOR</span>
          </button>
        </div>

        {/* Tab 1: System Dashboard Overview HUD */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* 4 Core Metrics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#0D111E]/90 border border-[#1D253D] flex flex-col justify-between hover:border-cyan-500/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-cyan-950/60 border border-cyan-800/40 text-cyan-400">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/50">
                    ACTIVE
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-white mb-0.5">Multi-File AST Parser</div>
                  <div className="text-[11px] text-zinc-400 leading-relaxed">
                    Recursive dependency tree analysis, language detection & interface resolution.
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#171D30] text-[10px] font-mono text-cyan-300/80">
                  Gemini 2.5 Flash Engine
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0D111E]/90 border border-[#1D253D] flex flex-col justify-between hover:border-cyan-500/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-800/40 text-emerald-400">
                    <Boxes className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/50">
                    READY
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-white mb-0.5">Scaffold Reconciler</div>
                  <div className="text-[11px] text-zinc-400 leading-relaxed">
                    Automatic generation of build configs, manifest packages, and bundler entry points.
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#171D30] text-[10px] font-mono text-emerald-300/80">
                  Vite + TS + Cargo Scaffolds
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0D111E]/90 border border-[#1D253D] flex flex-col justify-between hover:border-cyan-500/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-indigo-950/60 border border-indigo-800/40 text-indigo-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/50">
                    MULTIMODAL
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-white mb-0.5">UI & Styling Styler</div>
                  <div className="text-[11px] text-zinc-400 leading-relaxed">
                    Transforms legacy desktop/web UIs into modern Tailwind responsive components with image vision.
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#171D30] text-[10px] font-mono text-indigo-300/80">
                  Tailwind CSS + React 18
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0D111E]/90 border border-[#1D253D] flex flex-col justify-between hover:border-cyan-500/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-800/40 text-amber-400">
                    <Terminal className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/50">
                    ZERO AUTH
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-white mb-0.5">Sandboxed Runner</div>
                  <div className="text-[11px] text-zinc-400 leading-relaxed">
                    Isolated in-browser execution with multi-attempt automatic build error healing.
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#171D30] text-[10px] font-mono text-amber-300/80">
                  Live Iframe + Log Interceptor
                </div>
              </div>
            </div>

            {/* Quick Transition Matrix Spotlight */}
            <div className="p-6 rounded-2xl bg-[#0B0E1A] border border-[#1A2238] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    Featured Architecture Transitions
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Select a ready-to-transition codebase to test the engine immediately
                  </p>
                </div>
                <button
                  onClick={() => onEnterWorkspace()}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>Go to Studio</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                <div
                  onClick={() => handleLaunchPreset(0)}
                  className="p-4 rounded-xl bg-[#101424] hover:bg-[#151C33] border border-[#1E2744] hover:border-cyan-500/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-950/70 text-amber-300 border border-amber-800/50">
                        Python 3.11
                      </span>
                      <ArrowRight className="w-3 h-3 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-950/70 text-cyan-300 border border-cyan-800/50">
                        React 18 + Tailwind
                      </span>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <h4 className="font-semibold text-xs text-white group-hover:text-cyan-300 transition-colors">
                    Task Management System (Full-Stack Multi-File)
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Migrates 4 files: models, repository, business services, and console CLI into an interactive React
                    app with status filtering and stats dashboard.
                  </p>
                </div>

                <div
                  onClick={() => handleLaunchPreset(1)}
                  className="p-4 rounded-xl bg-[#101424] hover:bg-[#151C33] border border-[#1E2744] hover:border-cyan-500/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-orange-950/70 text-orange-300 border border-orange-800/50">
                        Rust
                      </span>
                      <ArrowRight className="w-3 h-3 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-blue-950/70 text-blue-300 border border-blue-800/50">
                        TypeScript ESM
                      </span>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <h4 className="font-semibold text-xs text-white group-hover:text-cyan-300 transition-colors">
                    High-Performance Algorithmic Core
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Converts Rust memory-safe structures and algorithmic Fibonacci iterations into strict, zero-dependency
                    TypeScript ES modules with BigInt precision.
                  </p>
                </div>

                <div
                  onClick={() => handleLaunchPreset(2)}
                  className="p-4 rounded-xl bg-[#101424] hover:bg-[#151C33] border border-[#1E2744] hover:border-cyan-500/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-950/70 text-cyan-300 border border-cyan-800/50">
                        Go (Golang)
                      </span>
                      <ArrowRight className="w-3 h-3 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-800/50">
                        Node.js / Express
                      </span>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <h4 className="font-semibold text-xs text-white group-hover:text-cyan-300 transition-colors">
                    Concurrent Microservice Router & Handlers
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Transforms Go HTTP server, channels, and JSON endpoints into an Express TypeScript backend with async
                    middleware and typed handlers.
                  </p>
                </div>

                <div
                  onClick={() => handleLaunchPreset(3)}
                  className="p-4 rounded-xl bg-[#101424] hover:bg-[#151C33] border border-[#1E2744] hover:border-cyan-500/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-yellow-950/70 text-yellow-300 border border-yellow-800/50">
                        Vanilla JavaScript
                      </span>
                      <ArrowRight className="w-3 h-3 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-950/70 text-cyan-300 border border-cyan-800/50">
                        TypeScript + React
                      </span>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <h4 className="font-semibold text-xs text-white group-hover:text-cyan-300 transition-colors">
                    Legacy DOM Script ➔ Modern Component
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Refactors unstructured jQuery / imperative DOM mutations into reactive React state with strict
                    TypeScript interfaces and Tailwind CSS styling.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Transition Starters Matrix */}
        {activeTab === "matrix" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0F1424] border border-[#1E2742] text-xs text-zinc-300">
              <span className="font-semibold text-white">Full-Stack Transition Starters:</span> Click any starter below
              to load its complete multi-file architecture directly into the Transition Studio. No credentials or login
              required.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  id: 0,
                  name: "Python Task Hub ➔ React 18 + Tailwind",
                  desc: "Multi-file Python backend and repository pattern migrated to a responsive client with interactive UI components.",
                  source: "Python",
                  target: "TypeScript / React",
                  tag: "Fullstack",
                },
                {
                  id: 1,
                  name: "Rust Memory Core ➔ TypeScript ES Modules",
                  desc: "Converts Rust memory-safe algorithms and structs to strictly typed modern TypeScript ESM.",
                  source: "Rust",
                  target: "TypeScript",
                  tag: "Algorithms",
                },
                {
                  id: 2,
                  name: "Go Microservice ➔ Node.js Express API",
                  desc: "Migrates Go HTTP handlers, JSON models, and concurrent structures into Express TypeScript middleware.",
                  source: "Go",
                  target: "Node.js / Express",
                  tag: "Microservices",
                },
                {
                  id: 3,
                  name: "Legacy JS ➔ React 18 Component",
                  desc: "Modernizes imperative DOM manipulation scripts into declarative React state hooks with Tailwind styling.",
                  source: "JavaScript",
                  target: "React + Tailwind",
                  tag: "Frontend",
                },
              ].map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleLaunchPreset(item.id)}
                  className="p-5 rounded-2xl bg-[#0C101C] hover:bg-[#121729] border border-[#1D253D] hover:border-cyan-500/50 transition-all cursor-pointer group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950/80 text-cyan-300 border border-cyan-800/40">
                        {item.tag}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
                        <span>{item.source}</span>
                        <span>➔</span>
                        <span className="text-cyan-300 font-semibold">{item.target}</span>
                      </div>
                    </div>
                    <h3 className="font-bold text-sm text-white group-hover:text-cyan-300 transition-colors">
                      {item.name}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#182035] flex items-center justify-between">
                    <span className="text-[11px] text-zinc-500 font-mono">Instant Sandbox Launch</span>
                    <button className="text-xs font-semibold text-cyan-400 group-hover:text-cyan-300 flex items-center gap-1">
                      <span>Launch In IDE</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Architecture Pipeline Flowchart */}
        {activeTab === "pipeline" && (
          <div className="space-y-6 p-6 rounded-2xl bg-[#0B0E1A] border border-[#1A2238]">
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Workflow className="w-4 h-4 text-cyan-400" />
                Autonomous Code Transition Pipeline
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                How Code Transition V4.0 converts and verifies multi-file codebases
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 relative">
              <div className="p-4 rounded-xl bg-[#101424] border border-[#1F2742] space-y-2">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs font-bold">
                  <span className="w-5 h-5 rounded-full bg-cyan-950 flex items-center justify-center border border-cyan-800">
                    1
                  </span>
                  <span>Ingestion</span>
                </div>
                <h4 className="text-xs font-semibold text-white">Signal Detection</h4>
                <p className="text-[11px] text-zinc-400">
                  Scans directories for configuration manifests (<code className="text-cyan-300">tsconfig</code>,{" "}
                  <code className="text-cyan-300">package.json</code>, <code className="text-cyan-300">go.mod</code>)
                  to pinpoint project boundaries.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#101424] border border-[#1F2742] space-y-2">
                <div className="flex items-center gap-2 text-blue-400 font-mono text-xs font-bold">
                  <span className="w-5 h-5 rounded-full bg-blue-950 flex items-center justify-center border border-blue-800">
                    2
                  </span>
                  <span>Analysis</span>
                </div>
                <h4 className="text-xs font-semibold text-white">Dependency Graph</h4>
                <p className="text-[11px] text-zinc-400">
                  Constructs topological file order, cross-file imports, and interface definitions to prevent missing
                  symbols.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#101424] border border-[#1F2742] space-y-2">
                <div className="flex items-center gap-2 text-indigo-400 font-mono text-xs font-bold">
                  <span className="w-5 h-5 rounded-full bg-indigo-950 flex items-center justify-center border border-indigo-800">
                    3
                  </span>
                  <span>Synthesis</span>
                </div>
                <h4 className="text-xs font-semibold text-white">Architecture Rewrite</h4>
                <p className="text-[11px] text-zinc-400">
                  Re-platforms code logic into target language idioms, typing models, and framework best practices.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#101424] border border-[#1F2742] space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold">
                  <span className="w-5 h-5 rounded-full bg-emerald-950 flex items-center justify-center border border-emerald-800">
                    4
                  </span>
                  <span>Scaffolding</span>
                </div>
                <h4 className="text-xs font-semibold text-white">Build Manifests</h4>
                <p className="text-[11px] text-zinc-400">
                  Generates bundler setup (<code className="text-cyan-300">vite.config.ts</code>,{" "}
                  <code className="text-cyan-300">index.html</code>) and package dependencies automatically.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#101424] border border-[#1F2742] space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-mono text-xs font-bold">
                  <span className="w-5 h-5 rounded-full bg-amber-950 flex items-center justify-center border border-amber-800">
                    5
                  </span>
                  <span>Execution</span>
                </div>
                <h4 className="text-xs font-semibold text-white">Self-Repair Sandbox</h4>
                <p className="text-[11px] text-zinc-400">
                  Executes in an isolated runner with log streaming; feeds syntax/runtime errors back to AI for auto-repair.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => onEnterWorkspace()}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <span>Launch Pipeline in Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Stack Configurator */}
        {activeTab === "quickstart" && (
          <div className="p-6 rounded-2xl bg-[#0B0E1A] border border-[#1A2238] space-y-5">
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-cyan-400" />
                Quick Stack Transition Configurator
              </h3>
              <p className="text-xs text-zinc-400">
                Choose your source and target frameworks below to launch Code Transition V4.0 pre-configured
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-[11px] font-mono text-zinc-400 uppercase font-semibold block mb-1.5">
                  Source Language
                </label>
                <select
                  value={selectedSourceLang}
                  onChange={(e) => setSelectedSourceLang(e.target.value)}
                  className="w-full bg-[#121627] border border-[#222B44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id} className="bg-[#121627] text-white">
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 uppercase font-semibold block mb-1.5">
                  Target Language
                </label>
                <select
                  value={selectedTargetLang}
                  onChange={(e) => setSelectedTargetLang(e.target.value)}
                  className="w-full bg-[#121627] border border-[#222B44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.filter((l) => l.id !== "jsp").map((l) => (
                    <option key={l.id} value={l.id} className="bg-[#121627] text-white">
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 uppercase font-semibold block mb-1.5">
                  Target Frontend
                </label>
                <select
                  value={selectedFrontend}
                  onChange={(e) => setSelectedFrontend(e.target.value)}
                  className="w-full bg-[#121627] border border-[#222B44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {TARGET_FRONTEND_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.name} className="bg-[#121627] text-white">
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 uppercase font-semibold block mb-1.5">
                  Target Backend
                </label>
                <select
                  value={selectedBackend}
                  onChange={(e) => setSelectedBackend(e.target.value)}
                  className="w-full bg-[#121627] border border-[#222B44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {TARGET_BACKEND_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.name} className="bg-[#121627] text-white">
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                id="launch-configured-ide-btn"
                onClick={handleLaunchWithConfig}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-blue-400 hover:from-cyan-300 hover:to-blue-300 flex items-center gap-2 cursor-pointer shadow-[0_0_16px_rgba(6,182,212,0.3)]"
              >
                <span>Launch Code Transition V4.0 with this Configuration</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full border-t border-[#151C30] py-4 text-center text-xs text-zinc-400 font-mono">
        Code Transition V4.0 • Next-Generation Polyglot Migration Engine • Instant Public Developer Session • No Login Credentials Needed
      </footer>
    </div>
  );
}
