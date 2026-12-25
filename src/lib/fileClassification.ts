/**
 * File Classification Engine
 *
 * Classifies project files into clear functional categories:
 * - "sourcemap": Auto-generated source map files (*.map)
 * - "ide-metadata": IDE and build tool project files (.settings/*, org.eclipse.*, .jsdtscope, etc.)
 * - "config": Dotfiles and project configuration (.csslintrc, .csscomb.json, pom.xml, etc.)
 * - "frontend": Frontend presentation templates and styling (JSP, HTML, CSS, React, etc.)
 * - "backend": Backend server logic, services, and queries (Java, Python, Go, SQL, etc.)
 * - "unrecognized": True fallback only for files matching no known pattern
 */

export type FileCategory =
  | "ide-metadata"
  | "sourcemap"
  | "config"
  | "frontend"
  | "backend"
  | "unrecognized";

export interface FileClassificationResult {
  category: FileCategory;
  label: string;
  badgeText: string;
  badgeClass: string;
  badgeTitle: string;
  shouldConvert: boolean;
  reason: string;
}

/**
 * Recognized frontend file extensions.
 */
const FRONTEND_EXTENSIONS = new Set([
  ".html",
  ".htm",
  ".xhtml",
  ".jsx",
  ".tsx",
  ".vue",
  ".svelte",
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".svg",
  ".jsp",
  ".jspx",
  ".jspf",
  ".tag",
]);

/**
 * Recognized backend file extensions.
 */
const BACKEND_EXTENSIONS = new Set([
  ".py",
  ".pyw",
  ".ipynb",
  ".java",
  ".go",
  ".rs",
  ".cpp",
  ".c",
  ".cc",
  ".cxx",
  ".h",
  ".hpp",
  ".hxx",
  ".cs",
  ".csx",
  ".rb",
  ".erb",
  ".rake",
  ".php",
  ".phtml",
  ".php5",
  ".php7",
  ".php8",
  ".kt",
  ".kts",
  ".swift",
  ".sh",
  ".bash",
  ".zsh",
  ".sql",
]);

/**
 * Recognized project configuration file extensions.
 */
const CONFIG_EXTENSIONS = new Set([
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".xml",
  ".properties",
  ".ini",
  ".conf",
  ".cfg",
  ".gradle",
  ".mod",
  ".sum",
  ".lock",
  ".env",
]);

/**
 * Standard known configuration and build filenames (case-insensitive).
 */
const KNOWN_CONFIG_FILENAMES = new Set([
  "dockerfile",
  "containerfile",
  "makefile",
  "procfile",
  "gemfile",
  "gemfile.lock",
  "pipfile",
  "pipfile.lock",
  "license",
  "licence",
  "readme",
  "readme.md",
  "readme.txt",
  "changelog",
  "changelog.md",
  "contributing",
  "contributing.md",
  ".gitignore",
  ".gitattributes",
  ".gitmodules",
  ".gitkeep",
  ".editorconfig",
  ".npmrc",
  ".nvmrc",
  ".node-version",
  ".ruby-version",
  ".python-version",
  ".bowerrc",
  ".yarnrc",
  ".yarnrc.yml",
  ".dockerignore",
  ".npmignore",
  ".eslintignore",
  ".prettierignore",
  ".stylelintignore",
  "web.xml",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "settings.gradle",
  "settings.gradle.kts",
  "go.mod",
  "go.sum",
  "cargo.toml",
  "cargo.lock",
  "package.json",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "tsconfig.json",
  "jsconfig.json",
  "requirements.txt",
  "vite.config.js",
  "vite.config.ts",
  "vite.config.mjs",
  "vite.config.cjs",
  "webpack.config.js",
  "webpack.config.ts",
  "rollup.config.js",
  "next.config.js",
  "next.config.mjs",
  "tailwind.config.js",
  "tailwind.config.ts",
  "postcss.config.js",
]);

/**
 * Exact filenames known to be IDE and project metadata.
 */
const KNOWN_IDE_METADATA_FILENAMES = new Set([
  ".jsdtscope",
  ".classpath",
  ".project",
  ".factorypath",
  ".buildpath",
  ".springBeans",
]);

const FRONTEND_DIR_KEYWORDS = [
  "frontend",
  "client",
  "web",
  "ui",
  "public",
  "components",
  "views",
  "pages",
  "styles",
  "static",
  "webapp",
];

const BACKEND_DIR_KEYWORDS = [
  "backend",
  "server",
  "api",
  "services",
  "controllers",
  "models",
  "routes",
  "db",
  "database",
  "repositories",
  "middleware",
];

/**
 * Check if path or filename belongs to IDE metadata (Eclipse, IntelliJ, VS Code, etc.).
 */
export function isIdeMetadata(normalizedPath: string, filename: string): boolean {
  // 1. Files located inside .settings/ directory anywhere in the path
  const segments = normalizedPath.split("/");
  if (segments.some((seg) => seg === ".settings")) {
    return true;
  }

  // 2. Exact match on known IDE metadata filenames (.jsdtscope, .classpath, .project, etc.)
  if (KNOWN_IDE_METADATA_FILENAMES.has(filename)) {
    return true;
  }

  // 3. Eclipse metadata naming patterns (org.eclipse.*, org.maven.ide.*, etc.)
  if (
    filename.startsWith("org.eclipse.") ||
    filename.startsWith("org.maven.ide.") ||
    filename.startsWith("org.springframework.ide.")
  ) {
    return true;
  }

  // 4. Eclipse specific dotted metadata suffixes
  if (
    filename.endsWith(".prefs") ||
    filename.endsWith(".component") ||
    filename.endsWith(".supertype.container") ||
    filename.endsWith(".supertype.name") ||
    filename.includes(".supertype.")
  ) {
    return true;
  }

  // 5. IntelliJ IDEA metadata
  if (
    segments.some((seg) => seg === ".idea") ||
    filename.endsWith(".iml") ||
    filename.endsWith(".ipr") ||
    filename.endsWith(".iws")
  ) {
    return true;
  }

  // 6. VS Code internal metadata folder
  if (segments.some((seg) => seg === ".vscode")) {
    return true;
  }

  // 7. NetBeans & Sublime metadata
  if (
    segments.some((seg) => seg === ".nb-gradle" || seg === ".nbproject") ||
    filename.endsWith(".sublime-project") ||
    filename.endsWith(".sublime-workspace") ||
    filename.endsWith(".userprefs") ||
    filename.endsWith(".suo")
  ) {
    return true;
  }

  return false;
}

/**
 * Check if filename or dotfile is a configuration file.
 */
export function isConfigFile(normalizedPath: string, filename: string): boolean {
  // Exact known configuration filenames
  if (KNOWN_CONFIG_FILENAMES.has(filename)) {
    return true;
  }

  // Dotfiles with config/lint/tool patterns (e.g. .csslintrc, .eslintrc, .prettierrc, .env.local)
  if (filename.startsWith(".")) {
    // Dotfiles ending in rc or with sub-extensions (e.g. .csslintrc, .eslintrc.json, .babelrc)
    if (/^\.[a-z0-9_-]+rc(\.[a-z0-9]+)?$/i.test(filename)) {
      return true;
    }
    // Environment files (.env, .env.local, .env.production, etc.)
    if (/^\.env(\.[a-z0-9_-]+)?$/i.test(filename)) {
      return true;
    }
    // General dotfiles with recognized config extensions (e.g. .csscomb.json, .swcrc)
    const dotIdx = filename.lastIndexOf(".");
    if (dotIdx > 0) {
      const ext = filename.slice(dotIdx);
      if (CONFIG_EXTENSIONS.has(ext)) {
        return true;
      }
    }
  }

  // Standard files with configuration extensions (.json, .yaml, .yml, .toml, .xml, .properties, .ini, .conf, .cfg)
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx !== -1) {
    const ext = filename.slice(dotIdx);
    if (CONFIG_EXTENSIONS.has(ext)) {
      return true;
    }
  }

  return false;
}

/**
 * Master classification function.
 * Evaluates in strict priority:
 * 1. Source map files (*.map) -> "sourcemap"
 * 2. IDE / project metadata -> "ide-metadata"
 * 3. Configuration & dotfiles -> "config"
 * 4. Frontend presentation -> "frontend"
 * 5. Backend logic -> "backend"
 * 6. Fallback -> "unrecognized"
 */
export function classifyFile(
  filePath: string,
  content?: string
): FileClassificationResult {
  if (!filePath) {
    return {
      category: "unrecognized",
      label: "unrecognized type",
      badgeText: "unrecognized type",
      badgeClass:
        "bg-zinc-800/80 text-zinc-400 border border-zinc-700/60",
      badgeTitle: "Unrecognized file type — unchecked by default",
      shouldConvert: false,
      reason: "Empty file path",
    };
  }

  const normalized = filePath.toLowerCase().replace(/\\/g, "/");
  const filename = normalized.split("/").pop() || "";

  // 1. Source Map Check: any file ending in .map is ALWAYS a sourcemap
  if (filename.endsWith(".map")) {
    return {
      category: "sourcemap",
      label: "sourcemap",
      badgeText: "sourcemap",
      badgeClass:
        "bg-amber-950/70 text-amber-400 border border-amber-800/60",
      badgeTitle: "Auto-generated source map file — excluded from conversion",
      shouldConvert: false,
      reason: "Source map file (*.map)",
    };
  }

  // 2. IDE / Project Metadata Check: .settings/, org.eclipse.*, .jsdtscope, etc.
  if (isIdeMetadata(normalized, filename)) {
    return {
      category: "ide-metadata",
      label: "ide-metadata",
      badgeText: "ide-metadata",
      badgeClass:
        "bg-slate-900/80 text-slate-400 border border-slate-700/60",
      badgeTitle: "IDE / project metadata file — excluded from conversion",
      shouldConvert: false,
      reason: "IDE / build tool project metadata",
    };
  }

  // 3. Dotfiles & Configuration Check: .csslintrc, .csscomb.json, pom.xml, etc.
  if (isConfigFile(normalized, filename)) {
    return {
      category: "config",
      label: "config",
      badgeText: "config",
      badgeClass:
        "bg-teal-950/70 text-teal-400 border border-teal-800/60",
      badgeTitle: "Project configuration file",
      shouldConvert: true,
      reason: "Project configuration / dotfile",
    };
  }

  // 4. Primary Code Extension Inspection
  const dotIdx = filename.lastIndexOf(".");
  const ext = dotIdx !== -1 ? filename.slice(dotIdx) : "";

  if (FRONTEND_EXTENSIONS.has(ext)) {
    return {
      category: "frontend",
      label: "frontend",
      badgeText: "frontend",
      badgeClass:
        "bg-indigo-950/70 text-indigo-400 border border-indigo-800/60",
      badgeTitle: "Frontend presentation file",
      shouldConvert: true,
      reason: `Frontend extension ${ext}`,
    };
  }

  if (BACKEND_EXTENSIONS.has(ext)) {
    return {
      category: "backend",
      label: "backend",
      badgeText: "backend",
      badgeClass:
        "bg-emerald-950/70 text-emerald-400 border border-emerald-800/60",
      badgeTitle: "Backend logic or service file",
      shouldConvert: true,
      reason: `Backend extension ${ext}`,
    };
  }

  // 5. Ambiguous Scripting Extensions (.js, .ts, .mjs, .cjs)
  if (ext === ".js" || ext === ".ts" || ext === ".mjs" || ext === ".cjs") {
    const segments = normalized.split("/");
    const isInFrontendDir = segments.some((seg) =>
      FRONTEND_DIR_KEYWORDS.includes(seg)
    );
    const isInBackendDir = segments.some((seg) =>
      BACKEND_DIR_KEYWORDS.includes(seg)
    );

    if (isInFrontendDir && !isInBackendDir) {
      return {
        category: "frontend",
        label: "frontend",
        badgeText: "frontend",
        badgeClass:
          "bg-indigo-950/70 text-indigo-400 border border-indigo-800/60",
        badgeTitle: "Frontend presentation file (directory matched)",
        shouldConvert: true,
        reason: "JavaScript/TypeScript in frontend directory",
      };
    }

    if (isInBackendDir && !isInFrontendDir) {
      return {
        category: "backend",
        label: "backend",
        badgeText: "backend",
        badgeClass:
          "bg-emerald-950/70 text-emerald-400 border border-emerald-800/60",
        badgeTitle: "Backend logic or service file (directory matched)",
        shouldConvert: true,
        reason: "JavaScript/TypeScript in backend directory",
      };
    }

    // Inspect content heuristics if provided
    if (content) {
      if (
        content.includes("React") ||
        content.includes("useState") ||
        content.includes("document.") ||
        content.includes("window.") ||
        content.includes("className") ||
        content.includes("render(")
      ) {
        return {
          category: "frontend",
          label: "frontend",
          badgeText: "frontend",
          badgeClass:
            "bg-indigo-950/70 text-indigo-400 border border-indigo-800/60",
          badgeTitle: "Frontend presentation file (content heuristic)",
          shouldConvert: true,
          reason: "Frontend API keywords in content",
        };
      }

      if (
        content.includes("express") ||
        content.includes("FastAPI") ||
        content.includes("app.listen") ||
        content.includes("require('fs')") ||
        content.includes("process.env")
      ) {
        return {
          category: "backend",
          label: "backend",
          badgeText: "backend",
          badgeClass:
            "bg-emerald-950/70 text-emerald-400 border border-emerald-800/60",
          badgeTitle: "Backend logic or service file (content heuristic)",
          shouldConvert: true,
          reason: "Backend server keywords in content",
        };
      }
    }

    // Default JS/TS in general root / src to frontend
    return {
      category: "frontend",
      label: "frontend",
      badgeText: "frontend",
      badgeClass:
        "bg-indigo-950/70 text-indigo-400 border border-indigo-800/60",
      badgeTitle: "Frontend presentation file",
      shouldConvert: true,
      reason: "Default JS/TS script file",
    };
  }

  // Check directory context for other files
  const segments = normalized.split("/");
  if (segments.some((s) => FRONTEND_DIR_KEYWORDS.includes(s))) {
    return {
      category: "frontend",
      label: "frontend",
      badgeText: "frontend",
      badgeClass:
        "bg-indigo-950/70 text-indigo-400 border border-indigo-800/60",
      badgeTitle: "Frontend presentation file",
      shouldConvert: true,
      reason: "File in frontend directory",
    };
  }

  if (segments.some((s) => BACKEND_DIR_KEYWORDS.includes(s))) {
    return {
      category: "backend",
      label: "backend",
      badgeText: "backend",
      badgeClass:
        "bg-emerald-950/70 text-emerald-400 border border-emerald-800/60",
      badgeTitle: "Backend logic or service file",
      shouldConvert: true,
      reason: "File in backend directory",
    };
  }

  // 6. True Fallback: Genuinely unrecognized pattern
  return {
    category: "unrecognized",
    label: "unrecognized type",
    badgeText: "unrecognized type",
    badgeClass: "bg-zinc-800/80 text-zinc-400 border border-zinc-700/60",
    badgeTitle: "Unrecognized file type — unchecked by default",
    shouldConvert: false,
    reason: `Unrecognized extension '${ext || filename}'`,
  };
}

/**
 * Convenience helper returning just the category string.
 */
export function classifyFileType(
  filePath: string,
  content?: string
): FileCategory {
  return classifyFile(filePath, content).category;
}
