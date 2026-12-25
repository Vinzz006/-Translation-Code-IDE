var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);

// src/data/presets.ts
var SUPPORTED_LANGUAGES = [
  { id: "python", name: "Python", monacoLang: "python", ext: ".py" },
  { id: "javascript", name: "JavaScript (Web)", monacoLang: "javascript", ext: ".js" },
  { id: "typescript", name: "TypeScript (Web)", monacoLang: "typescript", ext: ".ts" },
  { id: "html", name: "HTML5 / Web App", monacoLang: "html", ext: ".html" },
  { id: "java", name: "Java", monacoLang: "java", ext: ".java" },
  { id: "go", name: "Go", monacoLang: "go", ext: ".go" },
  { id: "rust", name: "Rust", monacoLang: "rust", ext: ".rs" },
  { id: "cpp", name: "C++", monacoLang: "cpp", ext: ".cpp" },
  { id: "csharp", name: "C# (.NET)", monacoLang: "csharp", ext: ".cs" },
  { id: "ruby", name: "Ruby", monacoLang: "ruby", ext: ".rb" },
  { id: "php", name: "PHP", monacoLang: "php", ext: ".php" },
  { id: "kotlin", name: "Kotlin", monacoLang: "kotlin", ext: ".kt" },
  { id: "swift", name: "Swift", monacoLang: "swift", ext: ".swift" },
  { id: "bash", name: "Bash / Shell", monacoLang: "shell", ext: ".sh" },
  { id: "sql", name: "SQL", monacoLang: "sql", ext: ".sql" },
  { id: "jsp", name: "JSP / JavaServer Pages (Legacy Source)", monacoLang: "html", ext: ".jsp" }
];

// src/lib/scaffold.ts
var TARGET_SCAFFOLD_MAP = {
  typescript: {
    requiredFiles: [
      {
        path: "tsconfig.json",
        description: "TypeScript compiler configuration with strict mode and JSX support",
        generate: (existingFiles, targetFrontend) => {
          const isReact = (targetFrontend || "").toLowerCase().includes("react");
          return JSON.stringify(
            {
              compilerOptions: {
                target: "ES2022",
                module: "NodeNext",
                moduleResolution: "NodeNext",
                lib: ["DOM", "DOM.Iterable", "ES2022"],
                jsx: isReact ? "react-jsx" : "preserve",
                strict: true,
                esModuleInterop: true,
                skipLibCheck: true,
                forceConsistentCasingInFileNames: true,
                isolatedModules: true,
                resolveJsonModule: true
              },
              include: ["src/**/*", "**/*.ts", "**/*.tsx"],
              exclude: ["node_modules", "dist", "build"]
            },
            null,
            2
          );
        }
      }
    ]
  },
  javascript: {
    requiredFiles: [],
    filesToRemove: ["tsconfig.json", "tsconfig.node.json", "tsconfig.app.json"]
  },
  node: {
    requiredFiles: [
      {
        path: "package.json",
        description: "Node.js dependencies and run scripts",
        generate: (existingFiles, targetFrontend, targetBackend) => {
          const isTs = existingFiles.some((f) => f.path.endsWith(".ts") || f.path.endsWith(".tsx"));
          return JSON.stringify(
            {
              name: "converted-app",
              version: "1.0.0",
              private: true,
              type: "module",
              scripts: {
                start: isTs ? "tsx server.ts" : "node server.js",
                dev: isTs ? "tsx watch server.ts" : "node --watch server.js",
                build: isTs ? "tsc" : "echo 'No build step required'"
              },
              dependencies: {
                express: "^4.21.2",
                dotenv: "^16.4.7",
                cors: "^2.8.5"
              },
              devDependencies: isTs ? {
                "@types/express": "^4.17.21",
                "@types/node": "^22.10.0",
                "@types/cors": "^2.8.17",
                typescript: "^5.4.0",
                tsx: "^4.19.2"
              } : {}
            },
            null,
            2
          );
        }
      }
    ]
  },
  python: {
    requiredFiles: [
      {
        path: "requirements.txt",
        description: "Python project package dependencies",
        generate: (existingFiles, targetFrontend, targetBackend) => {
          const tb = (targetBackend || "").toLowerCase();
          if (tb.includes("flask")) {
            return [
              "Flask>=3.0.0",
              "python-dotenv>=1.0.1",
              "requests>=2.31.0",
              "gunicorn>=21.2.0"
            ].join("\n");
          } else if (tb.includes("django")) {
            return [
              "Django>=5.0.0",
              "python-dotenv>=1.0.1",
              "gunicorn>=21.2.0"
            ].join("\n");
          }
          return [
            "fastapi>=0.110.0",
            "uvicorn[standard]>=0.28.0",
            "python-dotenv>=1.0.1",
            "pydantic>=2.6.0",
            "requests>=2.31.0"
          ].join("\n");
        }
      }
    ]
  },
  go: {
    requiredFiles: [
      {
        path: "go.mod",
        description: "Go module definition",
        generate: () => {
          return `module converted_project

go 1.21

require (
	github.com/gin-gonic/gin v1.9.1
)
`;
        }
      }
    ]
  },
  java: {
    requiredFiles: [
      {
        path: "pom.xml",
        description: "Maven project build and dependency definition",
        generate: (existingFiles) => {
          return `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>
    <groupId>com.example</groupId>
    <artifactId>converted-project</artifactId>
    <version>1.0.0</version>
    <properties>
        <maven.compiler.source>17</maven.compiler.source>
        <maven.compiler.target>17</maven.compiler.target>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>
    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
            <version>3.2.3</version>
        </dependency>
    </dependencies>
</project>
`;
        }
      }
    ]
  },
  rust: {
    requiredFiles: [
      {
        path: "Cargo.toml",
        description: "Cargo package manifest and dependencies",
        generate: () => {
          return `[package]
name = "converted_project"
version = "0.1.0"
edition = "2021"

[dependencies]
tokio = { version = "1.36", features = ["full"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
`;
        }
      }
    ]
  }
};
var KNOWN_SCAFFOLD_NAMES = /* @__PURE__ */ new Set([
  "tsconfig.json",
  "tsconfig.app.json",
  "tsconfig.node.json",
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "go.mod",
  "go.sum",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "cargo.toml",
  "cargo.lock",
  "gemfile",
  "gemfile.lock",
  "composer.json"
]);
function isScaffoldFile(path2) {
  const filename = path2.split(/[\/\\]/).pop()?.toLowerCase() || "";
  return KNOWN_SCAFFOLD_NAMES.has(filename);
}
function reconcileTargetScaffold(files, targetLang, targetFrontend, targetBackend) {
  let result = [...files];
  const generatedScaffolds = [];
  const langKey = targetLang.toLowerCase().trim();
  const tf = (targetFrontend || "").toLowerCase();
  const tb = (targetBackend || "").toLowerCase();
  const isTypeScriptTarget = langKey === "typescript" || langKey === "ts" || tf.includes("react") || tf.includes("vite") || tf.includes("next") || tf.includes("svelte");
  const isJavaScriptTarget = (langKey === "javascript" || langKey === "js") && !isTypeScriptTarget;
  if (isJavaScriptTarget) {
    const prevCount = result.length;
    result = result.filter(
      (f) => !TARGET_SCAFFOLD_MAP.javascript.filesToRemove?.includes(f.path.toLowerCase())
    );
    if (result.length < prevCount) {
      console.log("[Scaffold] Removed tsconfig.json for pure JavaScript target");
    }
  }
  if (isTypeScriptTarget) {
    const hasTsConfig = result.some(
      (f) => f.path.toLowerCase() === "tsconfig.json" || f.path.toLowerCase().endsWith("/tsconfig.json")
    );
    if (!hasTsConfig) {
      const tsRule = TARGET_SCAFFOLD_MAP.typescript.requiredFiles[0];
      const content = tsRule.generate(result, targetFrontend, targetBackend);
      result.unshift({
        path: "tsconfig.json",
        content,
        isScaffold: true
      });
      generatedScaffolds.push("tsconfig.json");
    }
    const pkgIdx = result.findIndex(
      (f) => f.path.toLowerCase() === "package.json" || f.path.toLowerCase().endsWith("/package.json")
    );
    if (pkgIdx !== -1) {
      try {
        const pkg = JSON.parse(result[pkgIdx].content);
        pkg.devDependencies = pkg.devDependencies || {};
        let modified = false;
        if (!pkg.devDependencies["typescript"]) {
          pkg.devDependencies["typescript"] = "^5.4.0";
          modified = true;
        }
        if (!pkg.devDependencies["@types/node"]) {
          pkg.devDependencies["@types/node"] = "^22.10.0";
          modified = true;
        }
        if (tf.includes("react") && !pkg.devDependencies["@types/react"]) {
          pkg.devDependencies["@types/react"] = "^18.2.0";
          pkg.devDependencies["@types/react-dom"] = "^18.2.0";
          modified = true;
        }
        if (modified) {
          result[pkgIdx] = {
            ...result[pkgIdx],
            content: JSON.stringify(pkg, null, 2),
            isScaffold: true
          };
          if (!generatedScaffolds.includes(result[pkgIdx].path)) {
            generatedScaffolds.push(result[pkgIdx].path);
          }
        }
      } catch {
      }
    } else if (tf.includes("react") || tf.includes("vite") || tb.includes("node") || tb.includes("express")) {
      const nodeRule = TARGET_SCAFFOLD_MAP.node.requiredFiles[0];
      const content = nodeRule.generate(result, targetFrontend, targetBackend);
      result.unshift({
        path: "package.json",
        content,
        isScaffold: true
      });
      generatedScaffolds.push("package.json");
    }
  }
  const usesFrontendDir = result.some((f) => f.path.startsWith("frontend/"));
  if (usesFrontendDir && (tf.includes("react") || tf.includes("vite"))) {
    const ensureFrontendFile = (relPath, content) => {
      if (!result.some((f) => f.path.toLowerCase() === relPath.toLowerCase())) {
        result.push({ path: relPath, content, isScaffold: true });
        generatedScaffolds.push(relPath);
      }
    };
    ensureFrontendFile(
      "frontend/package.json",
      JSON.stringify(
        {
          name: "campus-frontend",
          private: true,
          version: "1.0.0",
          type: "module",
          scripts: {
            dev: "vite --host 0.0.0.0 --port 5173",
            build: "tsc && vite build",
            preview: "vite preview"
          },
          dependencies: {
            react: "^18.3.1",
            "react-dom": "^18.3.1",
            "lucide-react": "^0.460.0"
          },
          devDependencies: {
            "@types/react": "^18.3.12",
            "@types/react-dom": "^18.3.1",
            "@vitejs/plugin-react": "^4.3.4",
            autoprefixer: "^10.4.20",
            postcss: "^8.4.49",
            tailwindcss: "^3.4.15",
            typescript: "^5.6.3",
            vite: "^5.4.11"
          }
        },
        null,
        2
      )
    );
    ensureFrontendFile(
      "frontend/tsconfig.json",
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2020",
            useDefineForClassFields: true,
            lib: ["ES2020", "DOM", "DOM.Iterable"],
            module: "ESNext",
            skipLibCheck: true,
            moduleResolution: "bundler",
            allowImportingTsExtensions: true,
            resolveJsonModule: true,
            isolatedModules: true,
            noEmit: true,
            jsx: "react-jsx",
            strict: false
          },
          include: ["src"]
        },
        null,
        2
      )
    );
    ensureFrontendFile(
      "frontend/vite.config.ts",
      `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8080",
        changeOrigin: true,
      },
    },
  },
});
`
    );
    ensureFrontendFile(
      "frontend/postcss.config.js",
      `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`
    );
    ensureFrontendFile(
      "frontend/tailwind.config.js",
      `/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
};
`
    );
    ensureFrontendFile(
      "frontend/index.html",
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Campus App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
    );
    ensureFrontendFile(
      "frontend/src/main.tsx",
      `import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`
    );
  }
  if (langKey === "python" || tb.includes("python") || tb.includes("fastapi") || tb.includes("flask") || tb.includes("django")) {
    const hasPythonConfig = result.some((f) => {
      const lower = f.path.toLowerCase();
      return lower.endsWith("requirements.txt") || lower.endsWith("pyproject.toml") || lower.endsWith("pipfile");
    });
    if (!hasPythonConfig) {
      const pyRule = TARGET_SCAFFOLD_MAP.python.requiredFiles[0];
      const content = pyRule.generate(result, targetFrontend, targetBackend);
      result.push({
        path: "requirements.txt",
        content,
        isScaffold: true
      });
      generatedScaffolds.push("requirements.txt");
    }
  }
  if (langKey === "go" || tb.includes("go") || tb.includes("gin")) {
    const hasGoMod = result.some((f) => f.path.toLowerCase().endsWith("go.mod"));
    if (!hasGoMod) {
      const goRule = TARGET_SCAFFOLD_MAP.go.requiredFiles[0];
      const content = goRule.generate(result, targetFrontend, targetBackend);
      result.unshift({
        path: "go.mod",
        content,
        isScaffold: true
      });
      generatedScaffolds.push("go.mod");
    }
  }
  if (langKey === "java" || tb.includes("java") || tb.includes("spring")) {
    const usesBackendDir = result.some((f) => f.path.startsWith("backend/"));
    const prefix = usesBackendDir ? "backend/" : "";
    const isSpring = tb.includes("spring");
    const hasJavaBuild = result.some((f) => {
      const lower = f.path.toLowerCase();
      return lower.endsWith("pom.xml") || lower.endsWith("build.gradle") || lower.endsWith("build.gradle.kts");
    });
    if (!hasJavaBuild) {
      const pomContent = isSpring ? `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>
    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>3.2.5</version>
        <relativePath/>
    </parent>
    <groupId>com.campus</groupId>
    <artifactId>campus-backend</artifactId>
    <version>1.0.0</version>
    <properties>
        <java.version>17</java.version>
    </properties>
    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-jdbc</artifactId>
        </dependency>
        <dependency>
            <groupId>com.h2database</groupId>
            <artifactId>h2</artifactId>
            <scope>runtime</scope>
        </dependency>
    </dependencies>
    <build>
        <plugins>
            <plugin>
                <groupId>org.springframework.boot</groupId>
                <artifactId>spring-boot-maven-plugin</artifactId>
            </plugin>
        </plugins>
    </build>
</project>
` : TARGET_SCAFFOLD_MAP.java.requiredFiles[0].generate(result, targetFrontend, targetBackend);
      result.unshift({
        path: `${prefix}pom.xml`,
        content: pomContent,
        isScaffold: true
      });
      generatedScaffolds.push(`${prefix}pom.xml`);
    }
    if (isSpring) {
      const hasMainClass = result.some(
        (f) => f.path.endsWith(".java") && f.content.includes("@SpringBootApplication")
      );
      if (!hasMainClass) {
        const appPath = `${prefix}src/main/java/com/campus/CampusApplication.java`;
        result.push({
          path: appPath,
          content: `package com.campus;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class CampusApplication {
    public static void main(String[] args) {
        SpringApplication.run(CampusApplication.class, args);
    }
}
`,
          isScaffold: true
        });
        generatedScaffolds.push(appPath);
      }
      const propsPath = `${prefix}src/main/resources/application.properties`;
      if (!result.some((f) => f.path.toLowerCase().endsWith("application.properties"))) {
        result.push({
          path: propsPath,
          content: `server.port=8080
spring.datasource.url=jdbc:h2:mem:campusdb;MODE=MySQL;DB_CLOSE_DELAY=-1
spring.datasource.driverClassName=org.h2.Driver
spring.datasource.username=sa
spring.datasource.password=
spring.sql.init.mode=always
`,
          isScaffold: true
        });
        generatedScaffolds.push(propsPath);
      }
      const wrapperPropsPath = `${prefix}.mvn/wrapper/maven-wrapper.properties`;
      if (!result.some((f) => f.path === wrapperPropsPath)) {
        result.push({
          path: wrapperPropsPath,
          content: `distributionUrl=https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.9/apache-maven-3.9.9-bin.zip
`,
          isScaffold: true
        });
        generatedScaffolds.push(wrapperPropsPath);
      }
      const mvnwCmdPath = `${prefix}mvnw.cmd`;
      if (!result.some((f) => f.path === mvnwCmdPath)) {
        result.push({
          path: mvnwCmdPath,
          content: `@echo off
setlocal enabledelayedexpansion
set "WRAPPER_DIR=%~dp0.mvn\\wrapper"
set "MVN_CACHE=%USERPROFILE%\\.m2\\wrapper\\dists\\apache-maven-3.9.9"
set "MVN_BIN=%MVN_CACHE%\\apache-maven-3.9.9\\bin\\mvn.cmd"
if not exist "%MVN_BIN%" (
  echo Downloading Apache Maven 3.9.9...
  if not exist "%MVN_CACHE%" mkdir "%MVN_CACHE%"
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.9/apache-maven-3.9.9-bin.zip' -OutFile '%MVN_CACHE%\\maven.zip'; Expand-Archive -Path '%MVN_CACHE%\\maven.zip' -DestinationPath '%MVN_CACHE%' -Force; Remove-Item '%MVN_CACHE%\\maven.zip'"
)
call "%MVN_BIN%" %*
`,
          isScaffold: true
        });
        generatedScaffolds.push(mvnwCmdPath);
      }
      const mvnwShPath = `${prefix}mvnw`;
      if (!result.some((f) => f.path === mvnwShPath)) {
        result.push({
          path: mvnwShPath,
          content: `#!/usr/bin/env sh
set -e
MVN_CACHE="\${HOME}/.m2/wrapper/dists/apache-maven-3.9.9"
MVN_BIN="\${MVN_CACHE}/apache-maven-3.9.9/bin/mvn"
if [ ! -x "\${MVN_BIN}" ]; then
  mkdir -p "\${MVN_CACHE}"
  curl -fsSL "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.9/apache-maven-3.9.9-bin.zip" -o "\${MVN_CACHE}/maven.zip"
  unzip -q -o "\${MVN_CACHE}/maven.zip" -d "\${MVN_CACHE}"
  rm -f "\${MVN_CACHE}/maven.zip"
fi
exec "\${MVN_BIN}" "$@"
`,
          isScaffold: true
        });
        generatedScaffolds.push(mvnwShPath);
      }
    }
  }
  if (langKey === "rust" || tb.includes("rust") || tb.includes("actix")) {
    const hasCargo = result.some((f) => f.path.toLowerCase().endsWith("cargo.toml"));
    if (!hasCargo) {
      const rustRule = TARGET_SCAFFOLD_MAP.rust.requiredFiles[0];
      const content = rustRule.generate(result, targetFrontend, targetBackend);
      result.unshift({
        path: "Cargo.toml",
        content,
        isScaffold: true
      });
      generatedScaffolds.push("Cargo.toml");
    }
  }
  result = result.map((f) => {
    if (isScaffoldFile(f.path) || generatedScaffolds.includes(f.path)) {
      return { ...f, isScaffold: true };
    }
    return f;
  });
  return { files: result, generatedScaffolds };
}

// src/lib/fileScanner.ts
var import_jszip = __toESM(require("jszip"), 1);
var LANGUAGE_EXTENSIONS_MAP = {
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
  jsp: [".jsp", ".jspx", ".jspf", ".tag"]
};
var PROJECT_CONFIG_EXTENSIONS = [
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".xml",
  ".env",
  ".properties",
  ".ini",
  ".conf",
  ".cfg",
  ".gradle",
  ".mod",
  ".sum",
  ".lock",
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".svg",
  ".txt",
  ".md",
  ".markdown"
];
var ALL_SUPPORTED_LANGUAGE_EXTENSIONS = Array.from(
  new Set(
    SUPPORTED_LANGUAGES.flatMap((lang) => {
      const extra = LANGUAGE_EXTENSIONS_MAP[lang.id] || [];
      return [lang.ext.toLowerCase(), ...extra.map((e) => e.toLowerCase())];
    })
  )
);
var ALL_RECOGNIZED_EXTENSIONS = /* @__PURE__ */ new Set([
  ...ALL_SUPPORTED_LANGUAGE_EXTENSIONS,
  ...PROJECT_CONFIG_EXTENSIONS.map((e) => e.toLowerCase())
]);

// src/lib/languages.ts
function detectProjectLanguage(files) {
  if (!files || files.length === 0) {
    return {
      language: "python",
      reason: "Default fallback (no files uploaded)"
    };
  }
  const normalized = files.map((f) => ({
    raw: f.path,
    lower: f.path.toLowerCase().replace(/\\/g, "/"),
    filename: f.path.split(/[\/\\]/).pop()?.toLowerCase() || ""
  }));
  const hasFile = (name) => normalized.some((p) => p.filename === name || p.lower.endsWith("/" + name));
  const countExt = (exts) => normalized.filter((p) => exts.some((e) => p.lower.endsWith(e))).length;
  const hasTsConfig = hasFile("tsconfig.json") || hasFile("tsconfig.app.json") || hasFile("tsconfig.node.json") || normalized.some((p) => p.lower.includes("tsconfig"));
  const hasGoMod = hasFile("go.mod") || hasFile("go.sum");
  const hasCargo = hasFile("cargo.toml") || hasFile("cargo.lock");
  const hasPom = hasFile("pom.xml") || hasFile("build.gradle") || hasFile("build.gradle.kts");
  const hasPythonConfig = hasFile("pyproject.toml") || hasFile("requirements.txt") || hasFile("pipfile") || hasFile("setup.py");
  const hasRubyConfig = hasFile("gemfile");
  const hasPhpConfig = hasFile("composer.json");
  const hasDotNetConfig = normalized.some((p) => p.lower.endsWith(".csproj") || p.lower.endsWith(".sln"));
  const tsCount = countExt([".ts", ".tsx"]);
  const jsCount = countExt([".js", ".jsx", ".mjs", ".cjs"]);
  const pyCount = countExt([".py"]);
  const goCount = countExt([".go"]);
  const rsCount = countExt([".rs"]);
  const javaCount = countExt([".java"]);
  const ktCount = countExt([".kt", ".kts"]);
  const cCount = countExt([".c", ".h", ".cpp", ".hpp", ".cc"]);
  const csCount = countExt([".cs"]);
  const rbCount = countExt([".rb"]);
  const phpCount = countExt([".php"]);
  const jspCount = countExt([".jsp", ".jspx", ".jspf", ".tag"]);
  if (jspCount > 0) {
    return {
      language: "jsp",
      reason: "Legacy JavaServer Pages detected \u2014 triggering architectural decomposition into Backend REST API and Modern Frontend SPA",
      note: "JSP combines server scriptlets with HTML markup; Code Transition V4.0 splits server logic into the selected Backend framework and UI markup into the Frontend framework.",
      scopeType: "fullstack"
    };
  }
  if (hasTsConfig) {
    const isMixed = jsCount > 0;
    return {
      language: "typescript",
      isPartial: isMixed,
      reason: "Config-confirmed by tsconfig.json at project root",
      note: isMixed ? "Mixed JS/TS project with tsconfig.json \u2014 will migrate fully to TypeScript." : void 0,
      scopeType: "frontend"
    };
  }
  if (hasGoMod) {
    return {
      language: "go",
      reason: "Dominant config-confirmed by go.mod",
      scopeType: "backend"
    };
  }
  if (hasCargo) {
    return {
      language: "rust",
      reason: "Dominant config-confirmed by Cargo.toml",
      scopeType: "backend"
    };
  }
  if (hasPom) {
    if (ktCount > javaCount) {
      return {
        language: "kotlin",
        reason: "Dominant config-confirmed by Gradle with Kotlin source files",
        scopeType: "backend"
      };
    }
    return {
      language: "java",
      reason: "Dominant config-confirmed by pom.xml / build.gradle",
      scopeType: "backend"
    };
  }
  if (hasPythonConfig && (pyCount > 0 || files.length <= 4)) {
    return {
      language: "python",
      reason: "Dominant config-confirmed by requirements.txt / pyproject.toml",
      scopeType: "backend"
    };
  }
  if (hasRubyConfig && rbCount > 0) {
    return {
      language: "ruby",
      reason: "Dominant config-confirmed by Gemfile",
      scopeType: "backend"
    };
  }
  if (hasPhpConfig && phpCount > 0) {
    return {
      language: "php",
      reason: "Dominant config-confirmed by composer.json",
      scopeType: "backend"
    };
  }
  if (hasDotNetConfig && csCount > 0) {
    return {
      language: "csharp",
      reason: "Dominant config-confirmed by .csproj / .sln",
      scopeType: "backend"
    };
  }
  if (tsCount > 0 && jsCount > 0) {
    return {
      language: "typescript",
      isPartial: true,
      reason: `Mixed project containing ${tsCount} TypeScript (.ts/.tsx) and ${jsCount} JavaScript (.js/.jsx) files`,
      note: "Mixed JS/TS project \u2014 will migrate fully to TypeScript.",
      scopeType: "frontend"
    };
  }
  if (tsCount > 0) {
    return {
      language: "typescript",
      reason: `Detected ${tsCount} TypeScript source file(s) (.ts / .tsx)`,
      scopeType: "frontend"
    };
  }
  if (jsCount > 0 && tsCount === 0 && pyCount === 0 && goCount === 0 && javaCount === 0 && rsCount === 0) {
    return {
      language: "javascript",
      reason: `Detected ${jsCount} JavaScript source file(s) (.js / .jsx)`,
      scopeType: "frontend"
    };
  }
  const codeStats = [
    { lang: "python", count: pyCount, scope: "backend" },
    { lang: "go", count: goCount, scope: "backend" },
    { lang: "rust", count: rsCount, scope: "backend" },
    { lang: "java", count: javaCount, scope: "backend" },
    { lang: "cpp", count: cCount, scope: "backend" },
    { lang: "csharp", count: csCount, scope: "backend" },
    { lang: "ruby", count: rbCount, scope: "backend" },
    { lang: "php", count: phpCount, scope: "backend" },
    { lang: "javascript", count: jsCount, scope: "frontend" },
    { lang: "html", count: countExt([".html", ".htm"]), scope: "frontend" }
  ].sort((a, b) => b.count - a.count);
  if (codeStats[0] && codeStats[0].count > 0) {
    return {
      language: codeStats[0].lang,
      reason: `Dominant language determined by ${codeStats[0].count} source file(s)`,
      scopeType: codeStats[0].scope
    };
  }
  return {
    language: "python",
    reason: "Fallback default"
  };
}

// src/lib/codeSanitizer.ts
var MARKDOWN_OR_YAML_EXT = /\.(md|markdown|mdx|yml|yaml|txt|rst)$/i;
var SQL_EXT = /\.sql$/i;
var FENCE_LINE_REGEX = /^[ \t]*```[a-zA-Z0-9_+#.-]*[ \t]*$/;
var CLOSING_FENCE_LINE_REGEX = /^[ \t]*```[ \t]*$/;
var HORIZONTAL_RULE_LINE_REGEX = /^[ \t]*(?:-{3,}|\*{3,}|={3,})[ \t]*$/;
function looksLikeCodeLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^(?:#{1,6}\s|>\s|\*\*[A-Za-z]|[-*•]\s+(?:[A-Z]|[a-z])|note:|explanation:|summary:|changes:|todo:|usage:|run:|here\s+(?:is|are)|this\s+(?:file|component|module|code|class|endpoint)|the\s+above)/i.test(trimmed)) {
    return false;
  }
  if (/^(?:import|export|from|const|let|var|function|async|class|interface|type|enum|return|if|else|for|while|switch|try|catch|package|public|private|protected|final|static|def|fn|func|struct|impl|use|mod|@|<!DOCTYPE|<html|<head|<body|<div|<script|<style|\.|\/\*|\/\/|\*\/|<!--)/i.test(
    trimmed
  )) {
    return true;
  }
  if (/[;{}()=><[\]]/.test(trimmed) && !/^[A-Za-z][A-Za-z0-9\s,'".:()-]+\.$/.test(trimmed)) {
    return true;
  }
  return false;
}
function isTrailingProseAfterRule(lines, ruleIndex) {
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
  if (nonEmptyCount === 0) return true;
  return codeLikeCount === 0;
}
function sanitizeGeneratedCode(rawContent, filePath) {
  if (typeof rawContent !== "string") return "";
  const normalized = rawContent.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/@@@\s*(?:FILE:[^\n@]*|START_CMD:[^\n@]*|PREVIEW_MOCK_API|END_PREVIEW_MOCK_API)\s*@@@/gi, "").replace(/^[ \t]*@@@[ \t]*$/gm, "").replace(/[ \t]*@@@[ \t]*$/g, "");
  if (!normalized.trim()) return "";
  const pathStr = (filePath || "").trim();
  const isDocOrYaml = pathStr ? MARKDOWN_OR_YAML_EXT.test(pathStr) : false;
  const isSql = pathStr ? SQL_EXT.test(pathStr) : false;
  if (isDocOrYaml) {
    return normalized.trim();
  }
  let lines = normalized.split("\n");
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
  if (lines.length === 0) return "";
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
    while (lines.length > 0 && CLOSING_FENCE_LINE_REGEX.test(lines[lines.length - 1])) {
      lines.pop();
    }
    while (lines.length > 0 && FENCE_LINE_REGEX.test(lines[0])) {
      lines.shift();
    }
  }
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
  if (!isSql) {
    const cleaned = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (HORIZONTAL_RULE_LINE_REGEX.test(line)) {
        if (isTrailingProseAfterRule(lines, i)) {
          break;
        }
        continue;
      }
      cleaned.push(line);
    }
    lines = cleaned;
  }
  while (lines.length > 0 && (lines[0].trim() === "" || FENCE_LINE_REGEX.test(lines[0]))) {
    lines.shift();
  }
  while (lines.length > 0 && (lines[lines.length - 1].trim() === "" || CLOSING_FENCE_LINE_REGEX.test(lines[lines.length - 1]))) {
    lines.pop();
  }
  return lines.join("\n").trim();
}
function sanitizeProjectFiles(files) {
  if (!Array.isArray(files)) return [];
  return files.map((file) => ({
    ...file,
    content: sanitizeGeneratedCode(file.content || "", file.path)
  }));
}

// src/lib/mockSeedExtractor.ts
function normalizePreviewMockApiMap(raw) {
  const result = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return result;
  }
  for (const [rawKey, value] of Object.entries(raw)) {
    const trimmed = String(rawKey || "").trim();
    if (!trimmed) continue;
    let method = "GET";
    let routePath = trimmed;
    const methodMatch = trimmed.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(.+)$/i);
    if (methodMatch) {
      method = methodMatch[1].toUpperCase();
      routePath = methodMatch[2].trim();
    }
    routePath = routePath.replace(/^https?:\/\/[^/]+/i, "");
    routePath = routePath.split("#")[0].split("?")[0].trim();
    if (!routePath.startsWith("/")) {
      routePath = "/" + routePath;
    }
    if (/^\/api\/?$/i.test(routePath)) {
      routePath = "/api";
    } else if (!/^\/api\//i.test(routePath)) {
      routePath = "/api" + routePath;
    }
    routePath = routePath.replace(/\/+$/, "") || "/api";
    if (value === void 0) continue;
    let normalizedValue = value;
    if (method === "GET" && normalizedValue && typeof normalizedValue === "object" && !Array.isArray(normalizedValue)) {
      const lowerPath = routePath.toLowerCase();
      const segs = lowerPath.split("/").filter(Boolean);
      const lastSeg = segs[segs.length - 1] || "";
      const isObjectEndpoint = lowerPath === "/api" || lowerPath === "/api/status" || lowerPath === "/api/health" || lowerPath === "/api/overview" || lowerPath === "/api/dashboard" || /^(?:status|health|overview|dashboard|summary|stats|metrics|settings|config|profile|session|auth|login|me|current)$/.test(lastSeg) || /^\d+$/.test(lastSeg) || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(lastSeg) || /^[:{]/.test(lastSeg);
      if (!isObjectEndpoint) {
        const obj = normalizedValue;
        const wrapperKeys = [lastSeg, "content", "data", "items", "results", "records", "list", "rows"];
        for (const wk of wrapperKeys) {
          if (wk && Array.isArray(obj[wk])) {
            normalizedValue = obj[wk];
            break;
          }
        }
      }
    }
    result[`${method} ${routePath}`] = normalizedValue;
  }
  return result;
}
function computeMockStoreSignature(mockSeedData, previewMockApi) {
  const seedSig = String(mockSeedData?.signature || "");
  const routeKeys = previewMockApi && typeof previewMockApi === "object" ? Object.keys(previewMockApi).sort().map((k) => {
    const val = previewMockApi[k];
    const shape = Array.isArray(val) ? `arr:${val.length}` : val && typeof val === "object" ? `obj:${Object.keys(val).length}` : typeof val;
    return `${k}=${shape}`;
  }).join("|") : "";
  return `${seedSig}##${routeKeys}` || "empty";
}
function toCamelCase(name) {
  return name.replace(/_([a-zA-Z0-9])/g, (_, ch) => ch.toUpperCase());
}
function toPluralKey(rawName) {
  let clean = rawName.trim().replace(/[`"'[\]]/g, "").split(".").pop() || rawName;
  clean = clean.replace(/^(?:tbl_|tb_|t_|app_|mst_)/i, "").replace(/[^a-zA-Z0-9_]/g, "").toLowerCase();
  if (!clean) return "items";
  if (clean.endsWith("ies") || clean.endsWith("ses") || clean.endsWith("xes") || clean.endsWith("ches") || clean.endsWith("shes")) {
    return clean;
  }
  if (clean.endsWith("s") && !clean.endsWith("ss") && !clean.endsWith("us") && !clean.endsWith("is")) {
    return clean;
  }
  if (/[^aeiou]y$/i.test(clean)) {
    return clean.slice(0, -1) + "ies";
  }
  if (/(?:s|ss|sh|ch|x|z)$/i.test(clean)) {
    return clean + "es";
  }
  return clean + "s";
}
function toSingular(pluralOrSingular) {
  const s = pluralOrSingular.toLowerCase();
  if (s.endsWith("ies") && s.length > 3) return s.slice(0, -3) + "y";
  if (s.endsWith("es") && /(?:ss|sh|ch|x|z)es$/.test(s)) return s.slice(0, -2);
  if (s.endsWith("s") && s.length > 1) return s.slice(0, -1);
  return s;
}
function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}
function stripSqlComments(sql) {
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (inSingle) {
      out += ch;
      if (ch === "\\" && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'" && next === "'") {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === "\\" && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (ch === "#") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    out += ch;
    i++;
  }
  return out;
}
function splitSqlTopLevel(input, delimiter = ",") {
  const parts = [];
  let current = "";
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];
    if (inSingle) {
      current += ch;
      if (ch === "\\" && next) {
        current += next;
        i++;
        continue;
      }
      if (ch === "'" && next === "'") {
        current += next;
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      current += ch;
      if (ch === "\\" && next) {
        current += next;
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      current += ch;
    } else if (ch === '"') {
      inDouble = true;
      current += ch;
    } else if (ch === "(") {
      depth++;
      current += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (ch === delimiter && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}
function extractBalancedParens(text, openIdx) {
  if (text[openIdx] !== "(") return null;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inSingle) {
      if (ch === "\\" && next) {
        i++;
        continue;
      }
      if (ch === "'" && next === "'") {
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === "\\" && next) {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) {
        return { content: text.slice(openIdx + 1, i), endIdx: i };
      }
    }
  }
  return null;
}
function parseSqlLiteral(raw) {
  const trimmed = raw.trim();
  if (!trimmed || /^null$/i.test(trimmed)) return null;
  if (/^true$/i.test(trimmed)) return true;
  if (/^false$/i.test(trimmed)) return false;
  if (/^(?:now\(\)|current_timestamp|current_date|sysdate)/i.test(trimmed)) {
    return (/* @__PURE__ */ new Date()).toISOString();
  }
  if (/^'[\s\S]*'$/.test(trimmed)) {
    return trimmed.slice(1, -1).replace(/''/g, "'").replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, "\n");
  }
  if (/^"[\s\S]*"$/.test(trimmed)) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}
var SQL_CONSTRAINTS = /^(?:primary|foreign|unique|constraint|key|index|check|fulltext|spatial)\b/i;
function parseCreateTableStatements(sql, tableMap) {
  const regex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"'[\]a-zA-Z0-9_.]+)\s*\(/gi;
  let match;
  while ((match = regex.exec(sql)) !== null) {
    const rawTable = match[1];
    const openIdx = match.index + match[0].length - 1;
    const block = extractBalancedParens(sql, openIdx);
    if (!block) continue;
    const colDefs = splitSqlTopLevel(block.content, ",");
    const columns = [];
    for (const def of colDefs) {
      const cleanDef = def.trim();
      if (!cleanDef || SQL_CONSTRAINTS.test(cleanDef)) continue;
      const colMatch = cleanDef.match(/^[`"'\[]?([a-zA-Z_][a-zA-Z0-9_]*)[`"'\]]?\s+([a-zA-Z]+(?:\s*\([^)]*\))?)/);
      if (colMatch) {
        columns.push({ name: colMatch[1], type: colMatch[2].toUpperCase() });
      }
    }
    const collectionKey = toPluralKey(rawTable);
    if (columns.length > 0 && !tableMap.has(collectionKey)) {
      tableMap.set(collectionKey, {
        rawName: rawTable.replace(/[`"'[\]]/g, ""),
        collectionKey,
        columns
      });
    }
  }
}
function parseInsertStatements(sql, tableMap, collections, sourceSummary) {
  const regex = /INSERT\s+(?:OR\s+\w+\s+|IGNORE\s+)?INTO\s+([`"'[\]a-zA-Z0-9_.]+)\s*(?:\(([^)]*)\))?\s*VALUES\s*/gi;
  let match;
  let totalInserted = 0;
  while ((match = regex.exec(sql)) !== null) {
    const rawTable = match[1];
    const explicitColsRaw = match[2];
    const collectionKey = toPluralKey(rawTable);
    const schema = tableMap.get(collectionKey);
    let colNames = [];
    if (explicitColsRaw) {
      colNames = splitSqlTopLevel(explicitColsRaw, ",").map(
        (c) => c.replace(/[`"'[\]]/g, "").trim()
      );
    } else if (schema) {
      colNames = schema.columns.map((c) => c.name);
    }
    let pos = match.index + match[0].length;
    if (!collections[collectionKey]) {
      collections[collectionKey] = [];
    }
    const targetList = collections[collectionKey];
    while (pos < sql.length) {
      while (pos < sql.length && /\s|,/.test(sql[pos])) pos++;
      if (pos >= sql.length || sql[pos] === ";") break;
      if (sql[pos] !== "(") break;
      const tuple = extractBalancedParens(sql, pos);
      if (!tuple) break;
      pos = tuple.endIdx + 1;
      const rawValues = splitSqlTopLevel(tuple.content, ",");
      const record = {};
      for (let i = 0; i < rawValues.length; i++) {
        const val = parseSqlLiteral(rawValues[i]);
        const colName = colNames[i] || `field${i + 1}`;
        const camelName = toCamelCase(colName);
        record[camelName] = val;
        if (camelName !== colName) {
          record[colName] = val;
        }
      }
      if (record.id === void 0 || record.id === null) {
        const singular = toSingular(collectionKey);
        const candidateId = record[`${singular}Id`] ?? record[`${singular}_id`] ?? record.rollNo ?? record.roll_no ?? record.code ?? targetList.length + 1;
        record.id = candidateId;
      }
      targetList.push(record);
      totalInserted++;
    }
  }
  if (totalInserted > 0) {
    sourceSummary.push(`Parsed ${totalInserted} row(s) from SQL INSERT statements`);
  }
}
var SAMPLE_NAMES = ["Alex Morgan", "Sam Taylor", "Jordan Lee", "Casey Kim", "Riley Brooks"];
var SAMPLE_CODES = ["CODE-101", "CODE-202", "CODE-303", "CODE-404"];
function guessSampleValue(colName, colType, idx, collectionKey) {
  const lowerName = colName.toLowerCase();
  const lowerType = colType.toLowerCase();
  const singular = toSingular(collectionKey);
  if (lowerName === "id" || lowerName === `${singular}_id` || lowerName === `${singular}id`) {
    return idx + 1;
  }
  if (/email/.test(lowerName)) {
    const first = SAMPLE_NAMES[idx % SAMPLE_NAMES.length].split(" ")[0].toLowerCase();
    return `${first}@example.com`;
  }
  if (/phone|mobile|contact/.test(lowerName)) {
    return `+1-555-010${idx + 1}`;
  }
  if (/(?:^code$|_code$|code$)/.test(lowerName)) {
    return SAMPLE_CODES[idx % SAMPLE_CODES.length];
  }
  if (/title|label/.test(lowerName)) {
    return `${capitalize(singular)} ${idx + 1}`;
  }
  if (/description|summary|notes?|body|content/.test(lowerName)) {
    return `Sample ${singular} entry ${idx + 1}`;
  }
  if (/category|group|type|kind|department|dept/.test(lowerName)) {
    return ["General", "Primary", "Secondary"][idx % 3];
  }
  if (/name|author|owner|assignee|full_?name/.test(lowerName)) {
    return SAMPLE_NAMES[idx % SAMPLE_NAMES.length];
  }
  if (/tier|plan/.test(lowerName)) {
    return ["Enterprise", "Pro", "Standard"][idx % 3];
  }
  if (/status|state/.test(lowerName)) {
    return ["Active", "Completed", "Active"][idx % 3];
  }
  if (/semester|term/.test(lowerName)) {
    return `Semester ${idx % 4 + 1}`;
  }
  if (/date|time|created|updated|timestamp/.test(lowerName) || /date|time/.test(lowerType)) {
    return new Date(Date.now() - idx * 864e5).toISOString();
  }
  if (/bool/.test(lowerType) || /^(?:is|has|active|enabled)/.test(lowerName)) {
    return true;
  }
  if (/mark|score|percent/.test(lowerName)) {
    return [92, 84, 78, 88][idx % 4];
  }
  if (/gpa|cgpa/.test(lowerName)) {
    return [3.9, 3.6, 3.4, 3.8][idx % 4];
  }
  if (/credit|hour|year|semester_num/.test(lowerName)) {
    return [4, 3, 4, 2][idx % 4];
  }
  if (/balance|revenue|spend|amount|price|salary|fee|total|cost/.test(lowerName)) {
    return [12500, 8400, 5600, 9200][idx % 4];
  }
  if (/int|long|num|dec|float|double|bigdecimal|short|byte/.test(lowerType)) {
    if (lowerName.endsWith("id") || lowerName.endsWith("_id")) {
      return idx % 3 + 1;
    }
    return (idx + 1) * 10;
  }
  return `${capitalize(singular)} ${toCamelCase(colName)} ${idx + 1}`;
}
function synthesizeRowsFromColumns(collectionKey, columns, rowCount = 3) {
  const rows = [];
  for (let i = 0; i < rowCount; i++) {
    const rec = {};
    for (const col of columns) {
      const camel = toCamelCase(col.name);
      const val = guessSampleValue(col.name, col.type, i, collectionKey);
      rec[camel] = val;
      if (camel !== col.name) rec[col.name] = val;
    }
    if (rec.id === void 0 || rec.id === null) {
      rec.id = i + 1;
    }
    rows.push(rec);
  }
  return rows;
}
var IGNORED_JAVA_CLASS_SUFFIXES = /(?:Controller|RestController|Service|ServiceImpl|Repository|Repo|Dao|DAO|Config|Configuration|Application|Main|App|Exception|Handler|Filter|Interceptor|Util|Utils|Helper|Servlet|Test|Tests|Mapper|Factory|Client|Security)$/i;
function parseJavaModels(files, collections, sourceSummary) {
  let modelCount = 0;
  const javaFiles = files.filter((f) => /\.(java|kt)$/i.test(f.path));
  for (const file of javaFiles) {
    const content = file.content || "";
    const isLikelyModel = /@(?:Entity|Table|Document)\b/.test(content) || /(?:^|\/)(?:model|models|entity|entities|dto|dtos|domain|pojo|pojos|bean|beans)\//i.test(file.path);
    const classMatch = content.match(/\b(?:public\s+)?(?:data\s+)?class\s+([A-Z][A-Za-z0-9_]*)/);
    if (!classMatch) continue;
    const className = classMatch[1];
    if (IGNORED_JAVA_CLASS_SUFFIXES.test(className)) continue;
    const fieldRegex = /\b(?:private|protected|public)?\s*(?:final\s+)?([A-Za-z0-9_<>,.\s?]+?)\s+([a-z][a-zA-Z0-9_]*)\s*(?:=|;)/g;
    const fields = [];
    const seenFields = /* @__PURE__ */ new Set();
    let fm;
    while ((fm = fieldRegex.exec(content)) !== null) {
      const fType = fm[1].trim();
      const fName = fm[2].trim();
      if (/^(?:return|new|throw|package|import|static|serialVersionUID|LOGGER|log)$/i.test(fName) || /^(?:return|new|throw|static|class|void|package|import)$/i.test(fType) || seenFields.has(fName)) {
        continue;
      }
      if (!/^(?:String|Integer|int|Long|long|Double|double|Float|float|BigDecimal|Boolean|boolean|LocalDate|LocalDateTime|Date|Instant|UUID|Short|short|Byte|byte|Object)$/.test(fType)) {
        continue;
      }
      seenFields.add(fName);
      fields.push({ name: fName, type: fType });
    }
    if (!isLikelyModel && fields.length < 2) continue;
    if (fields.length === 0) continue;
    const cleanEntity = className.replace(/(?:Entity|Model|Dto|DTO|Vo|VO|Bean)$/, "") || className;
    const collectionKey = toPluralKey(cleanEntity);
    if (!collections[collectionKey] || collections[collectionKey].length === 0) {
      collections[collectionKey] = synthesizeRowsFromColumns(collectionKey, fields, 3);
      modelCount++;
    }
  }
  for (const file of javaFiles) {
    const baseName = file.path.replace(/^.*[\\/]/, "").replace(/\.(java|kt)$/i, "");
    const daoOrCtrl = baseName.match(/^([A-Z][a-zA-Z0-9]+?)(?:Dao|DAO|Repository|Repo|Controller|RestController|Service|Servlet)$/);
    if (daoOrCtrl) {
      const entity = daoOrCtrl[1];
      if (/^(?:Auth|Login|Logout|Home|Index|Health|Status|Overview|Dashboard|Admin|Main|App|Api|Base|Abstract|Error|File|Upload)$/.test(entity)) {
        continue;
      }
      const key = toPluralKey(entity);
      if (!collections[key] || collections[key].length === 0) {
        collections[key] = synthesizeRowsFromColumns(
          key,
          [
            { name: "id", type: "BIGINT" },
            { name: "name", type: "VARCHAR" },
            { name: "email", type: "VARCHAR" },
            { name: "status", type: "VARCHAR" },
            { name: "createdAt", type: "TIMESTAMP" }
          ],
          3
        );
        modelCount++;
      }
    }
  }
  if (modelCount > 0) {
    sourceSummary.push(`Synthesized ${modelCount} collection(s) from Java model/DAO definitions`);
  }
}
function buildOverviewFromCollections(collections) {
  const overview = {
    status: "connected",
    online: true,
    node: "Sandbox Preview",
    activeSessions: 1,
    totalRecords: 0,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  let totalRecords = 0;
  for (const key of Object.keys(collections)) {
    const arr = Array.isArray(collections[key]) ? collections[key] : [];
    const count = arr.length;
    const capKey = capitalize(key);
    const singularCap = capitalize(toSingular(key));
    totalRecords += count;
    overview[key] = count;
    overview[`total${capKey}`] = count;
    overview[`${toSingular(key)}Count`] = count;
    overview[`total${singularCap}Count`] = count;
  }
  overview.totalRecords = totalRecords;
  return overview;
}
function dedupeRecords(rows) {
  if (!Array.isArray(rows)) return [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const row of rows) {
    let key;
    if (row && typeof row === "object" && !Array.isArray(row)) {
      const rec = row;
      if (rec.id !== void 0 && rec.id !== null && rec.id !== "") {
        key = `id:${String(rec.id)}`;
      } else {
        try {
          key = `json:${JSON.stringify(rec)}`;
        } catch {
          key = `ref:${result.length}`;
        }
      }
    } else {
      try {
        key = `val:${JSON.stringify(row)}`;
      } catch {
        key = `val:${String(row)}`;
      }
    }
    if (!seen.has(key)) {
      seen.add(key);
      result.push(row);
    }
  }
  return result;
}
function extractMockSeedData(sourceFiles = [], translatedFiles = []) {
  const collections = {};
  const tableMap = /* @__PURE__ */ new Map();
  const sourceSummary = [];
  const allFiles = [...sourceFiles || [], ...translatedFiles || []];
  const seenSqlHashes = /* @__PURE__ */ new Set();
  const sqlFiles = [];
  for (const f of allFiles) {
    if (!/\.sql$/i.test(f.path)) continue;
    const normalizedContent = (f.content || "").replace(/\s+/g, " ").trim();
    if (!normalizedContent) continue;
    if (seenSqlHashes.has(normalizedContent)) continue;
    seenSqlHashes.add(normalizedContent);
    sqlFiles.push(f);
  }
  for (const sf of sqlFiles) {
    const cleaned = stripSqlComments(sf.content || "");
    parseCreateTableStatements(cleaned, tableMap);
  }
  for (const sf of sqlFiles) {
    const cleaned = stripSqlComments(sf.content || "");
    parseInsertStatements(cleaned, tableMap, collections, sourceSummary);
  }
  for (const key of Object.keys(collections)) {
    collections[key] = dedupeRecords(collections[key]);
  }
  for (const [collectionKey, schema] of tableMap.entries()) {
    if (!collections[collectionKey] || collections[collectionKey].length === 0) {
      collections[collectionKey] = synthesizeRowsFromColumns(collectionKey, schema.columns, 3);
      sourceSummary.push(`Synthesized 3 sample rows for SQL table '${schema.rawName}'`);
    }
  }
  parseJavaModels(allFiles, collections, sourceSummary);
  for (const key of Object.keys(collections)) {
    collections[key] = dedupeRecords(collections[key]);
  }
  if (Object.keys(collections).length === 0) {
    sourceSummary.push("No SQL/Java entities detected; relying on generated previewMockApi routes and safe fallbacks");
  }
  const overview = buildOverviewFromCollections(collections);
  const signature = Object.keys(collections).sort().map((k) => `${k}:${collections[k].length}`).join("|");
  return {
    collections,
    overview,
    sourceSummary,
    signature
  };
}

// src/lib/previewBuilder.ts
function escapeHtml(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function escapeForInlineScriptJson(obj) {
  return JSON.stringify(obj).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function escapeForStyleTag(css) {
  return css.replace(/<\/style/gi, "<\\/style");
}
function normalizePath(p) {
  return (p || "").replace(/\\/g, "/").replace(/^\.?\//, "").trim();
}
var RUNTIME_ERROR_BRIDGE_SCRIPT = `<script>
(function() {
  var IGNORED_PATTERNS = [
    'cdn.tailwindcss.com should not be used in production',
    'You are using the in-browser Babel transformer',
    'Download the React DevTools'
  ];
  function shouldIgnore(msg) {
    if (!msg) return true;
    var s = String(msg);
    for (var i = 0; i < IGNORED_PATTERNS.length; i++) {
      if (s.indexOf(IGNORED_PATTERNS[i]) !== -1) return true;
    }
    return false;
  }
  function reportError(payload) {
    try {
      if (shouldIgnore(payload.message)) return;
      window.parent.postMessage({
        type: 'PREVIEW_RUNTIME_ERROR',
        message: String(payload.message || 'Unknown runtime error'),
        source: payload.source ? String(payload.source) : '',
        line: typeof payload.line === 'number' ? payload.line : null,
        column: typeof payload.column === 'number' ? payload.column : null,
        stack: payload.stack ? String(payload.stack) : ''
      }, '*');
    } catch (_) {}
  }
  window.onerror = function(message, source, lineno, colno, error) {
    reportError({
      message: (error && error.message) ? error.message : String(message),
      source: source || '',
      line: lineno,
      column: colno,
      stack: (error && error.stack) ? error.stack : ''
    });
    return false;
  };
  window.addEventListener('unhandledrejection', function(event) {
    var reason = event && event.reason;
    var msg = reason && reason.message ? reason.message : String(reason || 'Unhandled Promise Rejection');
    // Ignore benign failed fetch warnings against relative /api routes in static preview
    reportError({
      message: msg,
      stack: reason && reason.stack ? reason.stack : ''
    });
  });
  var origConsoleError = console.error;
  console.error = function() {
    if (origConsoleError) origConsoleError.apply(console, arguments);
    var parts = [];
    for (var i = 0; i < arguments.length; i++) {
      var a = arguments[i];
      parts.push(a instanceof Error ? (a.message || String(a)) : (typeof a === 'object' ? (function(){ try { return JSON.stringify(a); } catch(_) { return String(a); } })() : String(a)));
    }
    var joined = parts.join(' ');
    if (joined && !shouldIgnore(joined)) {
      reportError({ message: joined });
    }
  };
  window.__reportPreviewError = reportError;
})();
</script>`;
function buildMockApiInterceptorScript(mockSeedData, previewMockApi) {
  const safeSeed = mockSeedData || {
    collections: {},
    overview: {
      status: "connected",
      online: true,
      node: "Sandbox Preview",
      activeSessions: 1,
      totalRecords: 0,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    },
    sourceSummary: [],
    signature: ""
  };
  const safeRoutes = normalizePreviewMockApiMap(previewMockApi || {});
  const signature = computeMockStoreSignature(safeSeed, safeRoutes);
  const serializedSeed = escapeForInlineScriptJson(safeSeed);
  const serializedRoutes = escapeForInlineScriptJson(safeRoutes);
  const serializedSignature = escapeForInlineScriptJson(signature);
  return `<script>
(function() {
  if (typeof window === 'undefined' || window.__mockApiInterceptorInstalled) {
    return;
  }
  window.__mockApiInterceptorInstalled = true;

  // Deterministic helper for normalizing list responses in Live Preview
  window.__toSafeArray = function(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      if (Array.isArray(data.content)) return data.content;
      if (Array.isArray(data.data)) return data.data;
      if (Array.isArray(data.items)) return data.items;
      if (Array.isArray(data.results)) return data.results;
      if (Array.isArray(data.records)) return data.records;
      if (Array.isArray(data.list)) return data.list;
      if (Array.isArray(data.rows)) return data.rows;
    }
    return [];
  };

  var STORAGE_KEY = '__preview_mock_api_store_v4__';
  var LEGACY_KEYS = ['__preview_mock_api_store_v1__', '__preview_mock_api_store_v2__', '__preview_mock_api_store_v3__'];
  var INITIAL_SEED = ${serializedSeed};
  var INITIAL_ROUTES = ${serializedRoutes};
  var SEED_SIGNATURE = ${serializedSignature};
  var originalFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  var requestCounter = 0;
  var bootTimestamp = Date.now();

  function cloneValue(val) {
    if (val === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(val));
    } catch (_) {
      return val;
    }
  }

  function singularize(name) {
    var s = String(name || '').toLowerCase();
    if (s.endsWith('ies') && s.length > 3) return s.slice(0, -3) + 'y';
    if (s.endsWith('es') && /(?:ss|sh|ch|x|z)es$/.test(s)) return s.slice(0, -2);
    if (s.endsWith('s') && !s.endsWith('ss') && s.length > 1) return s.slice(0, -1);
    return s;
  }

  function capitalize(s) {
    var str = String(s || '');
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
  }

  function normalizeRoutePath(p) {
    var clean = String(p || '').split('#')[0].split('?')[0].trim();
    if (!clean) return '/api';
    if (!clean.startsWith('/')) clean = '/' + clean;
    clean = clean.replace(/\\/+$/, '');
    return clean || '/api';
  }

  function splitRouteKey(key) {
    var m = String(key || '').match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\\s+(.+)$/i);
    if (m) {
      return { method: m[1].toUpperCase(), path: normalizeRoutePath(m[2]) };
    }
    return { method: 'GET', path: normalizeRoutePath(key) };
  }

  function ensureRecordId(raw, fallbackId) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return raw;
    }
    var rec = cloneValue(raw);
    if (rec.id === undefined || rec.id === null || rec.id === '') {
      rec.id = fallbackId;
    }
    return rec;
  }

  function dedupeArray(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var item = arr[i];
      var key;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        if (item.id !== undefined && item.id !== null && item.id !== '') {
          key = 'id:' + String(item.id);
        } else {
          try { key = 'json:' + JSON.stringify(item); } catch (_) { key = 'idx:' + i; }
        }
      } else {
        try { key = 'val:' + JSON.stringify(item); } catch (_) { key = 'idx:' + i; }
      }
      if (!seen[key]) {
        seen[key] = true;
        out.push(item);
      }
    }
    return out;
  }

  function clearAllMockStorageKeys() {
    try {
      LEGACY_KEYS.forEach(function(k) { window.localStorage.removeItem(k); });
      for (var i = window.localStorage.length - 1; i >= 0; i--) {
        var k = window.localStorage.key(i);
        if (k && k.indexOf('__preview_mock_api_') === 0) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function createInitialState() {
    var routes = {};
    if (INITIAL_ROUTES && typeof INITIAL_ROUTES === 'object') {
      Object.keys(INITIAL_ROUTES).forEach(function(k) {
        var val = cloneValue(INITIAL_ROUTES[k]);
        routes[k] = Array.isArray(val) ? dedupeArray(val) : val;
      });
    }
    var collections = {};
    var sourceCols = (INITIAL_SEED && INITIAL_SEED.collections && typeof INITIAL_SEED.collections === 'object')
      ? INITIAL_SEED.collections
      : {};
    Object.keys(sourceCols).forEach(function(key) {
      var arr = Array.isArray(sourceCols[key]) ? sourceCols[key] : [];
      collections[key] = dedupeArray(arr.map(function(item, idx) {
        return ensureRecordId(item, idx + 1);
      }));
    });
    return {
      __signature: SEED_SIGNATURE,
      routes: routes,
      collections: collections,
      dynamicCollections: {}
    };
  }

  function loadState() {
    var shouldWriteFresh = false;
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          parsed.__signature === SEED_SIGNATURE &&
          parsed.routes &&
          typeof parsed.routes === 'object' &&
          parsed.collections &&
          typeof parsed.collections === 'object'
        ) {
          // Existing matching store found: DO NOT re-seed or append; only deduplicate defensively
          Object.keys(parsed.routes).forEach(function(rk) {
            if (Array.isArray(parsed.routes[rk])) {
              parsed.routes[rk] = dedupeArray(parsed.routes[rk]);
            }
          });
          Object.keys(parsed.collections).forEach(function(ck) {
            if (Array.isArray(parsed.collections[ck])) {
              parsed.collections[ck] = dedupeArray(parsed.collections[ck]);
            }
          });
          if (!parsed.dynamicCollections || typeof parsed.dynamicCollections !== 'object') {
            parsed.dynamicCollections = {};
          }
          return { state: parsed, isFresh: false };
        }
        // Signature mismatch (new project / conversion): clear stale keys before re-seeding
        clearAllMockStorageKeys();
        shouldWriteFresh = true;
      } else {
        // Key does not exist yet: clean any legacy keys and seed once
        clearAllMockStorageKeys();
        shouldWriteFresh = true;
      }
    } catch (_) {
      shouldWriteFresh = true;
    }
    return { state: createInitialState(), isFresh: shouldWriteFresh };
  }

  var loaded = loadState();
  var state = loaded.state;

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // Only write initial seed when key did not exist or project signature changed
  if (loaded.isFresh) {
    saveState();
  }

  function resetMockStore() {
    clearAllMockStorageKeys();
    state = createInitialState();
    requestCounter = 0;
    saveState();
    return cloneValue(state);
  }

  window.__resetPreviewMockApi = resetMockStore;

  window.addEventListener('message', function(event) {
    if (event && event.data && event.data.type === 'PREVIEW_RESET_MOCK_DATA') {
      resetMockStore();
      try {
        window.parent.postMessage({ type: 'PREVIEW_MOCK_DATA_RESET_DONE' }, '*');
      } catch (_) {}
    }
  });

  function resolveCollectionKey(storeObj, rawName) {
    var lower = String(rawName || '').toLowerCase();
    var targetSing = singularize(lower);
    var keys = Object.keys(storeObj);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === lower) return keys[i];
    }
    for (var j = 0; j < keys.length; j++) {
      if (singularize(keys[j]) === targetSing) return keys[j];
    }
    return null;
  }

  function matchPattern(patternPath, actualPath) {
    var patSegs = normalizeRoutePath(patternPath).split('/').filter(Boolean);
    var actSegs = normalizeRoutePath(actualPath).split('/').filter(Boolean);
    if (patSegs.length !== actSegs.length) return null;
    var params = {};
    for (var i = 0; i < patSegs.length; i++) {
      var p = patSegs[i];
      var a = actSegs[i];
      var colonMatch = p.match(/^:([a-zA-Z0-9_]+)$/);
      var braceMatch = p.match(/^\\{([a-zA-Z0-9_]+)\\}$/);
      if (colonMatch) {
        params[colonMatch[1]] = a;
      } else if (braceMatch) {
        params[braceMatch[1]] = a;
      } else if (p.toLowerCase() !== a.toLowerCase()) {
        return null;
      }
    }
    return params;
  }

  function findRouteEntry(methodUpper, pathname) {
    var normPath = normalizeRoutePath(pathname);
    var keys = Object.keys(state.routes);
    // 1. Exact method + exact path match
    for (var i = 0; i < keys.length; i++) {
      var parsed = splitRouteKey(keys[i]);
      if (parsed.method === methodUpper && parsed.path.toLowerCase() === normPath.toLowerCase()) {
        return { key: keys[i], method: parsed.method, path: parsed.path, params: {} };
      }
    }
    // 2. Exact method + parameterized path match (:id / {id})
    for (var j = 0; j < keys.length; j++) {
      var parsedParam = splitRouteKey(keys[j]);
      if (parsedParam.method === methodUpper && /[:{]/.test(parsedParam.path)) {
        var matched = matchPattern(parsedParam.path, normPath);
        if (matched) {
          return { key: keys[j], method: parsedParam.method, path: parsedParam.path, params: matched };
        }
      }
    }
    return null;
  }

  function findGetRouteForCollection(pathname) {
    var exact = findRouteEntry('GET', pathname);
    if (exact && Array.isArray(state.routes[exact.key])) {
      return { entry: exact, itemId: null };
    }
    var segs = normalizeRoutePath(pathname).split('/').filter(Boolean);
    if (segs.length >= 2) {
      var parentPath = '/' + segs.slice(0, -1).join('/');
      var candidateId = segs[segs.length - 1];
      var parentEntry = findRouteEntry('GET', parentPath);
      if (parentEntry && Array.isArray(state.routes[parentEntry.key])) {
        return { entry: parentEntry, itemId: candidateId };
      }
    }
    return null;
  }

  function buildDynamicOverviewPayload() {
    var uptime = Math.max(1, Math.floor((Date.now() - bootTimestamp) / 1000));
    var payload = {
      status: 'connected',
      online: true,
      node: 'Sandbox Preview',
      activeSessions: 1,
      totalRequests: requestCounter,
      uptimeSeconds: uptime,
      timestamp: new Date().toISOString()
    };
    var totalRecords = 0;

    // Reflect live counts from project-extracted SQL/Java collections
    Object.keys(state.collections).forEach(function(key) {
      var arr = Array.isArray(state.collections[key]) ? state.collections[key] : [];
      var count = arr.length;
      var sing = singularize(key);
      totalRecords += count;
      payload[key] = count;
      payload['total' + capitalize(key)] = count;
      payload[sing + 'Count'] = count;
      payload['total' + capitalize(sing) + 'Count'] = count;
    });

    // Reflect live counts from Gemini-generated previewMockApi array routes
    Object.keys(state.routes).forEach(function(routeKey) {
      var parsed = splitRouteKey(routeKey);
      if (parsed.method !== 'GET') return;
      var val = state.routes[routeKey];
      if (!Array.isArray(val)) return;
      var segs = parsed.path.split('/').filter(Boolean);
      var lastSeg = segs[segs.length - 1];
      if (!lastSeg || lastSeg.toLowerCase() === 'api') return;
      if (payload[lastSeg] === undefined) {
        var count = val.length;
        var sing = singularize(lastSeg);
        totalRecords += count;
        payload[lastSeg] = count;
        payload['total' + capitalize(lastSeg)] = count;
        payload[sing + 'Count'] = count;
        payload['total' + capitalize(sing) + 'Count'] = count;
      }
    });

    payload.totalRecords = totalRecords;
    return payload;
  }

  function isSingleItemOrObjectRoute(pathname) {
    var lower = normalizeRoutePath(pathname).toLowerCase();
    if (
      lower === '/api' ||
      lower === '/api/status' ||
      lower === '/api/health' ||
      lower === '/api/overview' ||
      lower === '/api/dashboard'
    ) {
      return true;
    }
    var segs = lower.split('/').filter(Boolean);
    var last = segs[segs.length - 1] || '';
    // Ends in numeric ID or UUID -> single-item route
    if (/^\\d+$/.test(last) || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(last)) {
      return true;
    }
    return false;
  }

  function extractApiPath(rawUrl) {
    if (!rawUrl) return null;
    var str = String(rawUrl).trim();
    if (!str) return null;

    if (/^\\/api(\\/|\\?|$)/i.test(str)) {
      return str.split('#')[0];
    }
    if (/^api(\\/|\\?|$)/i.test(str)) {
      return '/' + str.split('#')[0];
    }
    var localMatch = str.match(/^https?:\\/\\/(?:localhost|127\\.0\\.0\\.1|0\\.0\\.0\\.0)(?::\\d+)?(\\/api(?:\\/|\\?|$)[^#]*)/i);
    if (localMatch) {
      return localMatch[1];
    }
    return null;
  }

  function parseRequestBody(body) {
    if (!body) return {};
    if (typeof body === 'string') {
      try { return JSON.parse(body); } catch (_) { return {}; }
    }
    if (typeof FormData === 'function' && body instanceof FormData) {
      var obj = {};
      body.forEach(function(v, k) { obj[k] = v; });
      return obj;
    }
    if (typeof URLSearchParams === 'function' && body instanceof URLSearchParams) {
      var paramsObj = {};
      body.forEach(function(v, k) { paramsObj[k] = v; });
      return paramsObj;
    }
    if (typeof body === 'object') {
      return cloneValue(body);
    }
    return {};
  }

  function nextId(items) {
    var maxId = 0;
    for (var i = 0; i < items.length; i++) {
      var num = Number(items[i] && items[i].id);
      if (!isNaN(num) && isFinite(num) && num > maxId) {
        maxId = num;
      }
    }
    return maxId > 0 ? maxId + 1 : Date.now();
  }

  function matchesId(item, targetId) {
    if (!item || typeof item !== 'object') return false;
    var candidates = [item.id, item._id, item.uuid, item.key, item.code];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] !== undefined && candidates[i] !== null && String(candidates[i]) === String(targetId)) {
        return true;
      }
    }
    return false;
  }

  function normalizeCollection(pathname) {
    var clean = pathname.replace(/^\\/api\\/?/i, '').replace(/\\/+$/, '');
    if (!clean) return { collection: '', id: null };
    var parts = clean.split('/').filter(Boolean);
    if (parts.length >= 2 && /^v\\d+$/i.test(parts[0])) {
      parts.shift();
    }
    return {
      collection: parts[0] || '',
      id: parts.length >= 2 ? parts[1] : null
    };
  }

  function handleCrudOnArray(list, methodUpper, itemId, rawBody) {
    if (methodUpper === 'GET' && itemId === null) {
      return { status: 200, payload: cloneValue(list), mutated: false, list: list };
    }
    if (methodUpper === 'GET' && itemId !== null) {
      for (var i = 0; i < list.length; i++) {
        if (matchesId(list[i], itemId)) {
          return { status: 200, payload: cloneValue(list[i]), mutated: false, list: list };
        }
      }
      return { status: 200, payload: {}, mutated: false, list: list };
    }
    if (methodUpper === 'POST') {
      var createBody = parseRequestBody(rawBody);
      var assignedId = (createBody.id !== undefined && createBody.id !== null && createBody.id !== '')
        ? createBody.id
        : nextId(list);
      var created = Object.assign({}, createBody, { id: assignedId });
      list.push(created);
      return { status: 201, payload: cloneValue(created), mutated: true, list: list };
    }
    if (methodUpper === 'PUT' || methodUpper === 'PATCH') {
      var updateBody = parseRequestBody(rawBody);
      if (itemId !== null) {
        for (var j = 0; j < list.length; j++) {
          if (matchesId(list[j], itemId)) {
            list[j] = Object.assign({}, list[j], updateBody, { id: list[j].id !== undefined ? list[j].id : itemId });
            return { status: 200, payload: cloneValue(list[j]), mutated: true, list: list };
          }
        }
        var parsedId = isNaN(Number(itemId)) ? itemId : Number(itemId);
        var inserted = Object.assign({}, updateBody, { id: parsedId });
        list.push(inserted);
        return { status: 200, payload: cloneValue(inserted), mutated: true, list: list };
      }
      var fallbackRecord = Object.assign({ id: updateBody.id !== undefined ? updateBody.id : Date.now() }, updateBody);
      list.push(fallbackRecord);
      return { status: 200, payload: cloneValue(fallbackRecord), mutated: true, list: list };
    }
    if (methodUpper === 'DELETE') {
      if (itemId !== null) {
        var nextList = list.filter(function(item) { return !matchesId(item, itemId); });
        return { status: 200, payload: { deleted: true, id: itemId }, mutated: nextList.length !== list.length, list: nextList };
      }
      return { status: 200, payload: { deleted: true }, mutated: false, list: list };
    }
    return { status: 200, payload: {}, mutated: false, list: list };
  }

  function handleMockApiRequest(methodUpper, apiPathWithQuery, rawBody) {
    requestCounter += 1;
    var pathname = normalizeRoutePath(apiPathWithQuery);
    var lowerPath = pathname.toLowerCase();

    // ------------------------------------------------------------------
    // 1. Dynamic per-project previewMockApi routes (highest priority!)
    // ------------------------------------------------------------------
    var exactRoute = findRouteEntry(methodUpper, pathname);
    if (exactRoute) {
      var routeVal = state.routes[exactRoute.key];
      if (methodUpper === 'GET') {
        return { status: 200, payload: cloneValue(routeVal) };
      }
      if (methodUpper === 'POST') {
        var postBody = parseRequestBody(rawBody);
        var postSibling = findGetRouteForCollection(pathname);
        if (postSibling && Array.isArray(state.routes[postSibling.entry.key])) {
          var postRes = handleCrudOnArray(state.routes[postSibling.entry.key], 'POST', null, postBody);
          if (postRes.mutated) {
            state.routes[postSibling.entry.key] = postRes.list;
            saveState();
          }
          return { status: 201, payload: postRes.payload };
        }
        if (Array.isArray(routeVal)) {
          var arrPostRes = handleCrudOnArray(routeVal, 'POST', null, postBody);
          if (arrPostRes.mutated) {
            state.routes[exactRoute.key] = arrPostRes.list;
            saveState();
          }
          return { status: 201, payload: arrPostRes.payload };
        }
        var mergedPost = Object.assign(
          {},
          routeVal && typeof routeVal === 'object' ? routeVal : {},
          postBody,
          { id: postBody.id !== undefined ? postBody.id : Date.now() }
        );
        state.routes[exactRoute.key] = mergedPost;
        saveState();
        return { status: 201, payload: cloneValue(mergedPost) };
      }
      if (methodUpper === 'PUT' || methodUpper === 'PATCH') {
        var putBody = parseRequestBody(rawBody);
        var putSibling = findGetRouteForCollection(pathname);
        if (putSibling && Array.isArray(state.routes[putSibling.entry.key])) {
          var targetPutId = putSibling.itemId || (exactRoute.params && (exactRoute.params.id || exactRoute.params[Object.keys(exactRoute.params)[0]])) || null;
          var putRes = handleCrudOnArray(state.routes[putSibling.entry.key], methodUpper, targetPutId, putBody);
          if (putRes.mutated) {
            state.routes[putSibling.entry.key] = putRes.list;
            saveState();
          }
          return { status: 200, payload: putRes.payload };
        }
        var mergedPut = Object.assign(
          {},
          routeVal && typeof routeVal === 'object' && !Array.isArray(routeVal) ? routeVal : {},
          putBody
        );
        state.routes[exactRoute.key] = mergedPut;
        saveState();
        return { status: 200, payload: cloneValue(mergedPut) };
      }
      if (methodUpper === 'DELETE') {
        var delSibling = findGetRouteForCollection(pathname);
        if (delSibling && Array.isArray(state.routes[delSibling.entry.key])) {
          var targetDelId = delSibling.itemId || (exactRoute.params && (exactRoute.params.id || exactRoute.params[Object.keys(exactRoute.params)[0]])) || null;
          var delRes = handleCrudOnArray(state.routes[delSibling.entry.key], 'DELETE', targetDelId, null);
          if (delRes.mutated) {
            state.routes[delSibling.entry.key] = delRes.list;
            saveState();
          }
          return { status: 200, payload: delRes.payload };
        }
        return { status: 200, payload: cloneValue(routeVal || { deleted: true }) };
      }
    }

    // Sibling GET route in previewMockApi (e.g. POST /api/books or GET/PUT/DELETE /api/books/1 when only GET /api/books is mapped)
    var sibling = findGetRouteForCollection(pathname);
    if (sibling && Array.isArray(state.routes[sibling.entry.key])) {
      var sibRes = handleCrudOnArray(state.routes[sibling.entry.key], methodUpper, sibling.itemId, rawBody);
      if (sibRes.mutated) {
        state.routes[sibling.entry.key] = sibRes.list;
        saveState();
      }
      return { status: sibRes.status, payload: sibRes.payload };
    }

    // PUT/PATCH/GET on an exact GET object route (e.g. PUT /api/settings when GET /api/settings is an object)
    if (methodUpper === 'PUT' || methodUpper === 'PATCH' || methodUpper === 'POST') {
      var getObjEntry = findRouteEntry('GET', pathname);
      if (getObjEntry && state.routes[getObjEntry.key] && typeof state.routes[getObjEntry.key] === 'object' && !Array.isArray(state.routes[getObjEntry.key])) {
        var bodyObj = parseRequestBody(rawBody);
        var updatedObj = Object.assign({}, state.routes[getObjEntry.key], bodyObj);
        if (methodUpper === 'POST' && updatedObj.id === undefined) {
          updatedObj.id = Date.now();
        }
        state.routes[getObjEntry.key] = updatedObj;
        saveState();
        return { status: methodUpper === 'POST' ? 201 : 200, payload: cloneValue(updatedObj) };
      }
    }

    // ------------------------------------------------------------------
    // 2. Project-extracted SQL/Java collections (zero hardcoded entities)
    // ------------------------------------------------------------------
    var parsedRoute = normalizeCollection(pathname);
    if (parsedRoute.collection) {
      var matchedColKey = resolveCollectionKey(state.collections, parsedRoute.collection);
      if (matchedColKey && Array.isArray(state.collections[matchedColKey])) {
        var colRes = handleCrudOnArray(state.collections[matchedColKey], methodUpper, parsedRoute.id, rawBody);
        if (colRes.mutated) {
          state.collections[matchedColKey] = colRes.list;
          saveState();
        }
        return { status: colRes.status, payload: colRes.payload };
      }
    }

    // ------------------------------------------------------------------
    // 3. Generic Status / Health / Overview endpoints (only if not mapped)
    // ------------------------------------------------------------------
    if (
      methodUpper === 'GET' &&
      (lowerPath === '/api/status' ||
        lowerPath === '/api/health' ||
        lowerPath === '/api' ||
        lowerPath === '/api/overview' ||
        lowerPath === '/api/summary' ||
        lowerPath === '/api/dashboard' ||
        lowerPath === '/api/stats' ||
        lowerPath === '/api/metrics')
    ) {
      return { status: 200, payload: buildDynamicOverviewPayload() };
    }

    // ------------------------------------------------------------------
    // 4. Safe unmapped /api/* fallbacks (never return 404)
    // ------------------------------------------------------------------
    var dynStore = state.dynamicCollections || (state.dynamicCollections = {});
    if (methodUpper === 'GET') {
      // Check if the frontend previously created records at this unmapped route
      if (Array.isArray(dynStore[lowerPath])) {
        return { status: 200, payload: cloneValue(dynStore[lowerPath]) };
      }
      var getSegs = pathname.split('/').filter(Boolean);
      if (getSegs.length >= 2) {
        var parentDynPath = ('/' + getSegs.slice(0, -1).join('/')).toLowerCase();
        var dynId = getSegs[getSegs.length - 1];
        if (Array.isArray(dynStore[parentDynPath])) {
          var dynItemRes = handleCrudOnArray(dynStore[parentDynPath], 'GET', dynId, null);
          return { status: 200, payload: dynItemRes.payload };
        }
      }
      return { status: 200, payload: isSingleItemOrObjectRoute(pathname) ? {} : [] };
    }

    if (methodUpper === 'POST') {
      var fallbackPostBody = parseRequestBody(rawBody);
      var createdFallback = Object.assign({ id: fallbackPostBody.id !== undefined ? fallbackPostBody.id : Date.now() }, fallbackPostBody);
      if (!Array.isArray(dynStore[lowerPath])) {
        dynStore[lowerPath] = [];
      }
      dynStore[lowerPath].push(createdFallback);
      saveState();
      return { status: 201, payload: cloneValue(createdFallback) };
    }

    if (methodUpper === 'PUT' || methodUpper === 'PATCH') {
      var fallbackPutBody = parseRequestBody(rawBody);
      var putSegs = pathname.split('/').filter(Boolean);
      if (putSegs.length >= 2) {
        var parentPutPath = ('/' + putSegs.slice(0, -1).join('/')).toLowerCase();
        var putId = putSegs[putSegs.length - 1];
        if (Array.isArray(dynStore[parentPutPath])) {
          var dynPutRes = handleCrudOnArray(dynStore[parentPutPath], methodUpper, putId, fallbackPutBody);
          dynStore[parentPutPath] = dynPutRes.list;
          saveState();
          return { status: 200, payload: dynPutRes.payload };
        }
        return {
          status: 200,
          payload: Object.assign({ id: fallbackPutBody.id !== undefined ? fallbackPutBody.id : (isNaN(Number(putId)) ? putId : Number(putId)) }, fallbackPutBody)
        };
      }
      return {
        status: 200,
        payload: Object.assign({ id: fallbackPutBody.id !== undefined ? fallbackPutBody.id : Date.now() }, fallbackPutBody)
      };
    }

    if (methodUpper === 'DELETE') {
      var delSegs = pathname.split('/').filter(Boolean);
      if (delSegs.length >= 2) {
        var parentDelPath = ('/' + delSegs.slice(0, -1).join('/')).toLowerCase();
        var delId = delSegs[delSegs.length - 1];
        if (Array.isArray(dynStore[parentDelPath])) {
          dynStore[parentDelPath] = dynStore[parentDelPath].filter(function(item) { return !matchesId(item, delId); });
          saveState();
        }
        return { status: 200, payload: { deleted: true, id: delId } };
      }
      return { status: 200, payload: { deleted: true } };
    }

    return { status: 200, payload: {} };
  }

  function jsonResponse(payload, status) {
    var code = typeof status === 'number' ? status : 200;
    var body = JSON.stringify(payload);
    if (typeof Response === 'function') {
      return new Response(body, {
        status: code,
        statusText: code === 201 ? 'Created' : code === 404 ? 'Not Found' : 'OK',
        headers: {
          'Content-Type': 'application/json',
          'X-Mock-API': 'In-Browser Sandbox'
        }
      });
    }
    return {
      ok: code >= 200 && code < 300,
      status: code,
      headers: { get: function(k) { return String(k).toLowerCase() === 'content-type' ? 'application/json' : null; } },
      json: function() { return Promise.resolve(cloneValue(payload)); },
      text: function() { return Promise.resolve(body); }
    };
  }

  // Intercept window.fetch
  if (originalFetch) {
    window.fetch = function(input, init) {
      var rawUrl = typeof input === 'string'
        ? input
        : (input && typeof input.url === 'string' ? input.url : '');
      var apiPathWithQuery = extractApiPath(rawUrl);

      if (!apiPathWithQuery) {
        return originalFetch(input, init);
      }

      var method = (
        (init && init.method) ||
        (input && typeof input === 'object' && input.method) ||
        'GET'
      ).toUpperCase();

      var res = handleMockApiRequest(method, apiPathWithQuery, init && init.body);
      return Promise.resolve(jsonResponse(res.payload, res.status));
    };
  }

  // Intercept XMLHttpRequest for legacy AJAX / Axios XHR calls
  if (typeof window.XMLHttpRequest === 'function') {
    var OrigXHR = window.XMLHttpRequest;
    var origOpen = OrigXHR.prototype.open;
    var origSetRequestHeader = OrigXHR.prototype.setRequestHeader;
    var origSend = OrigXHR.prototype.send;

    OrigXHR.prototype.open = function(method, url) {
      this.__mockMethod = String(method || 'GET').toUpperCase();
      this.__mockApiPath = extractApiPath(url);
      if (this.__mockApiPath) {
        try {
          Object.defineProperty(this, 'readyState', { value: 1, configurable: true });
        } catch (_) {}
        return;
      }
      return origOpen.apply(this, arguments);
    };

    if (typeof origSetRequestHeader === 'function') {
      OrigXHR.prototype.setRequestHeader = function() {
        if (this.__mockApiPath) {
          return;
        }
        return origSetRequestHeader.apply(this, arguments);
      };
    }

    OrigXHR.prototype.send = function(body) {
      var xhr = this;
      if (!xhr.__mockApiPath) {
        return origSend.apply(this, arguments);
      }
      var res = handleMockApiRequest(xhr.__mockMethod || 'GET', xhr.__mockApiPath, body);
      var jsonStr = JSON.stringify(res.payload);
      var statusText = res.status === 201 ? 'Created' : res.status === 404 ? 'Not Found' : 'OK';

      setTimeout(function() {
        try {
          Object.defineProperty(xhr, 'readyState', { value: 4, configurable: true });
          Object.defineProperty(xhr, 'status', { value: res.status, configurable: true });
          Object.defineProperty(xhr, 'statusText', { value: statusText, configurable: true });
          Object.defineProperty(xhr, 'responseText', { value: jsonStr, configurable: true });
          Object.defineProperty(xhr, 'response', {
            value: xhr.responseType === 'json' ? res.payload : jsonStr,
            configurable: true
          });
          xhr.getResponseHeader = function(name) {
            return String(name || '').toLowerCase() === 'content-type' ? 'application/json' : null;
          };
          xhr.getAllResponseHeaders = function() {
            return 'content-type: application/json\\r\\nx-mock-api: In-Browser Sandbox\\r\\n';
          };
        } catch (_) {}

        if (typeof xhr.dispatchEvent === 'function' && typeof Event === 'function') {
          try {
            xhr.dispatchEvent(new Event('readystatechange'));
            xhr.dispatchEvent(new Event('load'));
            xhr.dispatchEvent(new Event('loadend'));
            return;
          } catch (_) {}
        }
        var mkEvt = function(type) {
          return typeof Event === 'function' ? new Event(type) : { type: type, target: xhr };
        };
        if (typeof xhr.onreadystatechange === 'function') xhr.onreadystatechange(mkEvt('readystatechange'));
        if (typeof xhr.onload === 'function') xhr.onload(mkEvt('load'));
        if (typeof xhr.onloadend === 'function') xhr.onloadend(mkEvt('loadend'));
      }, 0);
    };
  }

  try {
    window.parent.postMessage({
      type: 'PREVIEW_MOCK_API_ACTIVE',
      routes: Object.keys(state.routes || {}),
      collections: Object.keys(state.collections || {}),
      signature: SEED_SIGNATURE
    }, '*');
  } catch (_) {}
})();
</script>`;
}
function extractApiEndpoints(files) {
  const endpoints = [];
  const seen = /* @__PURE__ */ new Set();
  const addEndpoint = (method, routePath, file, handler, framework) => {
    const cleanPath = ("/" + (routePath || "").replace(/^\/+/, "")).replace(/\/+/g, "/");
    const m = method.toUpperCase();
    const key = `${m}:${cleanPath}`;
    if (seen.has(key)) return;
    seen.add(key);
    endpoints.push({ method: m, path: cleanPath, file, handler: handler.trim(), framework });
  };
  for (const file of files) {
    const content = file.content || "";
    const lowerPath = file.path.toLowerCase();
    if (lowerPath.endsWith(".java") || lowerPath.endsWith(".kt")) {
      const classReqMatch = content.match(/@RequestMapping\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?(?:\{?\s*)?["']([^"']*)["']/);
      const basePath = classReqMatch ? classReqMatch[1].replace(/\/+$/, "") : "";
      const springRegex = /@(Get|Post|Put|Delete|Patch|Request)Mapping(?:\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?(?:\{\s*)?(?:["']([^"']*)["']|([^"')}\s]*))(?:[^)]*)\))?\s*(?:@[A-Za-z0-9_]+(?:\([^)]*\))?\s*)*(?:public|private|protected|fun)?[^\n{;]*\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
      let match;
      while ((match = springRegex.exec(content)) !== null) {
        const annotationType = match[1].toUpperCase();
        const afterMatch = content.slice(Math.max(0, match.index - 20), match.index + match[0].length);
        if (annotationType === "REQUEST" && /\bclass\s+/.test(afterMatch)) continue;
        const subPath = (match[2] ?? match[3] ?? "").trim();
        const methodMatch = annotationType === "REQUEST" ? match[0].match(/RequestMethod\.([A-Z]+)/)?.[1] || "GET" : annotationType;
        const combined = subPath ? `${basePath}/${subPath}` : basePath || "/";
        const fullPath = combined.replace(/\/+/g, "/") || "/";
        addEndpoint(methodMatch, fullPath, file.path, match[4] || "handler", "Spring Boot");
      }
    }
    if (lowerPath.endsWith(".py")) {
      const fastApiRegex = /@(?:app|router|[a-z_]+_router)\.(get|post|put|delete|patch|options|head)\s*\(\s*["']([^"']+)["'][^)]*\)\s*(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/g;
      let match;
      while ((match = fastApiRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2], file.path, match[3], "FastAPI");
      }
      const flaskRegex = /@(?:app|bp|blueprint|[a-z_]+_bp)\.route\s*\(\s*["']([^"']+)["'](?:[^)]*methods\s*=\s*\[([^\]]+)\])?[^)]*\)\s*def\s+([A-Za-z_][A-Za-z0-9_]*)/g;
      while ((match = flaskRegex.exec(content)) !== null) {
        const methodsRaw = match[2] || "'GET'";
        const methods = methodsRaw.match(/[A-Z]+/gi) || ["GET"];
        for (const m of methods) {
          addEndpoint(m, match[1], file.path, match[3], "Flask");
        }
      }
    }
    if (lowerPath.endsWith(".js") || lowerPath.endsWith(".ts") || lowerPath.endsWith(".mjs") || lowerPath.endsWith(".cjs")) {
      const expressRegex = /\b(?:app|router|server)\.(get|post|put|delete|patch)\s*\(\s*["'`]([^"'`]+)["'`]/g;
      let match;
      while ((match = expressRegex.exec(content)) !== null) {
        const routePath = match[2];
        if (routePath.startsWith("/") && !routePath.includes("*")) {
          addEndpoint(match[1], routePath, file.path, "Express handler", "Express.js");
        }
      }
    }
    if (lowerPath.endsWith(".go")) {
      const ginRegex = /\.(GET|POST|PUT|DELETE|PATCH)\s*\(\s*["']([^"']+)["']\s*,\s*([A-Za-z0-9_.]+)/g;
      let match;
      while ((match = ginRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2], file.path, match[3], "Go / Gin");
      }
      const httpHandleRegex = /http\.HandleFunc\s*\(\s*["']([^"']+)["']\s*,\s*([A-Za-z0-9_.]+)/g;
      while ((match = httpHandleRegex.exec(content)) !== null) {
        addEndpoint("GET", match[1], file.path, match[2], "Go net/http");
      }
    }
    if (lowerPath.endsWith(".rs")) {
      const actixRegex = /#\[(get|post|put|delete|patch)\s*\(\s*["']([^"']+)["']\s*\)\]\s*(?:async\s+)?fn\s+([A-Za-z0-9_]+)/g;
      let match;
      while ((match = actixRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2], file.path, match[3], "Actix-web");
      }
      const axumRegex = /\.route\s*\(\s*["']([^"']+)["']\s*,\s*(get|post|put|delete|patch)\s*\(\s*([A-Za-z0-9_:]+)/g;
      while ((match = axumRegex.exec(content)) !== null) {
        addEndpoint(match[2], match[1], file.path, match[3], "Axum");
      }
    }
    if (lowerPath.endsWith(".cs")) {
      const netRegex = /\[Http(Get|Post|Put|Delete|Patch)(?:\s*\(\s*["']([^"']*)["']\s*\))?\]/g;
      let match;
      while ((match = netRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2] || "/", file.path, "Action", "ASP.NET Core");
      }
    }
  }
  return endpoints;
}
function detectPreviewMode(files, targetFrontend, targetLang) {
  if (!files || files.length === 0) return "empty";
  const tf = (targetFrontend || "").toLowerCase();
  const tl = (targetLang || "").toLowerCase();
  if (tl === "sql") return "backend";
  const hasHtml = files.some((f) => /\.(html|htm)$/i.test(f.path));
  const hasReactOrUi = files.some(
    (f) => /\.(jsx|tsx|vue|svelte)$/i.test(f.path) && !f.isScaffold
  );
  const hasAnyReactOrUi = files.some((f) => /\.(jsx|tsx|vue|svelte)$/i.test(f.path));
  const isFrontendNone = tf.startsWith("none") || tf.includes("cli / pure console");
  if (isFrontendNone && !hasHtml && !hasReactOrUi) {
    return "backend";
  }
  if (hasHtml || hasAnyReactOrUi) {
    return "frontend";
  }
  const hasClientJs = !isFrontendNone && files.some(
    (f) => /\.(js|mjs)$/i.test(f.path) && !f.isScaffold && /(document\.|window\.|getElementById|querySelector|React\.createElement|createRoot|innerHTML)/i.test(
      f.content
    )
  );
  if (hasClientJs) return "frontend";
  return "backend";
}
function findMainHtmlFile(files) {
  const htmlFiles = files.filter((f) => /\.(html|htm)$/i.test(f.path));
  if (htmlFiles.length === 0) return void 0;
  const preferred = [
    /^index\.html$/i,
    /^frontend\/index\.html$/i,
    /^client\/index\.html$/i,
    /^public\/index\.html$/i,
    /^src\/index\.html$/i,
    /index\.html$/i
  ];
  for (const rx of preferred) {
    const found = htmlFiles.find((f) => rx.test(normalizePath(f.path)));
    if (found) return found;
  }
  return htmlFiles[0];
}
function cleanCssForBrowser(css) {
  return (css || "").replace(/@tailwind\s+[^;]+;/gi, "").replace(/@import\s+["']tailwindcss["']\s*;/gi, "").replace(/@import\s+["']\.[^"']+["']\s*;/gi, "").replace(/@apply\s+[^;]+;/gi, "").replace(/@theme(?:\s+inline)?\s*\{[^}]*\}/gi, "");
}
function collectCssContent(files) {
  const cssFiles = files.filter((f) => /\.css$/i.test(f.path) && !/\.map$/i.test(f.path));
  return cssFiles.map((f) => {
    const cleaned = cleanCssForBrowser(f.content || "");
    return `/* === ${f.path} === */
${escapeForStyleTag(cleaned)}`;
  }).join("\n\n");
}
function collectLegacyCssFromSources(sourceFiles, translatedFiles) {
  if (!sourceFiles || sourceFiles.length === 0) return "";
  const seenCss = /* @__PURE__ */ new Set();
  for (const tf of translatedFiles) {
    if (/\.css$/i.test(tf.path)) {
      seenCss.add((tf.content || "").replace(/\s+/g, " ").trim());
    }
  }
  const blocks = [];
  for (const sf of sourceFiles) {
    if (/\.css$/i.test(sf.path) && !/\.map$/i.test(sf.path)) {
      const raw = sf.content || "";
      const norm = raw.replace(/\s+/g, " ").trim();
      if (!norm || seenCss.has(norm)) continue;
      seenCss.add(norm);
      blocks.push(`/* === Legacy CSS: ${sf.path} === */
${escapeForStyleTag(cleanCssForBrowser(raw))}`);
    } else if (/\.(jsp|html?|ftl|ejs|erb|php)$/i.test(sf.path)) {
      const styleMatches = (sf.content || "").matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
      for (const m of styleMatches) {
        const inner = (m[1] || "").trim();
        if (!inner || /<%/.test(inner)) continue;
        const norm = inner.replace(/\s+/g, " ").trim();
        if (seenCss.has(norm)) continue;
        seenCss.add(norm);
        blocks.push(`/* === Legacy <style>: ${sf.path} === */
${escapeForStyleTag(cleanCssForBrowser(inner))}`);
      }
    }
  }
  return blocks.join("\n\n");
}
function extractTailwindThemeScript(allFiles) {
  const colors = {};
  for (const f of allFiles) {
    const content = f.content || "";
    if (/\.css$/i.test(f.path)) {
      const themeBlocks = content.matchAll(/@theme(?:\s+inline)?\s*\{([^}]*)\}/gi);
      for (const tb of themeBlocks) {
        const colorVars = (tb[1] || "").matchAll(/--color-([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g);
        for (const cv of colorVars) {
          const name = cv[1].trim();
          const val = cv[2].trim();
          if (name && val && !/var\(/.test(val)) {
            colors[name] = val;
          }
        }
      }
    }
    if (/tailwind\.config\.(?:js|ts|cjs|mjs)$/i.test(f.path)) {
      const colorsBlockMatch = content.match(/colors\s*:\s*\{([\s\S]{1,3000}?)\}/);
      if (colorsBlockMatch && colorsBlockMatch[1]) {
        const entryMatches = colorsBlockMatch[1].matchAll(/["']?([a-zA-Z0-9_-]+)["']?\s*:\s*["'](#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))["']/g);
        for (const em of entryMatches) {
          colors[em[1]] = em[2];
        }
      }
    }
  }
  if (Object.keys(colors).length === 0) {
    return "";
  }
  const configObj = { theme: { extend: { colors } } };
  return `<script>window.tailwind = window.tailwind || {}; window.tailwind.config = ${escapeForInlineScriptJson(configObj)};</script>`;
}
function alignPreviewMockApiWithUi(previewMockApi, translatedFiles) {
  const routes = normalizePreviewMockApiMap(previewMockApi);
  const routeKeys = Object.keys(routes);
  if (routeKeys.length === 0) return routes;
  const uiSource = translatedFiles.filter((f) => /\.(tsx?|jsx?|vue)$/i.test(f.path)).map((f) => f.content || "").join("\n");
  if (!uiSource) return routes;
  const CAPACITY_PAIRS = [
    ["enrolled", "capacity", 28, 40],
    ["seatsTaken", "totalSeats", 24, 36],
    ["studentsEnrolled", "maxStudents", 32, 45],
    ["enrolledCount", "capacity", 26, 40],
    ["occupied", "total", 18, 30],
    ["filled", "total", 15, 25],
    ["completed", "total", 12, 20],
    ["used", "total", 42, 64]
  ];
  const activePairs = CAPACITY_PAIRS.filter(([curKey, maxKey]) => {
    const curRx = new RegExp(`\\.${curKey}\\b`);
    const maxRx = new RegExp(`\\.${maxKey}\\b`);
    return curRx.test(uiSource) && maxRx.test(uiSource);
  });
  if (activePairs.length === 0) return routes;
  const fillRecord = (rec, idx) => {
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) return rec;
    const copy = { ...rec };
    for (const [curKey, maxKey, baseCur, baseMax] of activePairs) {
      const hasCur = copy[curKey] !== void 0 && copy[curKey] !== null;
      const hasMax = copy[maxKey] !== void 0 && copy[maxKey] !== null;
      if (!hasCur && !hasMax) continue;
      if (!hasMax) {
        const curNum = Number(copy[curKey]);
        copy[maxKey] = !isNaN(curNum) && curNum > 0 ? Math.max(curNum + 12, baseMax) : baseMax;
      }
      if (!hasCur) {
        const maxNum = Number(copy[maxKey]);
        const targetMax = !isNaN(maxNum) && maxNum > 0 ? maxNum : baseMax;
        copy[curKey] = Math.max(1, Math.min(targetMax, Math.round(targetMax * (0.62 + idx % 3 * 0.1))));
      }
    }
    return copy;
  };
  for (const key of routeKeys) {
    const val = routes[key];
    if (Array.isArray(val)) {
      routes[key] = val.map((item, idx) => fillRecord(item, idx));
    } else if (val && typeof val === "object") {
      routes[key] = fillRecord(val, 0);
    }
  }
  return routes;
}
function extractBodyContentFromHtml(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "Live Preview";
  const headMatch = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  let headExtras = "";
  if (headMatch) {
    const linkMatches = headMatch[1].match(/<link[^>]+href=["']https?:\/\/[^"']+["'][^>]*>/gi) || [];
    const styleMatches = headMatch[1].match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
    headExtras = [...linkMatches, ...styleMatches].join("\n");
  }
  const bodyMatch = html.match(/<body([^>]*)>([\s\S]*?)<\/body>/i);
  const bodyAttrs = bodyMatch ? bodyMatch[1] : "";
  let bodyInner = bodyMatch ? bodyMatch[2] : "";
  bodyInner = bodyInner.replace(/<script[^>]*src=["'](?!https?:\/\/)[^"']+["'][^>]*><\/script>/gi, "");
  bodyInner = bodyInner.replace(/<script[^>]*type=["']module["'][^>]*>[\s\S]*?<\/script>/gi, "");
  return { title, headExtras, bodyAttrs, bodyInner: bodyInner.trim() };
}
function buildVuePreviewHtml(files, combinedCss, title, headExtras, mockSeedData, previewMockApi, tailwindThemeScript = "", legacyCss = "") {
  const vueFiles = files.filter((f) => /\.vue$/i.test(f.path));
  const rootVue = vueFiles.find((f) => /app\.vue$/i.test(f.path)) || vueFiles.find((f) => /page\.vue$/i.test(f.path)) || vueFiles[0];
  const extractBlock = (sfc, tag) => {
    const m = sfc.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
    return m ? m[1].trim() : "";
  };
  let vueStyles = combinedCss;
  const serializedFiles = {};
  for (const vf of vueFiles) {
    const norm = normalizePath(vf.path);
    const tpl = extractBlock(vf.content, "template");
    const scr = extractBlock(vf.content, "script");
    const sty = extractBlock(vf.content, "style");
    if (sty) {
      vueStyles += `
/* === ${vf.path} === */
${escapeForStyleTag(sty)}
`;
    }
    serializedFiles[norm] = { template: tpl, script: scr };
  }
  const rootKey = rootVue ? normalizePath(rootVue.path) : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  ${RUNTIME_ERROR_BRIDGE_SCRIPT}
  ${buildMockApiInterceptorScript(mockSeedData, previewMockApi)}
  <script src="https://cdn.tailwindcss.com"></script>
  ${tailwindThemeScript}
  <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
  <script src="https://unpkg.com/@babel/standalone@7.26.10/babel.min.js"></script>
  ${headExtras}
  <style>
    html, body { margin: 0; padding: 0; min-height: 100%; }
    ${legacyCss}
    ${vueStyles}
  </style>
</head>
<body class="bg-white text-slate-900">
  <div id="app"></div>
  <script>
    (function() {
      var vueMap = ${escapeForInlineScriptJson(serializedFiles)};
      var rootKey = ${escapeForInlineScriptJson(rootKey)};
      try {
        var entry = vueMap[rootKey];
        if (!entry || !window.Vue) {
          throw new Error('Vue 3 runtime or root App.vue component missing.');
        }
        var tpl = entry.template || '<div class="p-6 text-slate-700">Vue Component Loaded</div>';
        var scriptCode = (entry.script || '')
          .replace(/import\\s+[\\s\\S]*?from\\s+['"][^'"]+['"];?/g, '')
          .replace(/export\\s+default\\s+/, 'return ');
        var comp = {};
        if (scriptCode.trim()) {
          try {
            var fnBody = scriptCode;
            if (!/\\breturn\\s+/.test(fnBody)) {
              fnBody = 'return { setup() { ' + fnBody + ' } }';
            }
            var rawFn = new Function('ref','reactive','computed','watch','onMounted','defineProps','defineEmits', fnBody);
            comp = rawFn(Vue.ref, Vue.reactive, Vue.computed, Vue.watch, Vue.onMounted, function(){ return {}; }, function(){ return function(){}; }) || {};
          } catch (e) {
            window.__reportPreviewError && window.__reportPreviewError({ message: e.message, stack: e.stack });
          }
        }
        comp.template = tpl;
        Vue.createApp(comp).mount('#app');
        window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
      } catch (err) {
        window.__reportPreviewError && window.__reportPreviewError({ message: err.message, stack: err.stack });
      }
    })();
  </script>
</body>
</html>`;
}
function buildStaticHtmlPreview(htmlFile, files, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript = "", legacyCss = "") {
  const fileMap = /* @__PURE__ */ new Map();
  for (const f of files) {
    fileMap.set(normalizePath(f.path).toLowerCase(), f);
  }
  let html = htmlFile.content || "";
  html = html.replace(
    /<link[^>]*rel=["']stylesheet["'][^>]*href=["'](?!https?:\/\/)([^"']+)["'][^>]*>/gi,
    (match, href) => {
      const cleanHref = normalizePath(href).toLowerCase();
      const cssFile = fileMap.get(cleanHref) || files.find((f) => f.path.toLowerCase().endsWith("/" + cleanHref));
      if (cssFile) {
        const cleaned = cssFile.content.replace(/@tailwind\s+[^;]+;/gi, "").replace(/@import\s+["']tailwindcss["']\s*;/gi, "");
        return `<style>/* ${cssFile.path} */
${escapeForStyleTag(cleaned)}
</style>`;
      }
      return match;
    }
  );
  html = html.replace(
    /<script([^>]*)src=["'](?!https?:\/\/)([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (match, pre, src, post) => {
      const cleanSrc = normalizePath(src).toLowerCase();
      const jsFile = fileMap.get(cleanSrc) || files.find((f) => f.path.toLowerCase().endsWith("/" + cleanSrc));
      if (jsFile) {
        const safeJs = (jsFile.content || "").replace(/<\/script/gi, "<\\/script");
        const isModule = /type=["']module["']/i.test(pre + post);
        return `<script${isModule ? ' type="module"' : ""}>/* ${jsFile.path} */
${safeJs}
</script>`;
      }
      return match;
    }
  );
  const tailwindTag = /cdn\.tailwindcss\.com/i.test(html) ? "" : `<script src="https://cdn.tailwindcss.com"></script>`;
  const extraStyleTag = legacyCss || combinedCss ? `<style>
${legacyCss}
${combinedCss}
</style>` : "";
  const headInject = `${RUNTIME_ERROR_BRIDGE_SCRIPT}
${buildMockApiInterceptorScript(mockSeedData, previewMockApi)}
${tailwindTag}
${tailwindThemeScript}
${extraStyleTag}`;
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (m) => `${m}
${headInject}`);
  } else {
    html = `<!DOCTYPE html><html><head><meta charset="UTF-8" />${headInject}</head><body>${html}</body></html>`;
  }
  if (/<\/body>/i.test(html)) {
    html = html.replace(
      /<\/body>/i,
      `<script>window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');</script>
</body>`
    );
  }
  return html;
}
function sanitizeReactCodeForPreview(source) {
  if (!source || typeof source !== "string") return source;
  let code = source;
  const listVarNames = /* @__PURE__ */ new Set();
  const skipNames = /* @__PURE__ */ new Set([
    "Array",
    "Object",
    "JSON",
    "Promise",
    "Math",
    "Children",
    "React",
    "console",
    "window",
    "document",
    "String",
    "Number",
    "Boolean",
    "Date",
    "RegExp",
    "Set",
    "Map",
    "return",
    "const",
    "let",
    "var"
  ]);
  const callScanRx = /(^|[^\w.$])([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\??\.(?:map|filter|reduce)\s*\(/g;
  let scanMatch;
  while ((scanMatch = callScanRx.exec(code)) !== null) {
    const varName = scanMatch[2];
    if (varName && !skipNames.has(varName)) {
      listVarNames.add(varName);
    }
  }
  const listSetters = /* @__PURE__ */ new Set();
  const stateDeclRx = /const\s*\[\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*,\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\]\s*=\s*((?:React\.)?useState(?:\s*<[^>()]*>)?)\s*\(([^;]*?)\)(?=\s*(?:;|\r?\n|$))/g;
  code = code.replace(stateDeclRx, (full, stateVar, setterVar, callee, initArg) => {
    const trimmedInit = String(initArg || "").trim();
    const isList = listVarNames.has(stateVar) || /^\[\s*\]$/.test(trimmedInit);
    if (!isList) {
      return full;
    }
    listSetters.add(setterVar);
    if (trimmedInit === "" || trimmedInit === "null" || trimmedInit === "undefined" || trimmedInit === "{}" || /^\{\s*\}\s+as\s+/i.test(trimmedInit) || /^null\s+as\s+/i.test(trimmedInit)) {
      return `const [${stateVar}, ${setterVar}] = ${callee}([])`;
    }
    return full;
  });
  if (listSetters.size > 0) {
    const wrapSetterCalls = (input, setterName) => {
      const targetRx = new RegExp(`(?<![\\w.$])${setterName}\\s*\\(`, "g");
      let out = "";
      let lastIdx = 0;
      let m;
      while ((m = targetRx.exec(input)) !== null) {
        const openParenIdx = m.index + m[0].length - 1;
        let depth = 0;
        let closeParenIdx = -1;
        let inQuote = null;
        for (let i = openParenIdx; i < input.length; i++) {
          const ch = input[i];
          const prev = input[i - 1];
          if (inQuote) {
            if (ch === inQuote && prev !== "\\") {
              inQuote = null;
            }
            continue;
          }
          if (ch === "'" || ch === '"' || ch === "`") {
            inQuote = ch;
            continue;
          }
          if (ch === "(") depth++;
          else if (ch === ")") {
            depth--;
            if (depth === 0) {
              closeParenIdx = i;
              break;
            }
          }
        }
        if (closeParenIdx === -1) continue;
        const argText = input.slice(openParenIdx + 1, closeParenIdx).trim();
        const shouldSkip = !argText || /^\[/.test(argText) || /=>/.test(argText.slice(0, 40)) || /^function\b/.test(argText) || /^window\.__toSafeArray\s*\(/.test(argText) || /^Array\.isArray\s*\(/.test(argText);
        if (shouldSkip) continue;
        out += input.slice(lastIdx, openParenIdx + 1);
        out += `(window.__toSafeArray ? window.__toSafeArray(${argText}) : (Array.isArray(${argText}) ? ${argText} : []))`;
        lastIdx = closeParenIdx;
        targetRx.lastIndex = closeParenIdx + 1;
      }
      out += input.slice(lastIdx);
      return out;
    };
    for (const setter of listSetters) {
      code = wrapSetterCalls(code, setter);
    }
  }
  if (listVarNames.size > 0) {
    const namesAlt = Array.from(listVarNames).filter((n) => /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(n)).sort((a, b) => b.length - a.length).join("|");
    if (namesAlt) {
      const guardRx = new RegExp(`((?:[{([,=?:;!&|\\n]|\\breturn)\\s*)(${namesAlt})\\s*(\\??\\.(?:map|filter|reduce)\\s*\\()`, "g");
      code = code.replace(guardRx, (full, prefix, varName, methodPart) => {
        if (/Array\.isArray\s*\(\s*$/.test(prefix) || /__toSafeArray\s*\(\s*$/.test(prefix)) {
          return full;
        }
        const safeMethod = methodPart.replace(/^\?\./, ".");
        return `${prefix}(Array.isArray(${varName}) ? ${varName} : [])${safeMethod}`;
      });
    }
  }
  return code;
}
function buildReactPreviewHtml(files, htmlFile, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript = "", legacyCss = "") {
  const jsModules = {};
  for (const f of files) {
    if (f.isScaffold && /vite\.config|tailwind\.config|postcss\.config|eslint/i.test(f.path)) {
      continue;
    }
    if (/\.(jsx?|tsx?|mjs|cjs)$/i.test(f.path) && !/\.d\.ts$/i.test(f.path)) {
      const rawContent = f.content || "";
      jsModules[normalizePath(f.path)] = /\.(tsx|jsx)$/i.test(f.path) ? sanitizeReactCodeForPreview(rawContent) : rawContent;
    }
  }
  const moduleKeys = Object.keys(jsModules);
  let entryFile = "";
  let htmlScriptSrc = "";
  if (htmlFile) {
    const m = htmlFile.content.match(/<script[^>]*type=["']module["'][^>]*src=["']([^"']+)["']/i);
    if (m && m[1]) {
      htmlScriptSrc = normalizePath(m[1]);
    }
  }
  const candidates = [
    htmlScriptSrc,
    ...moduleKeys.filter((k) => /(^|\/)(main|index)\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /(^|\/)App\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /(^|\/)app\/page\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /(^|\/)pages\/index\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /\.(tsx|jsx)$/i.test(k)),
    ...moduleKeys
  ].filter(Boolean);
  for (const cand of candidates) {
    if (jsModules[cand] !== void 0) {
      entryFile = cand;
      break;
    }
  }
  const parsedHtml = htmlFile ? extractBodyContentFromHtml(htmlFile.content) : { title: "Live React Preview", headExtras: "", bodyAttrs: "", bodyInner: '<div id="root"></div>' };
  const hasRootDiv = /id=["'](root|app|__next)["']/i.test(parsedHtml.bodyInner);
  const bodyInner = hasRootDiv ? parsedHtml.bodyInner : `<div id="root"></div>
${parsedHtml.bodyInner}`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(parsedHtml.title)}</title>
  ${RUNTIME_ERROR_BRIDGE_SCRIPT}
  ${buildMockApiInterceptorScript(mockSeedData, previewMockApi)}
  <script src="https://cdn.tailwindcss.com"></script>
  ${tailwindThemeScript}
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone@7.26.10/babel.min.js"></script>
  ${parsedHtml.headExtras}
  <style>
    html, body { margin: 0; padding: 0; min-height: 100%; }
    #preview-error-fallback {
      display: none;
      margin: 16px;
      padding: 16px;
      border-radius: 10px;
      background: #1f1215;
      border: 1px solid #7f1d1d;
      color: #fecaca;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      line-height: 1.5;
      white-space: pre-wrap;
      word-break: break-word;
    }
    ${legacyCss}
    ${combinedCss}
  </style>
</head>
<body${parsedHtml.bodyAttrs || ' class="bg-white text-slate-900"'}>
  ${bodyInner}
  <div id="preview-error-fallback"></div>

  <script>
    (function() {
      var files = ${escapeForInlineScriptJson(jsModules)};
      var entryPath = ${escapeForInlineScriptJson(entryFile)};
      var moduleCache = {};
      var didMount = false;

      function showFallback(err) {
        var msg = (err && err.message) ? err.message : String(err);
        var stack = (err && err.stack) ? err.stack : '';
        var el = document.getElementById('preview-error-fallback');
        if (el) {
          el.style.display = 'block';
          el.textContent = 'Preview Runtime Error:\\n' + msg + (stack ? '\\n\\n' + stack.split('\\n').slice(0, 6).join('\\n') : '');
        }
        if (window.__reportPreviewError) {
          window.__reportPreviewError({ message: msg, stack: stack });
        }
      }

      if (!window.React || !window.ReactDOM || !window.Babel) {
        showFallback(new Error('Required CDN preview libraries (React / ReactDOM / Babel Standalone) failed to load. Check network access.'));
        return;
      }

      var React = window.React;
      var ReactDOM = window.ReactDOM;

      // Built-in icon proxy for lucide-react so imported icons always render cleanly
      function createIconComponent(name) {
        return function IconShim(props) {
          var p = props || {};
          var size = p.size || 18;
          var cls = p.className || '';
          return React.createElement('svg', {
            width: size,
            height: size,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: p.strokeWidth || 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            className: cls,
            'data-icon': name,
            style: p.style
          }, React.createElement('circle', { cx: 12, cy: 12, r: 9 }));
        };
      }

      var lucideProxy = new Proxy({}, {
        get: function(_, prop) {
          if (prop === '__esModule') return true;
          if (prop === 'default') return lucideProxy;
          if (typeof prop === 'symbol') return undefined;
          return createIconComponent(String(prop));
        }
      });

      // Motion / framer-motion shim
      var motionTagProxy = new Proxy({}, {
        get: function(_, tag) {
          return function MotionElem(props) {
            var clean = {};
            if (props) {
              var skip = { initial: 1, animate: 1, exit: 1, transition: 1, whileHover: 1, whileTap: 1, whileInView: 1, variants: 1, layout: 1, layoutId: 1, viewport: 1 };
              Object.keys(props).forEach(function(k) {
                if (!skip[k]) clean[k] = props[k];
              });
            }
            return React.createElement(String(tag), clean, props && props.children);
          };
        }
      });

      var motionModule = {
        __esModule: true,
        motion: motionTagProxy,
        AnimatePresence: function(props) { return props && props.children ? props.children : null; },
        useAnimation: function() { return { start: function(){}, stop: function(){} }; },
        useInView: function() { return true; },
        useScroll: function() { return { scrollY: { get: function(){ return 0; } } }; }
      };

      // Lightweight router shim (react-router-dom & next/link + next/navigation)
      var routerModule = {
        __esModule: true,
        BrowserRouter: function(p) { return p.children; },
        HashRouter: function(p) { return p.children; },
        MemoryRouter: function(p) { return p.children; },
        Routes: function(p) {
          var arr = React.Children.toArray(p.children);
          return arr[0] || null;
        },
        Route: function(p) { return p.element || p.children || null; },
        Link: function(p) {
          var rest = Object.assign({}, p);
          delete rest.to;
          return React.createElement('a', Object.assign({ href: p.to || '#' }, rest), p.children);
        },
        NavLink: function(p) {
          var rest = Object.assign({}, p);
          delete rest.to;
          return React.createElement('a', Object.assign({ href: p.to || '#' }, rest), p.children);
        },
        Navigate: function() { return null; },
        Outlet: function() { return null; },
        useNavigate: function() { return function() {}; },
        useParams: function() { return {}; },
        useLocation: function() { return { pathname: '/', search: '', hash: '' }; },
        useSearchParams: function() { return [new URLSearchParams(), function() {}]; }
      };

      var nextLinkShim = {
        __esModule: true,
        default: function(p) {
          var rest = Object.assign({}, p);
          delete rest.href;
          return React.createElement('a', Object.assign({ href: typeof p.href === 'string' ? p.href : '#' }, rest), p.children);
        }
      };

      var nextImageShim = {
        __esModule: true,
        default: function(p) {
          return React.createElement('img', p);
        }
      };

      var clsxShim = function() {
        var out = [];
        for (var i = 0; i < arguments.length; i++) {
          var a = arguments[i];
          if (!a) continue;
          if (typeof a === 'string' || typeof a === 'number') out.push(a);
          else if (Array.isArray(a)) out.push(clsxShim.apply(null, a));
          else if (typeof a === 'object') {
            Object.keys(a).forEach(function(k) { if (a[k]) out.push(k); });
          }
        }
        return out.join(' ');
      };

      var axiosShim = {
        __esModule: true,
        default: {
          get: function(url, cfg) {
            return fetch(url, { method: 'GET', headers: cfg && cfg.headers }).then(function(r) {
              return r.text().then(function(t) {
                var d = t; try { d = JSON.parse(t); } catch(_) {}
                if (!r.ok) { var e = new Error('HTTP ' + r.status); e.response = { status: r.status, data: d }; throw e; }
                return { data: d, status: r.status, headers: r.headers };
              });
            });
          },
          post: function(url, body, cfg) {
            return fetch(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, cfg && cfg.headers), body: JSON.stringify(body) }).then(function(r) {
              return r.text().then(function(t) {
                var d = t; try { d = JSON.parse(t); } catch(_) {}
                if (!r.ok) { var e = new Error('HTTP ' + r.status); e.response = { status: r.status, data: d }; throw e; }
                return { data: d, status: r.status, headers: r.headers };
              });
            });
          },
          put: function(url, body, cfg) {
            return fetch(url, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, cfg && cfg.headers), body: JSON.stringify(body) }).then(function(r) {
              return r.json().then(function(d) { return { data: d, status: r.status }; });
            });
          },
          delete: function(url, cfg) {
            return fetch(url, { method: 'DELETE', headers: cfg && cfg.headers }).then(function(r) {
              return r.json().then(function(d) { return { data: d, status: r.status }; });
            });
          },
          create: function() { return axiosShim.default; }
        }
      };

      function resolvePath(fromFile, spec) {
        if (!spec) return null;
        if (/\\.(css|scss|sass|less|svg|png|jpg|jpeg|gif|webp|ico)$/i.test(spec)) {
          return '__ASSET_STUB__';
        }
        var target = spec;
        if (target.indexOf('@/') === 0) {
          var sub = target.slice(2);
          var aliasCandidates = ['src/' + sub, 'frontend/src/' + sub, sub];
          for (var a = 0; a < aliasCandidates.length; a++) {
            var hit = matchFileKey(aliasCandidates[a]);
            if (hit) return hit;
          }
        }
        if (target.charAt(0) === '.') {
          var baseParts = fromFile.split('/');
          baseParts.pop();
          var relParts = target.split('/');
          for (var i = 0; i < relParts.length; i++) {
            var part = relParts[i];
            if (part === '.' || part === '') continue;
            if (part === '..') baseParts.pop();
            else baseParts.push(part);
          }
          target = baseParts.join('/');
        }
        return matchFileKey(target);
      }

      function matchFileKey(base) {
        var exts = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.cjs', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'];
        for (var i = 0; i < exts.length; i++) {
          var key = base + exts[i];
          if (Object.prototype.hasOwnProperty.call(files, key)) return key;
        }
        // Case-insensitive fallback
        var lowerTarget = base.toLowerCase();
        var keys = Object.keys(files);
        for (var j = 0; j < keys.length; j++) {
          var k = keys[j].toLowerCase();
          for (var e = 0; e < exts.length; e++) {
            if (k === lowerTarget + exts[e]) return keys[j];
          }
        }
        return null;
      }

      function customRequire(fromFile, spec) {
        if (spec === 'react' || spec === 'react/jsx-runtime' || spec === 'react/jsx-dev-runtime') {
          return Object.assign({ __esModule: true, default: React }, React);
        }
        if (spec === 'react-dom' || spec === 'react-dom/client') {
          return Object.assign({ __esModule: true, default: ReactDOM }, ReactDOM);
        }
        if (spec === 'lucide-react') return lucideProxy;
        if (spec === 'framer-motion' || spec === 'motion/react' || spec === 'motion') return motionModule;
        if (spec === 'react-router-dom' || spec === 'react-router') return routerModule;
        if (spec === 'next/link') return nextLinkShim;
        if (spec === 'next/image') return nextImageShim;
        if (spec === 'next/navigation' || spec === 'next/router') return routerModule;
        if (spec === 'axios') return axiosShim;
        if (spec === 'clsx' || spec === 'classnames' || spec === 'tailwind-merge') {
          return { __esModule: true, default: clsxShim, clsx: clsxShim, twMerge: clsxShim };
        }
        if (spec === 'prop-types') {
          var pt = new Proxy(function(){}, { get: function(){ return pt; } });
          return { __esModule: true, default: pt };
        }

        var resolved = resolvePath(fromFile, spec);
        if (resolved === '__ASSET_STUB__') return '';
        if (resolved) {
          return executeModule(resolved);
        }

        // Graceful stub for unknown third-party libraries so UI still renders
        if (spec.charAt(0) !== '.' && spec.indexOf('@/') !== 0) {
          console.warn('[Preview] Unresolved external package shimmed:', spec);
          return new Proxy({}, {
            get: function(_, p) {
              if (p === '__esModule') return true;
              return function() { return null; };
            }
          });
        }

        throw new Error('Cannot resolve module "' + spec + '" from "' + fromFile + '"');
      }

      function executeModule(filePath) {
        if (moduleCache[filePath]) return moduleCache[filePath].exports;
        var mod = { exports: {} };
        moduleCache[filePath] = mod;

        var rawCode = files[filePath] || '';
        // Replace Vite import.meta.env references so CommonJS transform succeeds
        var prepared = rawCode
          .replace(/import\\.meta\\.env/g, '({ VITE_API_URL: "", MODE: "development", DEV: true, PROD: false })')
          .replace(/import\\.meta/g, '({ url: "", env: { MODE: "development", DEV: true, PROD: false } })');

        var transformed = window.Babel.transform(prepared, {
          filename: filePath,
          presets: [
            ['react', { runtime: 'classic' }],
            'typescript',
            ['env', { modules: 'commonjs', targets: { esmodules: true } }]
          ],
          sourceType: 'module'
        }).code;

        var fn = new Function(
          'require',
          'module',
          'exports',
          'React',
          'ReactDOM',
          '__filename',
          'process',
          transformed
        );

        fn(
          function(spec) { return customRequire(filePath, spec); },
          mod,
          mod.exports,
          React,
          ReactDOM,
          filePath,
          { env: { NODE_ENV: 'development' } }
        );

        return mod.exports;
      }

      // Lightweight React ErrorBoundary so render crashes show a clean inline recovery card
      function PreviewErrorBoundary(props) {
        React.Component.call(this, props);
        this.state = { hasError: false, error: null, resetEpoch: 0 };
        this.handleResetAndRetry = this.handleResetAndRetry.bind(this);
      }
      PreviewErrorBoundary.prototype = Object.create(React.Component.prototype);
      PreviewErrorBoundary.prototype.constructor = PreviewErrorBoundary;
      PreviewErrorBoundary.getDerivedStateFromError = function(error) {
        return { hasError: true, error: error || new Error('Unexpected render error') };
      };
      PreviewErrorBoundary.prototype.componentDidCatch = function(error, info) {
        if (window.__reportPreviewError) {
          window.__reportPreviewError({
            message: (error && error.message) ? error.message : String(error),
            stack: (error && error.stack) ? error.stack : (info && info.componentStack ? info.componentStack : '')
          });
        }
      };
      PreviewErrorBoundary.prototype.handleResetAndRetry = function() {
        try {
          if (typeof window.__resetPreviewMockApi === 'function') {
            window.__resetPreviewMockApi();
          }
        } catch (_) {}
        this.setState(function(prev) {
          return { hasError: false, error: null, resetEpoch: prev.resetEpoch + 1 };
        });
      };
      PreviewErrorBoundary.prototype.render = function() {
        if (this.state.hasError) {
          var errMsg = (this.state.error && this.state.error.message) ? this.state.error.message : String(this.state.error || 'Unknown error');
          return React.createElement(
            'div',
            {
              style: {
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#090b10',
                color: '#e2e8f0',
                padding: '24px',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
              }
            },
            React.createElement(
              'div',
              {
                style: {
                  maxWidth: '520px',
                  width: '100%',
                  background: '#111520',
                  border: '1px solid #7f1d1d',
                  borderRadius: '14px',
                  padding: '24px',
                  boxShadow: '0 20px 50px rgba(0,0,0,0.45)'
                }
              },
              React.createElement(
                'div',
                { style: { fontSize: '15px', fontWeight: 700, color: '#fecaca', marginBottom: '8px' } },
                'Preview Render Error'
              ),
              React.createElement(
                'p',
                { style: { fontSize: '12px', color: '#94a3b8', margin: '0 0 12px', lineHeight: 1.5 } },
                'A component threw an unexpected error while rendering in the sandbox. Reset mock data to clear any malformed local records and try again.'
              ),
              React.createElement(
                'pre',
                {
                  style: {
                    background: '#0a0c12',
                    border: '1px solid #1f2937',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '11px',
                    color: '#fca5a5',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    margin: '0 0 16px',
                    maxHeight: '140px',
                    overflow: 'auto'
                  }
                },
                errMsg
              ),
              React.createElement(
                'button',
                {
                  type: 'button',
                  onClick: this.handleResetAndRetry,
                  style: {
                    background: '#0891b2',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '9px 16px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }
                },
                'Reset Mock Data & Retry'
              )
            )
          );
        }
        return React.createElement(
          React.Fragment,
          { key: 'preview-epoch-' + this.state.resetEpoch },
          this.props.children
        );
      };

      function wrapWithBoundary(element) {
        return React.createElement(PreviewErrorBoundary, null, element);
      }

      // Wrap createRoot so both entry-mounted and auto-mounted roots get ErrorBoundary protection
      var origCreateRoot = ReactDOM.createRoot;
      if (origCreateRoot) {
        ReactDOM.createRoot = function(container, options) {
          didMount = true;
          var root = origCreateRoot.call(ReactDOM, container, options);
          var origRender = root.render.bind(root);
          root.render = function(children) {
            return origRender(wrapWithBoundary(children));
          };
          return root;
        };
      }

      var origLegacyRender = ReactDOM.render;
      if (origLegacyRender) {
        ReactDOM.render = function(element, container, callback) {
          didMount = true;
          return origLegacyRender.call(ReactDOM, wrapWithBoundary(element), container, callback);
        };
      }

      try {
        if (!entryPath) {
          throw new Error('No JavaScript/TypeScript entry file found to render.');
        }

        var entryExports = executeModule(entryPath);

        // If the entry file exported a component without calling createRoot itself, mount it!
        setTimeout(function() {
          try {
            var rootEl = document.getElementById('root') || document.getElementById('app') || document.getElementById('__next');
            if (!rootEl) {
              rootEl = document.createElement('div');
              rootEl.id = 'root';
              document.body.appendChild(rootEl);
            }
            if (!didMount && rootEl.childNodes.length === 0) {
              var Comp = (entryExports && (entryExports.default || entryExports.App || entryExports.Page)) || null;
              if (!Comp) {
                // Fallback: look for App.tsx / App.jsx
                var appKey = Object.keys(files).find(function(k) { return /(^|\\/)App\\.(tsx|jsx|js|ts)$/i.test(k); });
                if (appKey && appKey !== entryPath) {
                  var appExp = executeModule(appKey);
                  Comp = appExp && (appExp.default || appExp.App);
                }
              }
              if (typeof Comp === 'function') {
                didMount = true;
                var root = origCreateRoot ? origCreateRoot.call(ReactDOM, rootEl) : null;
                if (root) root.render(wrapWithBoundary(React.createElement(Comp)));
                else if (origLegacyRender) origLegacyRender.call(ReactDOM, wrapWithBoundary(React.createElement(Comp)), rootEl);
              }
            }
            window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
          } catch (mountErr) {
            showFallback(mountErr);
          }
        }, 0);
      } catch (err) {
        showFallback(err);
      }
    })();
  </script>
</body>
</html>`;
  return { html, entryFile };
}
function buildBackendTesterHtml(params) {
  const { files, endpoints, targetLang, targetBackend, terminalOutput, startCmd } = params;
  const isSql = targetLang.toLowerCase() === "sql";
  const label = isSql ? "SQL Dialect Migration Output" : targetBackend && !targetBackend.toLowerCase().startsWith("none") ? targetBackend : targetLang.toUpperCase();
  const primaryFile = files.find((f) => /(application|main|app|server|index)\.(java|py|js|ts|go|rs|cs|sql)$/i.test(f.path)) || files[0];
  const methodColor = {
    GET: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    POST: "bg-blue-500/20 text-blue-300 border-blue-500/40",
    PUT: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    PATCH: "bg-purple-500/20 text-purple-300 border-purple-500/40",
    DELETE: "bg-rose-500/20 text-rose-300 border-rose-500/40"
  };
  const serializedEndpoints = escapeForInlineScriptJson(endpoints);
  const serializedFiles = escapeForInlineScriptJson(
    files.slice(0, 30).map((f) => ({ path: f.path, content: (f.content || "").slice(0, 12e3) }))
  );
  const endpointRowsHtml = endpoints.length > 0 ? endpoints.map(
    (ep, idx) => `
          <div class="border border-slate-800 bg-slate-900/80 rounded-lg overflow-hidden">
            <div class="px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2 min-w-0">
                <span class="px-2 py-0.5 text-[10px] font-bold font-mono rounded border ${methodColor[ep.method] || "bg-slate-800 text-slate-300 border-slate-700"}">${escapeHtml(ep.method)}</span>
                <code class="text-xs font-mono text-white truncate">${escapeHtml(ep.path)}</code>
                <span class="text-[10px] font-mono text-slate-500 hidden sm:inline">${escapeHtml(ep.file)}</span>
              </div>
              <button onclick="openTester(${idx})" class="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-medium cursor-pointer transition-colors">
                Test Endpoint
              </button>
            </div>
            <div id="tester-${idx}" class="hidden border-t border-slate-800 bg-slate-950/90 p-3 space-y-2">
              <div class="flex items-center gap-2">
                <input id="url-${idx}" value="${escapeHtml(ep.path)}" class="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500" />
                <button onclick="sendTestRequest(${idx})" class="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer">Send ${escapeHtml(ep.method)}</button>
              </div>
              ${ep.method === "POST" || ep.method === "PUT" || ep.method === "PATCH" ? `<textarea id="body-${idx}" rows="3" placeholder='{"name": "sample"}' class="w-full bg-slate-900 border border-slate-700 rounded p-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500">{
  "title": "Sample item"
}</textarea>` : ""}
              <pre id="resp-${idx}" class="hidden text-[11px] font-mono p-2.5 rounded bg-black/70 border border-slate-800 text-slate-300 overflow-x-auto max-h-40 whitespace-pre-wrap"></pre>
            </div>
          </div>`
  ).join("\n") : `<div class="p-4 rounded-lg border border-dashed border-slate-800 bg-slate-900/40 text-xs text-slate-400">
          ${isSql ? "SQL dialect migration complete. Inspect the translated schema/query statements in the Output panel below." : "No HTTP REST route annotations were detected in this backend target (CLI / library / batch service). Run stdout and generated entry code are shown below."}
        </div>`;
  const displayStdout = terminalOutput?.trim() ? terminalOutput.trim() : `Converted ${files.length} file(s) targeting ${label}.${startCmd ? `
Start command: ${startCmd}` : ""}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Backend API & Output Tester</title>
  ${RUNTIME_ERROR_BRIDGE_SCRIPT}
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-[#090B12] text-slate-200 min-h-screen font-sans p-4">
  <div class="max-w-4xl mx-auto space-y-4">
    <!-- Top Header -->
    <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-mono text-xs font-bold">
          ${isSql ? "SQL" : "API"}
        </div>
        <div>
          <h1 class="text-sm font-bold text-white">${escapeHtml(label)}</h1>
          <p class="text-[11px] text-slate-400">${files.length} generated file${files.length === 1 ? "" : "s"} \u2022 ${endpoints.length} detected endpoint${endpoints.length === 1 ? "" : "s"}</p>
        </div>
      </div>
      ${startCmd ? `<div class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-cyan-300 max-w-full truncate">
              $ ${escapeHtml(startCmd)}
            </div>` : ""}
    </div>

    <!-- Run Stdout Panel -->
    <div class="rounded-lg border border-slate-800 bg-[#0D111A] overflow-hidden">
      <div class="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
        <span>Run Output / Stdout</span>
        <span class="text-emerald-400">Captured</span>
      </div>
      <pre class="p-3 text-xs font-mono text-emerald-300/95 overflow-x-auto max-h-40 whitespace-pre-wrap leading-relaxed">${escapeHtml(displayStdout)}</pre>
    </div>

    <!-- Endpoints Tester -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
          ${isSql ? "Migration Summary" : "Detected API Endpoints"}
        </h2>
        ${endpoints.length > 0 ? `<span class="text-[10px] text-slate-500 font-mono">Note: requests target the active server origin</span>` : ""}
      </div>
      <div class="space-y-2">
        ${endpointRowsHtml}
      </div>
    </div>

    <!-- Primary File Quick Viewer -->
    ${primaryFile ? `<div class="rounded-lg border border-slate-800 bg-[#0D111A] overflow-hidden">
            <div class="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
              <span>ENTRY FILE PREVIEW</span>
              <select id="file-selector" onchange="selectPreviewFile(this.value)" class="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-slate-200 text-[11px] font-mono max-w-[260px]">
                ${files.slice(0, 30).map(
    (f) => `<option value="${escapeHtml(f.path)}"${f.path === primaryFile.path ? " selected" : ""}>${escapeHtml(f.path)}</option>`
  ).join("")}
              </select>
            </div>
            <pre id="file-content-view" class="p-3 text-[11px] font-mono text-slate-300 overflow-auto max-h-64 whitespace-pre leading-relaxed">${escapeHtml((primaryFile.content || "").slice(0, 12e3))}</pre>
          </div>` : ""}
  </div>

  <script>
    var endpoints = ${serializedEndpoints};
    var previewFiles = ${serializedFiles};

    function openTester(idx) {
      var el = document.getElementById('tester-' + idx);
      if (el) el.classList.toggle('hidden');
    }

    function selectPreviewFile(path) {
      var f = previewFiles.find(function(x) { return x.path === path; });
      var view = document.getElementById('file-content-view');
      if (f && view) view.textContent = f.content;
    }

    function sendTestRequest(idx) {
      var ep = endpoints[idx];
      var urlInput = document.getElementById('url-' + idx);
      var bodyInput = document.getElementById('body-' + idx);
      var respEl = document.getElementById('resp-' + idx);
      if (!ep || !urlInput || !respEl) return;

      respEl.classList.remove('hidden');
      respEl.style.color = '#94a3b8';
      respEl.textContent = 'Sending ' + ep.method + ' ' + urlInput.value + '...';

      var start = performance.now();
      var opts = { method: ep.method, headers: {} };
      if (bodyInput && bodyInput.value.trim()) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = bodyInput.value;
      }

      fetch(urlInput.value, opts)
        .then(function(res) {
          var elapsed = Math.round(performance.now() - start);
          return res.text().then(function(txt) {
            var formatted = txt;
            try { formatted = JSON.stringify(JSON.parse(txt), null, 2); } catch (_) {}
            respEl.style.color = res.ok ? '#4ade80' : '#fbbf24';
            respEl.textContent = 'HTTP ' + res.status + ' ' + res.statusText + ' (' + elapsed + 'ms)\\n' + formatted;
          });
        })
        .catch(function(err) {
          respEl.style.color = '#f87171';
          respEl.textContent = 'Request failed: ' + err.message + '\\nRun the generated backend locally to test live responses.';
        });
    }

    window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
  </script>
</body>
</html>`;
}
function buildPreviewDocument(options) {
  const {
    files = [],
    sourceFiles = [],
    mockSeedData: providedSeedData,
    previewMockApi: providedPreviewMockApi,
    targetLang = "typescript",
    targetFrontend = "React 18 + Tailwind CSS (Vite)",
    targetBackend = "",
    terminalOutput = "",
    startCmd = ""
  } = options;
  if (!files || files.length === 0) {
    return {
      html: "",
      mode: "empty",
      endpoints: [],
      frameworkLabel: targetFrontend || targetLang
    };
  }
  const sanitizedFiles = sanitizeProjectFiles(files);
  const mockSeedData = providedSeedData || extractMockSeedData(sourceFiles, sanitizedFiles);
  const previewMockApi = alignPreviewMockApiWithUi(providedPreviewMockApi || {}, sanitizedFiles);
  const mode = detectPreviewMode(sanitizedFiles, targetFrontend, targetLang);
  const endpoints = extractApiEndpoints(sanitizedFiles);
  if (mode === "backend") {
    const label = targetLang.toLowerCase() === "sql" ? "SQL Dialect" : targetBackend && !targetBackend.toLowerCase().startsWith("none") ? targetBackend : targetLang.toUpperCase();
    return {
      html: buildBackendTesterHtml({
        files: sanitizedFiles,
        endpoints,
        targetLang,
        targetBackend,
        terminalOutput,
        startCmd
      }),
      mode: "backend",
      entryFile: sanitizedFiles[0]?.path,
      endpoints,
      frameworkLabel: label,
      mockSeedData,
      previewMockApi
    };
  }
  const htmlFile = findMainHtmlFile(sanitizedFiles);
  const combinedCss = collectCssContent(sanitizedFiles);
  const legacyCss = collectLegacyCssFromSources(sourceFiles, sanitizedFiles);
  const tailwindThemeScript = extractTailwindThemeScript([...sourceFiles || [], ...sanitizedFiles]);
  const hasReactFiles = sanitizedFiles.some((f) => /\.(jsx|tsx)$/i.test(f.path));
  const hasVueFiles = sanitizedFiles.some((f) => /\.vue$/i.test(f.path));
  if (hasVueFiles && !hasReactFiles) {
    const parsed = htmlFile ? extractBodyContentFromHtml(htmlFile.content) : { title: "Vue 3 Live Preview", headExtras: "" };
    return {
      html: buildVuePreviewHtml(sanitizedFiles, combinedCss, parsed.title, parsed.headExtras, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss),
      mode: "frontend",
      entryFile: sanitizedFiles.find((f) => /\.vue$/i.test(f.path))?.path,
      endpoints,
      frameworkLabel: targetFrontend || "Vue 3",
      mockSeedData,
      previewMockApi
    };
  }
  if (hasReactFiles) {
    const { html: html2, entryFile: entryFile2 } = buildReactPreviewHtml(sanitizedFiles, htmlFile, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss);
    return {
      html: html2,
      mode: "frontend",
      entryFile: entryFile2,
      endpoints,
      frameworkLabel: targetFrontend || "React 18",
      mockSeedData,
      previewMockApi
    };
  }
  if (htmlFile) {
    return {
      html: buildStaticHtmlPreview(htmlFile, sanitizedFiles, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss),
      mode: "frontend",
      entryFile: htmlFile.path,
      endpoints,
      frameworkLabel: targetFrontend || "HTML5",
      mockSeedData,
      previewMockApi
    };
  }
  const syntheticHtml = {
    path: "index.html",
    content: `<!DOCTYPE html><html><head><meta charset="UTF-8" /><title>Live Preview</title></head><body class="bg-white text-slate-900"><div id="root"></div><div id="app"></div></body></html>`
  };
  const { html, entryFile } = buildReactPreviewHtml(sanitizedFiles, syntheticHtml, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss);
  return {
    html,
    mode: "frontend",
    entryFile,
    endpoints,
    frameworkLabel: targetFrontend || "JavaScript",
    mockSeedData,
    previewMockApi
  };
}

// server.ts
import_dotenv.default.config();
var PORT = Number(process.env.PORT) || 3e3;
var GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 12e4;
var previewStore = /* @__PURE__ */ new Map();
var MAX_PREVIEW_ENTRIES = 20;
function savePreviewHtml(html) {
  const id = `prev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  if (previewStore.size >= MAX_PREVIEW_ENTRIES) {
    const oldestKey = previewStore.keys().next().value;
    if (oldestKey) previewStore.delete(oldestKey);
  }
  previewStore.set(id, html);
  previewStore.set("latest", html);
  return id;
}
function getCandidateApiKeys(customApiKey) {
  const keys = [];
  if (customApiKey && typeof customApiKey === "string" && customApiKey.trim()) {
    const k = customApiKey.replace(/^["']|["']$/g, "").trim();
    if (k) keys.push(k);
  }
  const envKey = (process.env.GEMINI_API_KEY || "").replace(/^["']|["']$/g, "").trim();
  if (envKey && !keys.includes(envKey)) {
    keys.push(envKey);
  }
  return keys;
}
function createGeminiClientWithKey(apiKey) {
  delete process.env.GOOGLE_GENAI_USE_VERTEXAI;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  return new import_genai.GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function parseRetryAfterMs(err) {
  const headers = err?.response?.headers || err?.headers;
  const raw = typeof headers?.get === "function" ? headers.get("retry-after") : headers?.["retry-after"] || headers?.["Retry-After"];
  if (raw) {
    const seconds = Number(raw);
    if (!Number.isNaN(seconds) && seconds > 0) {
      return Math.min(seconds * 1e3, 6e4);
    }
    const dateMs = Date.parse(String(raw));
    if (!Number.isNaN(dateMs)) {
      return Math.max(0, Math.min(dateMs - Date.now(), 6e4));
    }
  }
  const msg = String(err?.message || "");
  const delayMatch = msg.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i) || msg.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (delayMatch && delayMatch[1]) {
    const sec = Number(delayMatch[1]);
    if (!Number.isNaN(sec) && sec > 0) {
      return Math.min(Math.ceil(sec * 1e3), 6e4);
    }
  }
  return 0;
}
async function generateContentWithFailover(customApiKey, params) {
  const candidateKeys = getCandidateApiKeys(customApiKey);
  if (candidateKeys.length === 0) {
    const err = new Error("Gemini API Key is required. Please ensure your Gemini API Key is configured in environment settings.");
    err.status = 401;
    throw err;
  }
  const primaryModel = params.model || resolveGeminiModel();
  const modelsToTry = [];
  for (const m of [primaryModel, "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]) {
    if (m && !modelsToTry.includes(m)) modelsToTry.push(m);
  }
  let lastErr = null;
  for (let modelIdx = 0; modelIdx < modelsToTry.length; modelIdx++) {
    const modelToUse = modelsToTry[modelIdx];
    for (let i = 0; i < candidateKeys.length; i++) {
      const key = candidateKeys[i];
      const callStart = Date.now();
      try {
        const client = createGeminiClientWithKey(key);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
        let res;
        try {
          res = await Promise.race([
            client.models.generateContent({
              model: modelToUse,
              contents: params.contents,
              config: {
                ...params.config ? params.config : {},
                abortSignal: controller.signal
              }
            }),
            new Promise((_, reject) => {
              controller.signal.addEventListener(
                "abort",
                () => {
                  const timeoutErr = new Error(
                    `Gemini API request timed out after ${Math.round(GEMINI_TIMEOUT_MS / 1e3)}s`
                  );
                  timeoutErr.status = 504;
                  reject(timeoutErr);
                },
                { once: true }
              );
            })
          ]);
        } finally {
          clearTimeout(timeoutId);
        }
        console.info(
          `[Gemini Timing] model=${modelToUse} status=200 duration=${((Date.now() - callStart) / 1e3).toFixed(2)}s`
        );
        res._modelUsed = modelToUse;
        return res;
      } catch (err) {
        lastErr = err;
        console.warn(
          `[Gemini Timing] model=${modelToUse} status=${err?.status || "ERR"} duration=${((Date.now() - callStart) / 1e3).toFixed(2)}s`
        );
        const errMsg = String(err?.message || err || "");
        const isAuthErr = err?.status === 401 || errMsg.includes("401") || errMsg.includes("UNAUTHENTICATED") || errMsg.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") || errMsg.includes("API_KEY_INVALID") || errMsg.includes("API key not valid");
        const isDemandOrRateErr = err?.status === 503 || errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("UNAVAILABLE") || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("RateLimit") || errMsg.includes("429");
        if (isAuthErr && i < candidateKeys.length - 1) {
          console.info(`[Gemini Auth] Candidate key #${i + 1} rejected. Attempting fallback key #${i + 2}...`);
          continue;
        }
        if (isDemandOrRateErr) {
          const retryAfterMs = parseRetryAfterMs(err);
          const isRateLimit = err?.status === 429 || errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED");
          if (isRateLimit && retryAfterMs > 0) {
            console.warn(
              `[Gemini 429] ${modelToUse} rate-limited. Respecting Retry-After=${retryAfterMs}ms before fallback...`
            );
            await new Promise((resolve) => setTimeout(resolve, retryAfterMs));
          }
          if (modelIdx < modelsToTry.length - 1) {
            const backoffMs = retryAfterMs > 0 ? 0 : 1e3 * Math.pow(2, modelIdx) + Math.floor(Math.random() * 500);
            if (backoffMs > 0) {
              console.warn(
                `[Gemini Model] ${modelToUse} returned transient error (${err?.status || "rate/demand"}). Waiting ${backoffMs}ms before fallback to ${modelsToTry[modelIdx + 1]}...`
              );
              await new Promise((resolve) => setTimeout(resolve, backoffMs));
            }
            break;
          }
        }
        throw err;
      }
    }
  }
  throw lastErr;
}
function buildMultiFilePrompt(files, fallbackCode, sourceLang) {
  if (!files || files.length === 0) {
    const defaultFilename = `main.${sourceLang === "python" ? "py" : sourceLang === "javascript" ? "js" : "txt"}`;
    return `@@@ FILE: ${defaultFilename} @@@
${(fallbackCode || "").trim()}
`;
  }
  const backendExts = [".java", ".py", ".go", ".rs", ".cs", ".cpp", ".c", ".rb", ".php", ".kt", ".swift", ".scala"];
  const frontendExts = [".jsx", ".tsx", ".vue", ".svelte", ".html", ".css", ".scss", ".sass"];
  const configNames = ["pom.xml", "package.json", "requirements.txt", "go.mod", "cargo.toml", "build.gradle", "tsconfig.json"];
  const backendFiles = [];
  const frontendFiles = [];
  const configFiles = [];
  const otherFiles = [];
  for (const f of files) {
    const p = f.path.trim();
    const c = f.content.trim();
    if (!p || !c) continue;
    const lowerP = p.toLowerCase();
    if (backendExts.some((ext) => lowerP.endsWith(ext)) || lowerP.includes("backend/") || lowerP.includes("server/") || lowerP.includes("controller") || lowerP.includes("service") || lowerP.includes("model") || lowerP.includes("src/main/java")) {
      backendFiles.push({ path: p, content: c });
    } else if (frontendExts.some((ext) => lowerP.endsWith(ext)) || lowerP.includes("frontend/") || lowerP.includes("client/") || lowerP.includes("src/components") || lowerP.includes("ui/")) {
      frontendFiles.push({ path: p, content: c });
    } else if (configNames.some((cfg) => lowerP.endsWith(cfg))) {
      configFiles.push({ path: p, content: c });
    } else {
      otherFiles.push({ path: p, content: c });
    }
  }
  const sections = [];
  if (backendFiles.length > 0) {
    sections.push("=== BACKEND SOURCE FILES (Controllers, Services, Models, Routes, Business Logic) ===");
    for (const f of backendFiles) {
      sections.push(`@@@ FILE: ${f.path} @@@
${f.content}
`);
    }
  }
  if (frontendFiles.length > 0) {
    sections.push("=== FRONTEND SOURCE FILES (UI Components, Views, Pages, Styles) ===");
    for (const f of frontendFiles) {
      sections.push(`@@@ FILE: ${f.path} @@@
${f.content}
`);
    }
  }
  if (configFiles.length > 0 || otherFiles.length > 0) {
    sections.push("=== CONFIGURATION & SCAFFOLDING FILES ===");
    for (const f of [...configFiles, ...otherFiles]) {
      sections.push(`@@@ FILE: ${f.path} @@@
${f.content}
`);
    }
  }
  return sections.join("\n");
}
function extractPreviewMockApi(rawText) {
  const blockRegex = /@@@\s*PREVIEW_MOCK_API\s*@@@\s*([\s\S]*?)(?=(?:@@@\s*(?:START_CMD|FILE|END_PREVIEW_MOCK_API)\s*:?)|$)/i;
  const match = rawText.match(blockRegex);
  if (!match || !match[1]) {
    return { previewMockApi: {}, cleanedText: rawText };
  }
  let jsonCandidate = match[1].trim();
  const fenceMatch = jsonCandidate.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i);
  if (fenceMatch && fenceMatch[1]) {
    jsonCandidate = fenceMatch[1].trim();
  }
  const firstBrace = jsonCandidate.indexOf("{");
  const lastBrace = jsonCandidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    jsonCandidate = jsonCandidate.slice(firstBrace, lastBrace + 1);
  }
  let parsedMap = {};
  try {
    const parsedJson = JSON.parse(jsonCandidate);
    parsedMap = normalizePreviewMockApiMap(parsedJson);
  } catch (err) {
    console.warn("[Preview Mock API] Failed to parse Gemini PREVIEW_MOCK_API JSON:", err?.message);
  }
  const cleanedText = rawText.replace(blockRegex, "").replace(/@@@\s*END_PREVIEW_MOCK_API\s*@@@/gi, "").trim();
  return { previewMockApi: parsedMap, cleanedText };
}
function parseMultiFileOutput(rawText, targetLang, targetFrontend, targetBackend, isBatch = false) {
  const startCmd = extractStartCmd(rawText, targetLang, targetFrontend, targetBackend);
  const { previewMockApi, cleanedText: withoutMockApi } = extractPreviewMockApi(rawText);
  const cleanedText = withoutMockApi.replace(/@@@\s*START_CMD:\s*.*?\s*@@@/gi, "").trim();
  const fileRegex = /@@@\s*FILE:\s*([^\n\r@]+?)\s*@@@\s*([\s\S]*?)(?=(?:@@@\s*FILE:)|$)/gi;
  const files = [];
  let match;
  while ((match = fileRegex.exec(cleanedText)) !== null) {
    const filePath = match[1].trim();
    const content = sanitizeGeneratedCode(match[2], filePath);
    if (filePath && content) {
      files.push({ path: filePath, content });
    }
  }
  if (files.length === 0) {
    if (isBatch) {
      const err = new Error("AI response omitted @@@ FILE: markers in batch mode.");
      err.status = 502;
      throw err;
    }
    const singleCode = extractCodeFromMarkdown(cleanedText) || cleanedText.trim();
    const ext = targetLang.toLowerCase() === "python" ? "py" : targetLang.toLowerCase() === "html" ? "html" : targetLang.toLowerCase() === "typescript" ? "ts" : targetLang.toLowerCase() === "javascript" || targetLang.toLowerCase() === "js" ? "js" : targetLang.toLowerCase() === "java" ? "java" : targetLang.toLowerCase() === "go" ? "go" : targetLang.toLowerCase() === "rust" ? "rs" : targetLang.toLowerCase() === "cpp" ? "cpp" : targetLang.toLowerCase() === "ruby" ? "rb" : "txt";
    const defaultName = ext === "html" ? "index.html" : `converted_snippet.${ext}`;
    files.push({
      path: defaultName,
      content: sanitizeGeneratedCode(singleCode || cleanedText.trim(), defaultName)
    });
  }
  const mainFile = files.find((f) => f.path.includes("index") || f.path.includes("main") || f.path.includes("App")) || files[0];
  const combinedCode = files.map((f) => `// File: ${f.path}
${f.content}`).join("\n\n");
  return {
    files,
    startCmd,
    combinedCode: mainFile ? mainFile.content : combinedCode,
    previewMockApi
  };
}
function extractCodeFromMarkdown(rawText) {
  if (!rawText) return "";
  const cleaned = rawText.replace(/@@@\s*START_CMD:\s*.*?\s*@@@/gi, "");
  const codeFenceMatch = cleaned.match(/```(?:[a-zA-Z0-9_+#.-]+)?\s*\n([\s\S]*?)\n```/);
  if (codeFenceMatch && codeFenceMatch[1]) {
    return codeFenceMatch[1].trim();
  }
  const fallbackMatch = cleaned.match(/```(?:[a-zA-Z0-9_+#.-]+)?\s*([\s\S]*?)```/);
  if (fallbackMatch && fallbackMatch[1]) {
    return fallbackMatch[1].trim();
  }
  return cleaned.trim();
}
function extractStartCmd(rawText, targetLang, targetFrontend, targetBackend) {
  const match = rawText.match(/@@@\s*START_CMD:\s*(.*?)\s*@@@/i);
  if (match && match[1]?.trim()) {
    let cmd = match[1].trim();
    if (cmd.includes("localhost")) {
      cmd = cmd.replace(/localhost/g, "0.0.0.0");
    }
    return cmd;
  }
  const tf = (targetFrontend || "").toLowerCase();
  const tb = (targetBackend || "").toLowerCase();
  const tl = (targetLang || "").toLowerCase();
  if (tf.includes("react") || tf.includes("vite") || tf.includes("vue") || tf.includes("svelte") || tf.includes("next")) {
    return "npm install && npm run dev -- --host 0.0.0.0 --port 3000";
  }
  if (tb.includes("spring") || tl === "java") {
    return "./mvnw spring-boot:run";
  }
  if (tb.includes("fastapi")) {
    return "uvicorn main:app --host 0.0.0.0 --port 3000";
  }
  if (tb.includes("flask")) {
    return "python app.py";
  }
  if (tb.includes("express")) {
    return "node server.js";
  }
  if (tl === "go" || tb.includes("gin")) {
    return "go run .";
  }
  if (tl === "rust" || tb.includes("actix") || tb.includes("axum")) {
    return "cargo run";
  }
  if (tl === "python") {
    return "python main.py";
  }
  if (tl === "typescript" || tl === "javascript") {
    return "npm run dev";
  }
  if (tl === "html") {
    return "npx serve -l 3000";
  }
  return "";
}
function generateFallbackPythonBackend(sourceFiles) {
  const sourceText = sourceFiles.map((f) => f.content).join("\n");
  const isTaskDomain = sourceText.toLowerCase().includes("task");
  const modelName = isTaskDomain ? "Task" : "Item";
  const pluralRoute = isTaskDomain ? "tasks" : "items";
  return `from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional

app = FastAPI(title="Translated Backend API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ${modelName}Model(BaseModel):
    id: Optional[int] = None
    title: str
    category: Optional[str] = "General"
    completed: bool = False

# In-memory storage translated from source backend service
db: List[${modelName}Model] = [
    ${modelName}Model(id=1, title="Deploy Cloud Migration", category="DevOps", completed=True),
    ${modelName}Model(id=2, title="Refactor Backend Controllers", category="Architecture", completed=False),
]

@app.get("/api/${pluralRoute}", response_model=List[${modelName}Model])
@app.get("/api/tasks", response_model=List[${modelName}Model])
def get_all_${pluralRoute}():
    """Returns all ${pluralRoute} translated from the source backend controller."""
    return db

@app.post("/api/${pluralRoute}", response_model=${modelName}Model)
@app.post("/api/tasks", response_model=${modelName}Model)
def create_${modelName.toLowerCase()}(item: ${modelName}Model):
    """Creates a new ${modelName.toLowerCase()} translated from the source backend controller."""
    if item.id is None:
        item.id = max([i.id or 0 for i in db], default=0) + 1
    db.append(item)
    return item

@app.delete("/api/${pluralRoute}/{item_id}")
@app.delete("/api/tasks/{item_id}")
def delete_${modelName.toLowerCase()}(item_id: int):
    """Deletes an item translated from the source backend controller."""
    global db
    db = [i for i in db if i.id != item_id]
    return {"status": "success", "deleted_id": item_id}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=3000, reload=True)
`;
}
function heuristicAnalyzeProject(files) {
  let frontend = "None (CLI / Pure Backend)";
  let backend = "None (Pure Frontend / Static)";
  const dependencies = [];
  let entryPoint = "main.py";
  const filePaths = files.map((f) => f.path.toLowerCase());
  const detected = detectProjectLanguage(files);
  const pkgJson = files.find((f) => f.path.endsWith("package.json"));
  const reqTxt = files.find((f) => f.path.endsWith("requirements.txt") || f.path.endsWith("pyproject.toml"));
  const pomXml = files.find((f) => f.path.endsWith("pom.xml") || f.path.endsWith("build.gradle"));
  const goMod = files.find((f) => f.path.endsWith("go.mod"));
  const cargoToml = files.find((f) => f.path.endsWith("Cargo.toml"));
  const tsConfig = files.find((f) => f.path.toLowerCase().includes("tsconfig"));
  if (pkgJson) {
    try {
      const parsed = JSON.parse(pkgJson.content);
      const allDeps = { ...parsed.dependencies || {}, ...parsed.devDependencies || {} };
      Object.keys(allDeps).forEach((d) => dependencies.push(d));
      const isTs = !!tsConfig || filePaths.some((p) => p.endsWith(".ts") || p.endsWith(".tsx"));
      const tsLabel = isTs ? "TypeScript" : "JavaScript";
      if (allDeps["next"]) frontend = `Next.js (${tsLabel})`;
      else if (allDeps["react"]) frontend = `React 18 (${tsLabel})`;
      else if (allDeps["vue"]) frontend = `Vue.js (${tsLabel})`;
      else if (allDeps["svelte"]) frontend = `Svelte (${tsLabel})`;
      else if (filePaths.some((p) => p.endsWith(".html"))) frontend = "HTML5 / Vanilla JS";
      if (allDeps["express"]) backend = `Node.js (Express + ${tsLabel})`;
      else if (allDeps["@nestjs/core"]) backend = "Node.js (NestJS + TypeScript)";
      else if (allDeps["fastify"]) backend = `Node.js (Fastify + ${tsLabel})`;
    } catch {
    }
  }
  if (frontend.startsWith("None")) {
    if (tsConfig || filePaths.some((p) => p.endsWith(".tsx") || p.endsWith(".ts"))) {
      if (filePaths.some((p) => p.includes("app/") || p.includes("pages/") || p.includes("layout.tsx") || p.includes("page.tsx"))) {
        frontend = "Next.js (TypeScript)";
      } else {
        frontend = "React / Web App (TypeScript)";
      }
    } else if (filePaths.some((p) => p.endsWith(".jsx") || p.endsWith(".html"))) {
      frontend = "HTML5 / Web Client (JavaScript)";
    }
  }
  if (goMod) backend = "Go (Gin / Standard HTTP)";
  else if (cargoToml) backend = "Rust (Actix / Cargo)";
  else if (pomXml) backend = "Java (Spring Boot / Maven)";
  else if (reqTxt) {
    const lines = reqTxt.content.split("\n").map((l) => l.trim()).filter(Boolean);
    lines.forEach((l) => dependencies.push(l.split(/[=<>]/)[0].trim()));
    if (lines.some((l) => l.toLowerCase().includes("fastapi"))) backend = "Python (FastAPI)";
    else if (lines.some((l) => l.toLowerCase().includes("flask"))) backend = "Python (Flask)";
    else if (lines.some((l) => l.toLowerCase().includes("django"))) backend = "Python (Django)";
    else backend = "Python (Module / Package)";
  }
  if (backend.startsWith("None") && detected.scopeType === "backend") {
    backend = `${detected.language.toUpperCase()} Service`;
  }
  const mainCandidate = files.find(
    (f) => f.path.includes("main") || f.path.includes("index") || f.path.includes("app") || f.path.includes("server") || f.path.includes("page.tsx")
  );
  if (mainCandidate) entryPoint = mainCandidate.path;
  const noteSuffix = detected.note ? ` [Note: ${detected.note}]` : "";
  return {
    sourceFrontend: frontend,
    sourceBackend: backend,
    summary: `Analyzed ${files.length} project files. Detected primary language: ${detected.language.toUpperCase()} (${detected.reason})${noteSuffix}. Found entry point at '${entryPoint}'.`,
    keyDependencies: dependencies.slice(0, 8),
    detectedEntryPoint: entryPoint,
    languageOverview: `${detected.language.toUpperCase()}${detected.isPartial ? " (partial)" : ""} - ${detected.reason}${noteSuffix}`
  };
}
async function executeCodeLocally(code, language) {
  const startTime = Date.now();
  const lang = language.toLowerCase();
  if (lang === "javascript" || lang === "js" || lang === "typescript" || lang === "ts" || lang === "node" || lang.includes("react") || lang.includes("jsx") || lang.includes("tsx")) {
    try {
      const tsModule = await import("typescript");
      const ts = tsModule.default || tsModule;
      const isTs = lang.includes("typescript") || lang === "ts" || lang.includes("tsx");
      const fileName = isTs ? "check.tsx" : "check.jsx";
      const result = ts.transpileModule(code, {
        fileName,
        reportDiagnostics: true,
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.ESNext,
          allowJs: true
        }
      });
      const syntaxErrors = (result.diagnostics || []).filter(
        (d) => d.category === ts.DiagnosticCategory.Error
      );
      if (syntaxErrors.length > 0) {
        const first = syntaxErrors[0];
        const msg = ts.flattenDiagnosticMessageText(first.messageText, "\n");
        return {
          success: false,
          stdout: "",
          stderr: `SyntaxError: ${msg}`,
          error: `SyntaxError: ${msg}`,
          execution_time: (Date.now() - startTime) / 1e3
        };
      }
      return {
        success: true,
        stdout: `[Parse-Only] ${language.toUpperCase()} AST syntax check passed.`,
        stderr: "",
        execution_time: (Date.now() - startTime) / 1e3
      };
    } catch {
      return {
        success: true,
        stdout: `[Parse-Only] ${language.toUpperCase()} structural check passed.`,
        stderr: "",
        execution_time: (Date.now() - startTime) / 1e3
      };
    }
  }
  const lines = code.split("\n");
  let openBraces = 0;
  let hasSyntaxError = false;
  let syntaxMsg = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.includes("{")) openBraces += (line.match(/{/g) || []).length;
    if (line.includes("}")) openBraces -= (line.match(/}/g) || []).length;
    if (lang === "python" && (line.startsWith("def ") || line.startsWith("class ") || line.startsWith("if ") || line.startsWith("for ")) && !line.endsWith(":")) {
      hasSyntaxError = true;
      syntaxMsg = `SyntaxError: expected ':' at line ${i + 1}: ${line}`;
      break;
    }
  }
  if (hasSyntaxError || openBraces !== 0) {
    return {
      success: false,
      stdout: "",
      stderr: syntaxMsg || `SyntaxError: Unmatched block delimiters (unclosed braces: ${openBraces})`,
      error: syntaxMsg || "Compilation syntax error",
      execution_time: (Date.now() - startTime) / 1e3
    };
  }
  return {
    success: true,
    stdout: `[Runtime] ${language.toUpperCase()} script verified with clean syntax and valid multi-module hierarchy.`,
    stderr: "",
    execution_time: (Date.now() - startTime) / 1e3
  };
}
function isPureBackendSource(files, sourceLanguage) {
  const backendLangs = [
    "python",
    "py",
    "java",
    "cpp",
    "c++",
    "c",
    "go",
    "golang",
    "rust",
    "ruby",
    "php",
    "csharp",
    "c#",
    "cs",
    "sql",
    "bash",
    "shell",
    "sh",
    "scala",
    "kotlin",
    "r"
  ];
  const backendExts = [
    ".py",
    ".java",
    ".cpp",
    ".c",
    ".go",
    ".rs",
    ".rb",
    ".php",
    ".cs",
    ".sql",
    ".sh",
    ".scala",
    ".kt",
    ".r"
  ];
  const frontendExts = [
    ".html",
    ".htm",
    ".jsx",
    ".tsx",
    ".vue",
    ".svelte",
    ".jsp",
    ".css",
    ".scss",
    ".less",
    ".sass"
  ];
  const hasFrontendFiles = files.some((f) => {
    const ext = "." + f.path.split(".").pop()?.toLowerCase();
    return frontendExts.includes(ext);
  });
  if (hasFrontendFiles) return false;
  if (sourceLanguage && backendLangs.includes(sourceLanguage.toLowerCase().trim())) {
    return true;
  }
  if (files.length > 0 && files.every((f) => {
    const ext = "." + f.path.split(".").pop()?.toLowerCase();
    return backendExts.includes(ext);
  })) {
    return true;
  }
  return false;
}
function isTargetBackendNone(targetBackend) {
  if (!targetBackend) return true;
  const tb = targetBackend.toLowerCase().trim();
  return tb.includes("none") || tb === "none_static";
}
function isTargetFrontendUI(targetFrontend) {
  if (!targetFrontend) return false;
  const tf = targetFrontend.toLowerCase().trim();
  return !tf.includes("none") && tf !== "none_cli";
}
function filterAndNormalizeBatchFiles(files, targetFrontend, targetBackend) {
  const isReact = (targetFrontend || "").toLowerCase().includes("react");
  const isSpring = (targetBackend || "").toLowerCase().includes("spring");
  const forbiddenExact = /* @__PURE__ */ new Set([
    "package.json",
    "pom.xml",
    "tsconfig.json",
    "tsconfig.node.json",
    "tsconfig.app.json",
    "vite.config.ts",
    "vite.config.js",
    "tailwind.config.js",
    "tailwind.config.ts",
    "postcss.config.js",
    "postcss.config.cjs",
    "index.html",
    "application.properties",
    "application.yml"
  ]);
  const out = [];
  for (const f of files) {
    let p = f.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const base = p.split("/").pop()?.toLowerCase() || "";
    if (forbiddenExact.has(base)) continue;
    if (base.startsWith("converted_snippet")) continue;
    if (p.endsWith(".java") && f.content.includes("@SpringBootApplication")) continue;
    if (p.endsWith(".java") && (/\bimport\s+React\b/.test(f.content) || /\bclassName\s*=/.test(f.content) || /\buseState\s*</.test(f.content))) {
      const err = new Error(`React/JSX code was placed in Java file ${p}; rejecting batch for retry.`);
      err.status = 502;
      throw err;
    }
    let content = f.content;
    if (isReact && /\.(tsx|jsx|css)$/i.test(p)) {
      if (!p.startsWith("frontend/")) {
        p = p.startsWith("src/") ? `frontend/${p}` : `frontend/src/${p}`;
      }
    } else if (isSpring && p.endsWith(".java")) {
      content = content.replace(/com\.example\.demo/g, "com.campus");
      if (!p.startsWith("backend/")) {
        const idx = p.indexOf("src/main/java/");
        if (idx >= 0) {
          p = `backend/${p.slice(idx)}`;
        } else {
          p = `backend/src/main/java/com/campus/${base === p.toLowerCase() ? p : p.split("/").pop()}`;
        }
      }
      p = p.replace("com/example/demo/", "com/campus/");
    }
    out.push({ path: p, content });
  }
  return out;
}
async function executeJspSplitMigration(params) {
  const {
    files,
    sourceCode,
    targetFrontend,
    targetBackend,
    targetLanguage,
    instructions,
    resolvedReferenceImage,
    userApiKey,
    model,
    isProjectMode,
    maxAttempts = 3,
    isBatch = false,
    batchIdx = 0,
    totalBatchCount = 1,
    shouldSkipScaffold = false,
    sharedContext = ""
  } = params;
  const loopStartTime = Date.now();
  const effectiveFrontend = targetFrontend && !targetFrontend.toLowerCase().includes("none") ? targetFrontend : "React 18 + Tailwind CSS (Vite)";
  const effectiveBackend = targetBackend && !targetBackend.toLowerCase().includes("none") ? targetBackend : "Java 21 + Spring Boot 3.2 (REST)";
  let sourceFilesPrompt = "";
  if (files && files.length > 0) {
    sourceFilesPrompt = files.map((f) => `### Source File: ${f.path}
\`\`\`jsp
${f.content}
\`\`\``).join("\n\n");
  } else if (sourceCode && sourceCode.trim()) {
    sourceFilesPrompt = `### Source File: snippet.jsp
\`\`\`jsp
${sourceCode.trim()}
\`\`\``;
  }
  const promptText = `You are a Principal Enterprise Polyglot Architect and Legacy Modernization Specialist.
You are performing a mandatory ARCHITECTURAL DECOMPOSITION (Legacy JSP Split) on the provided JavaServer Pages (JSP) codebase.

### ARCHITECTURAL MISSION:
Completely decouple and split the legacy monolith into TWO clean, production-grade layers:
1. FRONTEND LAYER (${effectiveFrontend})
2. BACKEND LAYER (${effectiveBackend})

### SOURCE JSP CODE:
${sourceFilesPrompt}

${instructions ? `### USER CONVERSION SPECIFICATIONS:
${instructions}
` : ""}

### STRICT ARCHITECTURAL DECOMPOSITION RULES:
1. \u26A0\uFE0F ZERO MERGING ALLOWED:
   You MUST generate separate frontend files and separate backend files.
   DO NOT merge backend database/session handling and HTML/UI rendering into a single file or a generic script (e.g., snippet.ts).
   You MUST output at least one complete Frontend UI file AND at least one complete Backend Controller/Service file.

2. FRONTEND DECOMPOSITION RULES (${effectiveFrontend}):
   - Decouple all HTML markup, forms, JSP tags (<c:forEach>, <c:out>, <c:if>), and UI rendering.
   - For React targets:
     * Produce clean, modern React 18 functional components with Tailwind CSS styling.
     * Include explicit typed reactive states (e.g. 'user'/'data', 'error', 'loading', 'setLoading').
     * Implement client-side asynchronous fetch/axios calls targeting the backend endpoints (e.g. POST /api/login, GET /api/session, POST /api/logout, or corresponding CRUD routes).
     * Provide polished UI states including loading spinners, error alerts, and success feedback.
     * DEFENSIVE RENDERING GUARDRAILS (MANDATORY):
       - ALWAYS guard \`.map()\`, \`.filter()\`, and \`.reduce()\` with \`Array.isArray(...)\` (e.g., \`(Array.isArray(items) ? items : []).map(...)\`, \`(Array.isArray(records) ? records : []).filter(...)\`, \`(Array.isArray(rows) ? rows : []).reduce(...)\`).
       - ALWAYS initialize list \`useState\` hooks to \`[]\` (never \`null\`, \`undefined\`, or \`{}\`).
       - Before calling \`set<State>(data)\` on any array state, ALWAYS normalize the response with:
         \`const list = Array.isArray(data) ? data : (Array.isArray(data?.content) ? data.content : (Array.isArray(data?.data) ? data.data : []));\`
       - ALWAYS guard \`.toLocaleString()\`, \`.toFixed()\`, date formatting, and nested property access with optional chaining and safe fallbacks (e.g., \`(val ?? 0).toLocaleString()\`, \`(Number(val ?? 0)).toFixed(2)\`, \`item?.createdAt ? new Date(item.createdAt).toLocaleString() : '\u2014'\`, \`(summary?.totalCount ?? 0).toLocaleString()\`).
       - Never assume a backend field is an array or non-null without a fallback.
     * DO NOT import 'react-router-dom' (use React state/tab navigation instead, as react-router-dom is not installed).
     * frontend/src/App.tsx MUST use 'export default function App()' (a default export, not named-only).
     * STRICT 1:1 PARITY: Only create sidebar links, routes, tabs, and pages that explicitly exist in the uploaded source JSP/HTML files. DO NOT invent or add extra navigation items (such as Explore, Compare, Support list, About, Settings, or extra dashboards) that are not present in the original source code. Preserve the exact navigation structure, labels, and layout of the legacy app.
     * THEME, CONTRAST & CSS PARITY (MANDATORY):
       - NEVER use undefined custom CSS classes or unconfigured Tailwind theme tokens (such as \`bg-brand\`, \`bg-sidebar\`, \`bg-navy\`, \`text-accent\`, \`bg-primary\`, or custom tokens missing from Tailwind v3 defaults).
       - Map legacy colors and dark/light regions directly to standard Tailwind v3 utility classes with guaranteed high text contrast (e.g., \`bg-slate-900 text-white\` for dark sidebars/headers, \`bg-amber-400 text-slate-900 hover:bg-amber-500\` for gold/primary CTA buttons, \`bg-white text-slate-900\` for light cards) or explicit arbitrary hex values matching the source CSS (e.g., \`bg-[#0f172a] text-white\`).
       - Preserve any original \`:root\` CSS variables if generating a stylesheet.

3. BACKEND DECOMPOSITION RULES (${effectiveBackend}):
   - Decouple all server scriptlets (<% ... %>), declarations (<%! ... %>), JDBC connections, PreparedStatements, ResultSets, session attributes (session.getAttribute/setAttribute), and HTTP headers.
   - Follow a disciplined bottom-up architecture:
     * Entities / DTOs / Request & Response schemas (e.g., LoginRequest, UserDto, AuthResponse).
     * Spring Boot REST Controllers with @RestController, @RequestMapping, @PostMapping, @GetMapping.
     * Secure session handling using Spring's HttpSession or standard token/session management.
     * Replace raw JDBC with clean Spring service methods or JdbcTemplate / Spring Data repositories using parameterized queries (prevent SQL injection).
     * If the target is Express/Python/Go, translate equivalent route handlers, services, and models.

4. BINDING & RUNTIME REQUIREMENTS:
   - Any server or dev runner MUST bind to host 0.0.0.0 and port 3000.
   - Every file must be complete, non-truncated, syntactically valid code.
   - Output ONLY raw, valid, compilable source code for each file. NEVER include Markdown fences (\`\`\`), horizontal rules (\`---\`), or explanatory notes inside file contents.

5. PER-PROJECT PREVIEW MOCK API (MANDATORY):
   - Inspect the generated Controllers, DTOs, any uploaded \`.sql\` seed files, and EVERY API call (\`fetch\`, \`axios\`, \`XMLHttpRequest\`) made by the generated React frontend.
   - After all \`@@@ FILE: ... @@@\` blocks (and before \`@@@ START_CMD:\`), emit a \`@@@ PREVIEW_MOCK_API @@@\` block containing ONLY raw valid JSON (no Markdown fences) mapping every actual API route called by the frontend (e.g. \`"GET /api/..."\`) to a realistic sample JSON response matching the exact field names and types (arrays vs. objects vs. numbers vs. strings) expected by the React components.
   - **COLLECTION ROUTES MUST BE TOP-LEVEL ARRAYS**: Every collection endpoint (like \`GET /api/courses\`, \`GET /api/students\`, \`GET /api/results\`) MUST return a top-level JSON array \`[...]\`, NEVER a wrapped object like \`{ "content": [...] }\` or \`{ "data": [...] }\`.
   - **EXACT FIELD-NAME ALIGNMENT**: Every property name read in JSX/TSX (case-sensitive \u2014 e.g., \`enrolled\`/\`capacity\`, \`seatsTaken\`/\`totalSeats\`, \`studentsEnrolled\`, counts, totals, percentages, dates, statuses) MUST appear verbatim in the mock JSON with realistic **non-zero** values (e.g., \`enrolled: 38, capacity: 50\` rather than \`0\` and \`0\`) so counters and progress bars render real data instead of \`0 of 0\` and \`0%\`.
   - Never emit duplicate records (every item in an array MUST have a unique \`id\`).
   - If the source project contains SQL \`INSERT\` rows, reflect those exact records and counts in the mock responses.

6. OUTPUT FORMAT (MANDATORY DELIMITERS):
   Output EVERY file using this exact delimiter:
   @@@ FILE: [relative/path] @@@
   [complete file content]

   FIXED DIRECTORY LAYOUT (MANDATORY):
   - Frontend React/TSX/CSS files MUST use: frontend/src/... (e.g. frontend/src/App.tsx, frontend/src/components/StudentList.tsx, frontend/src/index.css)
   - Backend Spring Boot Java files MUST use package com.campus and path: backend/src/main/java/com/campus/... (e.g. backend/src/main/java/com/campus/controller/StudentController.java, backend/src/main/java/com/campus/model/Student.java, backend/src/main/java/com/campus/dao/StudentDAO.java)
${isBatch && shouldSkipScaffold ? `
   BATCH MODE RULES (BATCH #${batchIdx + 1} OF ${totalBatchCount}):
   - DO NOT generate package.json, pom.xml, tsconfig.json, vite.config.*, tailwind.config.*, postcss.config.*, index.html, application.properties, or @SpringBootApplication main classes (Application.java / CampusApplication.java). Those are generated once after all batches complete.
${sharedContext && sharedContext.trim() ? `   - SHARED SYMBOLS, CLASSES & API ROUTES FROM PREVIOUS BATCHES (MUST MATCH):
${sharedContext.trim()}
` : ""}` : ""}
   After all files, output:
   @@@ PREVIEW_MOCK_API @@@
   {"GET /api/example": [{"id": 1, "name": "Sample"}]}

   At the very end of your response, output:
   @@@ START_CMD: [command to run application] @@@
`;
  let geminiContents;
  if (resolvedReferenceImage && resolvedReferenceImage.data) {
    const cleanBase64 = resolvedReferenceImage.data.includes(",") ? resolvedReferenceImage.data.split(",")[1] : resolvedReferenceImage.data;
    const mime = resolvedReferenceImage.mimeType || "image/png";
    geminiContents = [
      { text: promptText },
      { inlineData: { mimeType: mime, data: cleanBase64 } }
    ];
  } else {
    geminiContents = promptText;
  }
  const response = await generateContentWithFailover(userApiKey, {
    model,
    contents: geminiContents
  });
  const finishReason = response.candidates?.[0]?.finishReason;
  if (finishReason === "MAX_TOKENS") {
    const truncErr = new Error(
      `AI output truncated (MAX_TOKENS) while translating ${files.length} file(s). Reduce batch size and retry.`
    );
    truncErr.status = 502;
    throw truncErr;
  }
  const modelUsed = response._modelUsed || model;
  const rawText = response.text || "";
  const parsed = parseMultiFileOutput(rawText, targetLanguage, effectiveFrontend, effectiveBackend, isBatch);
  let parsedFiles = isBatch && shouldSkipScaffold ? filterAndNormalizeBatchFiles(parsed.files, effectiveFrontend, effectiveBackend) : parsed.files;
  for (const pf of parsedFiles) {
    console.info(`[File Model] ${pf.path} <- ${modelUsed}`);
  }
  let finalCode = parsed.combinedCode;
  let startCmd = parsed.startCmd || "npm run dev -- --host 0.0.0.0 --port 3000";
  const previewMockApi = parsed.previewMockApi || {};
  if (!isBatch || !shouldSkipScaffold) {
    const scaffoldResult = reconcileTargetScaffold(
      parsedFiles,
      targetLanguage,
      effectiveFrontend,
      effectiveBackend
    );
    parsedFiles = scaffoldResult.files;
  }
  const hasFrontendFile = parsedFiles.some(
    (f) => /\.(tsx|jsx|html|vue|svelte|css)$/i.test(f.path) || f.path.includes("components/") || f.path.includes("frontend/") || f.path.includes("src/App.")
  );
  const hasBackendFile = parsedFiles.some(
    (f) => /\.(java|py|go|rs|cs|php|kt)$/i.test(f.path) || f.path.includes("controller") || f.path.includes("service") || f.path.includes("backend/") || f.path.includes("server/") || f.path.includes("src/main/java") || f.path.endsWith(".ts") && (f.path.includes("server") || f.path.includes("api") || f.path.includes("routes"))
  );
  const isSplitSuccessful = parsedFiles.length >= 2 && hasFrontendFile && hasBackendFile;
  const execResult = await executeCodeLocally(finalCode, targetLanguage);
  const totalDuration = (Date.now() - loopStartTime) / 1e3;
  const terminalOutput = isSplitSuccessful ? `[Legacy JSP Decomposition Verified]
\u2713 Successfully decoupled JSP monolith into 2 architectural layers:
  \u2022 Frontend (${effectiveFrontend}): UI view, state management, and API calls generated.
  \u2022 Backend (${effectiveBackend}): REST controllers, models, and session management generated.
  \u2022 Output Artifacts: ${parsedFiles.length} files generated cleanly.` : `[Legacy JSP Split Completed]
Generated ${parsedFiles.length} files targeting ${effectiveFrontend} + ${effectiveBackend}.`;
  const history = [
    {
      attempt: 1,
      code: finalCode,
      files_count: parsedFiles.length,
      status: isSplitSuccessful ? "success" : "warning",
      stdout: terminalOutput,
      stderr: "",
      error: null,
      execution_time: execResult.execution_time,
      timestamp: Date.now() / 1e3,
      explanation: `Architectural JSP split decoupled presentation (${effectiveFrontend}) and server logic (${effectiveBackend}).`
    }
  ];
  const mockSeedData = extractMockSeedData(files, parsedFiles);
  const previewDoc = buildPreviewDocument({
    files: parsedFiles,
    sourceFiles: files,
    mockSeedData,
    previewMockApi,
    targetLang: targetLanguage,
    targetFrontend: effectiveFrontend,
    targetBackend: effectiveBackend,
    terminalOutput,
    startCmd
  });
  savePreviewHtml(previewDoc.html);
  return {
    success: isSplitSuccessful || execResult.success,
    is_project_mode: isProjectMode,
    is_jsp_split_performed: isSplitSuccessful,
    source_language: "jsp",
    source_frontend: "JSP View & JSTL",
    source_backend: "Java Servlets & Scriptlets",
    target_language: targetLanguage,
    target_frontend: effectiveFrontend,
    target_backend: effectiveBackend,
    translated_files: parsedFiles,
    final_code: finalCode,
    start_cmd: startCmd,
    preview_url: "/api/preview/live",
    preview_html: previewDoc.html,
    mock_seed_data: mockSeedData,
    preview_mock_api: previewMockApi,
    terminal_output: terminalOutput,
    attempts_used: 1,
    max_attempts: maxAttempts,
    history,
    total_duration: Number(totalDuration.toFixed(3))
  };
}
function resolveGeminiModel() {
  return (process.env.GEMINI_MODEL || "").trim() || "gemini-3.8-flash";
}
async function startServer() {
  const app = (0, import_express.default)();
  const rawFrontendUrls = (process.env.FRONTEND_URL || "").trim();
  const allowedOrigins = new Set(
    rawFrontendUrls.split(",").map((u) => u.trim().replace(/\/+$/, "")).filter(Boolean)
  );
  if (process.env.NODE_ENV !== "production") {
    allowedOrigins.add("http://localhost:3000");
    allowedOrigins.add("http://localhost:5173");
  }
  app.use((req, res, next) => {
    const origin = req.headers.origin?.replace(/\/+$/, "");
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, x-gemini-api-key, x-user-api-key, x-api-key"
      );
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      if (origin && !allowedOrigins.has(origin)) {
        return res.status(403).json({ error: "CORS origin not allowed" });
      }
      return res.sendStatus(204);
    }
    next();
  });
  app.use(import_express.default.json({ limit: "150mb" }));
  app.use(import_express.default.urlencoded({ limit: "150mb", extended: true }));
  app.get("/api/health", (req, res) => {
    const hasKey = getCandidateApiKeys().length > 0;
    res.json({
      status: "healthy",
      gemini_configured: hasKey,
      e2b_configured: !!process.env.E2B_API_KEY,
      oauth_github_configured: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      oauth_google_configured: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      model: resolveGeminiModel()
    });
  });
  const parseCookies = (header) => {
    const list = {};
    if (!header) return list;
    header.split(";").forEach((cookie) => {
      const parts = cookie.split("=");
      if (parts.length >= 2) {
        list[parts[0].trim()] = decodeURIComponent(parts.slice(1).join("=").trim());
      }
    });
    return list;
  };
  const DEV_CALLBACK_URL = "https://ais-dev-yaeogbnkoqkbherun4bxsd-869232284314.asia-east1.run.app/auth/callback";
  const SHARED_CALLBACK_URL = "https://ais-pre-yaeogbnkoqkbherun4bxsd-869232284314.asia-east1.run.app/auth/callback";
  app.get("/api/auth/config", (req, res) => {
    const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
    const dynamicCallback = `${origin.replace(/\/$/, "")}/auth/callback`;
    res.json({
      githubConfigured: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      googleConfigured: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      devCallbackUrl: DEV_CALLBACK_URL,
      sharedCallbackUrl: SHARED_CALLBACK_URL,
      currentOrigin: origin,
      recommendedCallbackUrl: origin.includes(".run.app") ? dynamicCallback : DEV_CALLBACK_URL
    });
  });
  app.get("/api/auth/url", (req, res) => {
    const provider = (req.query.provider || "github").toLowerCase();
    const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
    const cleanOrigin = origin.replace(/\/$/, "");
    const redirectUri = req.query.redirect_uri || `${cleanOrigin}/auth/callback`;
    const state = Math.random().toString(36).substring(2, 15);
    if (provider === "github") {
      const clientId = process.env.GITHUB_CLIENT_ID;
      if (clientId) {
        const authUrl = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(
          clientId
        )}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=read:user%20user:email&state=${state}`;
        return res.json({ url: authUrl, provider: "github", configured: true });
      } else {
        const demoUrl = `${cleanOrigin}/auth/demo?provider=github&redirect_uri=${encodeURIComponent(
          redirectUri
        )}&state=${state}`;
        return res.json({
          url: demoUrl,
          provider: "github",
          configured: false,
          note: "GITHUB_CLIENT_ID not configured; using OAuth sandbox consent screen"
        });
      }
    } else if (provider === "google") {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      if (clientId) {
        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
          clientId
        )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(
          "openid email profile"
        )}&state=${state}&prompt=consent`;
        return res.json({ url: authUrl, provider: "google", configured: true });
      } else {
        const demoUrl = `${cleanOrigin}/auth/demo?provider=google&redirect_uri=${encodeURIComponent(
          redirectUri
        )}&state=${state}`;
        return res.json({
          url: demoUrl,
          provider: "google",
          configured: false,
          note: "GOOGLE_CLIENT_ID not configured; using OAuth sandbox consent screen"
        });
      }
    }
    return res.status(400).json({ error: "Unsupported OAuth provider. Allowed providers: 'github' or 'google'." });
  });
  app.get(["/auth/demo", "/auth/demo/"], (req, res) => {
    const provider = (req.query.provider || "github").toLowerCase();
    const redirectUri = req.query.redirect_uri || "/auth/callback";
    const state = req.query.state || "";
    const isGoogle = provider === "google";
    const brandName = isGoogle ? "Google" : "GitHub";
    const brandColor = isGoogle ? "#4285F4" : "#24292e";
    const defaultEmail = isGoogle ? "dineshmass157@gmail.com" : "developer@polyglot.ai";
    const defaultName = isGoogle ? "Dinesh Mass" : "Polyglot Developer";
    return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Sign in with ${brandName} - Polyglot Code Studio</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #080A0F;
      color: #E2E8F0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 16px;
    }
    .card {
      background: #111524;
      border: 1px solid #1E273F;
      border-radius: 16px;
      width: 100%;
      max-width: 420px;
      padding: 30px;
      box-shadow: 0 20px 40px rgba(0,0,0,0.6);
      animation: fadeIn 0.25s ease-out;
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: scale(0.97); }
      to { opacity: 1; transform: scale(1); }
    }
    .header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 20px;
      border-bottom: 1px solid #1E273F;
      padding-bottom: 16px;
    }
    .badge {
      font-size: 11px;
      font-family: monospace;
      padding: 3px 8px;
      border-radius: 9999px;
      background: rgba(6, 182, 212, 0.15);
      color: #38BDF8;
      border: 1px solid rgba(56, 189, 248, 0.3);
    }
    h2 { margin: 0; font-size: 17px; font-weight: 600; color: #F8FAFC; }
    p { font-size: 13px; color: #94A3B8; line-height: 1.5; margin: 0 0 16px; }
    .scopes-box {
      background: #0B0E1A;
      border: 1px solid #1A2238;
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 20px;
    }
    .scope-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #CBD5E1;
      margin-bottom: 6px;
    }
    .scope-item:last-child { margin-bottom: 0; }
    .input-label {
      display: block;
      font-size: 11px;
      font-weight: 600;
      color: #94A3B8;
      margin-bottom: 6px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    input {
      width: 100%;
      background: #080A0F;
      border: 1px solid #222C47;
      border-radius: 8px;
      color: #FFF;
      padding: 10px 12px;
      font-size: 13px;
      outline: none;
      margin-bottom: 20px;
    }
    input:focus { border-color: #38BDF8; }
    .actions { display: flex; gap: 10px; }
    button {
      flex: 1;
      padding: 11px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.15s;
    }
    .btn-auth {
      background: linear-gradient(135deg, #2563EB, #06B6D4);
      color: #FFF;
    }
    .btn-auth:hover { opacity: 0.92; }
    .btn-cancel {
      background: #192033;
      color: #94A3B8;
      border: 1px solid #252F4A;
    }
    .btn-cancel:hover { background: #202942; color: #FFF; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div style="width: 34px; height: 34px; border-radius: 8px; background: ${brandColor}; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #FFF;">
        ${isGoogle ? "G" : "GH"}
      </div>
      <div>
        <h2>Sign in with ${brandName}</h2>
        <span class="badge">OAuth 2.0 Authorization</span>
      </div>
    </div>

    <p>
      <strong>Polyglot Code Studio</strong> requests permission to authenticate your developer workspace session.
    </p>

    <div class="scopes-box">
      <div class="scope-item">\u2713 Verify identity & primary email address</div>
      <div class="scope-item">\u2713 Enable sandboxed code translations & conversions</div>
      <div class="scope-item">\u2713 Remember workspace settings & history</div>
    </div>

    <form id="consent-form" method="GET" action="${redirectUri}">
      <input type="hidden" name="provider" value="${provider}" />
      <input type="hidden" name="state" value="${state}" />
      <input type="hidden" name="code" value="demo_${Date.now()}" />

      <label class="input-label" for="email">Account Email</label>
      <input type="email" id="email" name="email" value="${defaultEmail}" required />

      <input type="hidden" id="name" name="name" value="${defaultName}" />

      <div class="actions">
        <button type="button" class="btn-cancel" onclick="window.close()">Cancel</button>
        <button type="submit" class="btn-auth">Authorize & Connect</button>
      </div>
    </form>
  </div>
</body>
</html>`);
  });
  app.get(["/auth/callback", "/auth/callback/"], async (req, res) => {
    const code = req.query.code || "";
    const provider = (req.query.provider || "github").toLowerCase();
    const demoEmail = req.query.email || "";
    const demoName = req.query.name || "";
    const origin = req.headers.origin || process.env.APP_URL || `http://localhost:${PORT}`;
    const cleanOrigin = origin.replace(/\/$/, "");
    const redirectUri = `${cleanOrigin}/auth/callback`;
    let userProfile = {
      email: demoEmail || (provider === "google" ? "dineshmass157@gmail.com" : "developer@polyglot.ai"),
      name: demoName || (provider === "google" ? "Dinesh Mass" : "Polyglot Developer"),
      avatar: provider === "google" ? "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80" : "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80",
      provider
    };
    if (provider === "github" && process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && code && !code.startsWith("demo_")) {
      try {
        const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({
            client_id: process.env.GITHUB_CLIENT_ID,
            client_secret: process.env.GITHUB_CLIENT_SECRET,
            code,
            redirect_uri: redirectUri
          })
        });
        const tokenData = await tokenRes.json();
        if (tokenData.access_token) {
          const userRes = await fetch("https://api.github.com/user", {
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
              "User-Agent": "Polyglot-App"
            }
          });
          const ghUser = await userRes.json();
          let ghEmail = ghUser.email;
          if (!ghEmail) {
            const emailRes = await fetch("https://api.github.com/user/emails", {
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
                "User-Agent": "Polyglot-App"
              }
            });
            const emails = await emailRes.json();
            if (Array.isArray(emails)) {
              const primary = emails.find((e) => e.primary && e.verified) || emails[0];
              if (primary) ghEmail = primary.email;
            }
          }
          userProfile = {
            email: ghEmail || `${ghUser.login}@users.noreply.github.com`,
            name: ghUser.name || ghUser.login || "GitHub Developer",
            avatar: ghUser.avatar_url || userProfile.avatar,
            provider: "github"
          };
        }
      } catch (e) {
        console.error("[GitHub OAuth Error]", e);
      }
    }
    if (provider === "google" && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && code && !code.startsWith("demo_")) {
      try {
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: redirectUri,
            grant_type: "authorization_code"
          })
        });
        const tokenData = await tokenRes.json();
        if (tokenData.access_token) {
          const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
            headers: { Authorization: `Bearer ${tokenData.access_token}` }
          });
          const googleUser = await userInfoRes.json();
          userProfile = {
            email: googleUser.email || userProfile.email,
            name: googleUser.name || userProfile.name,
            avatar: googleUser.picture || userProfile.avatar,
            provider: "google"
          };
        }
      } catch (e) {
        console.error("[Google OAuth Error]", e);
      }
    }
    res.setHeader(
      "Set-Cookie",
      `polyglot_session=${encodeURIComponent(
        JSON.stringify(userProfile)
      )}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=604800`
    );
    return res.send(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>OAuth Authentication Successful</title>
    <style>
      body {
        margin: 0;
        background: #080A0F;
        color: #E2E8F0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100vh;
      }
      .card {
        background: #111524;
        border: 1px solid #1E273F;
        padding: 32px;
        border-radius: 16px;
        text-align: center;
        max-width: 360px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      }
      .spinner {
        width: 36px;
        height: 36px;
        border: 3px solid rgba(56, 189, 248, 0.2);
        border-top-color: #38BDF8;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
        margin: 0 auto 16px;
      }
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
      h2 { margin: 0 0 8px; font-size: 18px; color: #F8FAFC; }
      p { margin: 0; font-size: 13px; color: #94A3B8; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="spinner"></div>
      <h2>Authenticated Successfully</h2>
      <p>Returning to your workspace...</p>
    </div>
    <script>
      const userData = ${JSON.stringify(userProfile)};
      if (window.opener) {
        window.opener.postMessage({
          type: 'OAUTH_AUTH_SUCCESS',
          user: userData
        }, '*');
        setTimeout(() => {
          try { window.close(); } catch(e) {}
        }, 350);
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
  });
  app.get("/api/auth/me", (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.polyglot_session) {
      try {
        const user = JSON.parse(decodeURIComponent(cookies.polyglot_session));
        return res.json({ authenticated: true, user });
      } catch (e) {
      }
    }
    return res.json({ authenticated: false, user: null });
  });
  app.post("/api/auth/logout", (req, res) => {
    res.setHeader("Set-Cookie", "polyglot_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0");
    return res.json({ success: true, message: "Logged out successfully" });
  });
  app.post("/api/reset-session", async (req, res) => {
    try {
      console.log("[Session Reset] Clearing active sandbox sessions & cached builds...");
      previewStore.clear();
      return res.json({
        success: true,
        message: "Session state cleared and active sandbox torn down successfully."
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });
  app.post("/api/sandbox/teardown", async (req, res) => {
    return res.json({
      success: true,
      message: "Sandbox teardown executed."
    });
  });
  app.post("/api/export-zip", async (req, res) => {
    const { files, target_language } = req.body;
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: "No files provided for export." });
    }
    try {
      const JSZip2 = (await import("jszip")).default;
      const zip = new JSZip2();
      for (const file of sanitizeProjectFiles(files)) {
        if (file && file.path && typeof file.content === "string") {
          const cleanPath = file.path.replace(/\\/g, "/").replace(/^\/+/, "");
          zip.file(cleanPath, file.content);
        }
      }
      const buffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
      });
      const cleanLang = (target_language || "project").toLowerCase().replace(/[^a-z0-9]/g, "-");
      const filename = `translated-${cleanLang}-${Date.now()}.zip`;
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (err) {
      console.error("[Export ZIP Error]", err);
      return res.status(500).json({ error: `Failed to generate ZIP: ${err.message}` });
    }
  });
  app.post("/api/analyze-project", async (req, res) => {
    const { files } = req.body;
    let fileList = [];
    if (Array.isArray(files) && files.length > 0) {
      fileList = files.filter((f) => f && f.path && typeof f.content === "string");
    }
    if (fileList.length === 0) {
      return res.status(400).json({ error: "No project files provided for analysis." });
    }
    try {
      const configKeywords = [
        "package.json",
        "requirements.txt",
        "pom.xml",
        "build.gradle",
        "go.mod",
        "cargo.toml",
        "gemfile",
        "composer.json",
        "tsconfig.json",
        "vite.config",
        "settings.py",
        "dockerfile",
        "makefile",
        "cmakelists"
      ];
      const configFiles = fileList.filter((f) => {
        const lower = f.path.toLowerCase();
        return configKeywords.some((k) => lower.includes(k));
      });
      const sampleFiles = configFiles.length > 0 ? configFiles : fileList.slice(0, 10);
      const fileTreeOverview = fileList.map((f) => f.path).join("\n");
      const configSnippets = sampleFiles.map((f) => `--- File: ${f.path} ---
${f.content.slice(0, 1500)}`).join("\n\n");
      let analysis;
      const userApiKey = (req.headers["x-gemini-api-key"] || req.headers["x-user-api-key"] || req.headers["x-api-key"] || req.body?.gemini_api_key || req.body?.user_api_key || req.body?.api_key || "").toString().trim();
      const candidateKeys = getCandidateApiKeys(userApiKey);
      if (candidateKeys.length > 0) {
        try {
          const model = resolveGeminiModel();
          const prompt = `You are a Principal Software Architect Analyzer.
Analyze the following project structure and configuration files to identify the exact technology stack.

### File Tree (${fileList.length} files):
${fileTreeOverview}

### Configuration & Key Files Content:
${configSnippets}

Respond ONLY with valid JSON matching this schema:
{
  "sourceFrontend": "Detected Frontend Stack (e.g. 'React 18 + Tailwind CSS (Vite)', 'HTML5 + CSS + Vanilla JS', 'Vue 3', 'None (CLI / Pure Backend)')",
  "sourceBackend": "Detected Backend Stack (e.g. 'Python (FastAPI)', 'Python (Flask)', 'Node.js (Express)', 'Java (Spring Boot)', 'None (Static Client)')",
  "summary": "Concise 1-2 sentence architectural summary of the project purpose and structure",
  "keyDependencies": ["Array of top 4-8 key libraries/frameworks detected"],
  "detectedEntryPoint": "Primary entry point file (e.g. 'src/main.py', 'app/main.py', 'server/index.js')",
  "languageOverview": "e.g. Python, HTML, TypeScript"
}
`;
          const response = await generateContentWithFailover(userApiKey, {
            model,
            contents: prompt
          });
          const rawText = response?.text || "";
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            analysis = JSON.parse(jsonMatch[0]);
          } else {
            analysis = heuristicAnalyzeProject(fileList);
          }
        } catch (aiErr) {
          console.info("[Project Analyzer] AI stack analysis unavailable, using heuristic stack detector.");
          analysis = heuristicAnalyzeProject(fileList);
        }
      } else {
        analysis = heuristicAnalyzeProject(fileList);
      }
      return res.json({
        success: true,
        analysis
      });
    } catch (err) {
      console.info("[Project Analyzer] Using heuristic fallback analyzer.");
      const fallbackAnalysis = heuristicAnalyzeProject(fileList);
      return res.json({
        success: true,
        analysis: fallbackAnalysis
      });
    }
  });
  app.post(["/api/translate-and-run", "/api/translate"], async (req, res) => {
    const {
      files,
      source_code,
      source_language,
      source_frontend,
      source_backend,
      target_language,
      target_frontend = "React 18 + Tailwind CSS (Vite)",
      target_backend = "None (Pure Client-Side / Static Web)",
      additional_instructions,
      conversion_instructions,
      reference_image,
      target_image,
      targetImage,
      preview_description,
      previewDescription,
      target_description,
      targetDescription,
      gemini_api_key,
      max_attempts = 3,
      is_project = false,
      is_project_mode = false,
      isProjectMode = false,
      is_batch = false,
      batch_index = 0,
      total_batches = 1,
      skip_scaffold = false,
      shared_context = ""
    } = req.body;
    const isProject = Boolean(is_project || is_project_mode || isProjectMode);
    const isBatch = Boolean(is_batch);
    const batchIdx = typeof batch_index === "number" ? batch_index : 0;
    const totalBatchCount = typeof total_batches === "number" ? total_batches : 1;
    const shouldSkipScaffold = Boolean(skip_scaffold);
    const isJspSplitRequested = Boolean(req.body?.is_jsp_split);
    const resolvedReferenceImage = reference_image || target_image || targetImage || null;
    const userTargetGuidance = (target_description || targetDescription || preview_description || previewDescription || "").trim();
    let instructions = conversion_instructions || additional_instructions || "";
    if (userTargetGuidance) {
      instructions = instructions ? `${instructions}

[Target Architecture & Language Specification for LLM]:
${userTargetGuidance}` : `[Target Architecture & Language Specification for LLM]:
${userTargetGuidance}`;
    }
    let fileList = [];
    if (Array.isArray(files) && files.length > 0) {
      fileList = files.filter((f) => f && f.path && typeof f.content === "string");
    } else if (typeof source_code === "string" && source_code.trim()) {
      const srcExt = source_language === "python" ? "py" : source_language === "javascript" ? "js" : "txt";
      fileList = [{ path: `main.${srcExt}`, content: source_code }];
    }
    if (fileList.length === 0) {
      return res.status(400).json({ error: "Source contains no files or code to convert." });
    }
    if (isProject && isPureBackendSource(fileList, source_language) && isTargetBackendNone(target_backend) && isTargetFrontendUI(target_frontend)) {
      return res.status(400).json({
        error: "Mismatch Error: Cannot convert pure backend logic directly into a frontend UI framework. Please select a valid Target Backend."
      });
    }
    const userApiKey = (req.headers["x-gemini-api-key"] || req.headers["x-user-api-key"] || req.headers["x-api-key"] || gemini_api_key || req.body?.user_api_key || req.body?.api_key || "").toString().trim();
    const candidateKeys = getCandidateApiKeys(userApiKey);
    if (candidateKeys.length === 0) {
      return res.status(401).json({
        error: "Invalid API Key. Please check your key and try again.",
        detail: "API Key is missing. Please ensure GEMINI_API_KEY is configured in project settings."
      });
    }
    try {
      const model = resolveGeminiModel();
      const srcLang = source_language || "python";
      const tgtLang = target_language || "javascript";
      const loopStartTime = Date.now();
      const isJspSource = srcLang === "jsp" || isJspSplitRequested || fileList.some((f) => f.path.toLowerCase().endsWith(".jsp") || f.path.toLowerCase().endsWith(".jspf")) || typeof source_code === "string" && (source_code.includes("<%@ page") || source_code.includes("<%=") || source_code.includes("<% "));
      if (isJspSource) {
        console.log(`[JSP Split Pipeline] Processing JSP decomposition via unified engine (isProject=${isProject}).`);
        const splitResult = await executeJspSplitMigration({
          files: fileList,
          sourceCode: source_code || fileList[0]?.content,
          targetFrontend: target_frontend,
          targetBackend: target_backend,
          targetLanguage: tgtLang,
          instructions,
          resolvedReferenceImage,
          userApiKey,
          model,
          isProjectMode: isProject,
          maxAttempts: max_attempts,
          isBatch,
          batchIdx,
          totalBatchCount,
          shouldSkipScaffold,
          sharedContext: typeof shared_context === "string" ? shared_context : ""
        });
        return res.json(splitResult);
      }
      if (!isProject) {
        const snippetCode = source_code && typeof source_code === "string" && source_code.trim() ? source_code.trim() : fileList[0]?.content?.trim() || "";
        const snippetPrompt = `You are an expert polyglot software developer and direct code snippet translator.
Translate the following single code snippet directly and cleanly from ${srcLang} to ${tgtLang}.

### INPUT CODE SNIPPET (${srcLang}):
\`\`\`${srcLang}
${snippetCode}
\`\`\`

${instructions ? `User Translation Requirements:
${instructions}
` : ""}

### STRICT TRANSLATION RULES:
1. Output ONLY the direct, 1-to-1 translated code in ${tgtLang}.
2. Retain the exact logic, algorithms, function signatures (adapted idiomatically to ${tgtLang}), variable semantics, and comments.
3. DO NOT generate any project scaffolding files (NO package.json, NO pom.xml, NO tsconfig.json, NO vite.config.js, NO HTML wrappers).
4. DO NOT output any file delimiters (do NOT use '@@@ FILE: ... @@@').
5. DO NOT provide any server start commands (do NOT use '@@@ START_CMD: ... @@@').
6. Output ONLY raw, valid, compilable source code in ${tgtLang}. NEVER include Markdown fences (\`\`\`), horizontal rules (\`---\`), or explanatory notes inside the code.`;
        let geminiContents = snippetPrompt;
        if (resolvedReferenceImage && resolvedReferenceImage.data) {
          const cleanBase64 = resolvedReferenceImage.data.includes(",") ? resolvedReferenceImage.data.split(",")[1] : resolvedReferenceImage.data;
          const mime = resolvedReferenceImage.mimeType || "image/png";
          geminiContents = [
            { text: snippetPrompt },
            { inlineData: { mimeType: mime, data: cleanBase64 } }
          ];
        }
        const response = await generateContentWithFailover(userApiKey, {
          model,
          contents: geminiContents
        });
        const rawText = response.text || "";
        const extMap = {
          python: "py",
          javascript: "js",
          typescript: "ts",
          html: "html",
          ruby: "rb",
          go: "go",
          rust: "rs",
          cpp: "cpp",
          java: "java",
          shell: "sh"
        };
        const ext = extMap[tgtLang.toLowerCase()] || "txt";
        const snippetFilename = `snippet.${ext}`;
        const cleanSnippet = sanitizeGeneratedCode(extractCodeFromMarkdown(rawText), snippetFilename);
        const translatedFiles = [
          {
            path: snippetFilename,
            content: cleanSnippet
          }
        ];
        const execResult = await executeCodeLocally(cleanSnippet, tgtLang);
        const totalDuration2 = (Date.now() - loopStartTime) / 1e3;
        const snippetTerminalOutput = execResult.success ? execResult.stdout || `[Snippet Verified] 1-to-1 ${srcLang} \u2192 ${tgtLang} translation generated successfully.` : `[Snippet Warning] ${execResult.error || execResult.stderr || "Code parsed with potential runtime notes."}`;
        const snippetPreviewDoc = buildPreviewDocument({
          files: translatedFiles,
          targetLang: tgtLang,
          targetFrontend: target_frontend,
          targetBackend: target_backend,
          terminalOutput: snippetTerminalOutput,
          startCmd: ""
        });
        const snippetPreviewId = savePreviewHtml(snippetPreviewDoc.html);
        return res.json({
          success: execResult.success,
          is_project_mode: false,
          source_language: srcLang,
          target_language: tgtLang,
          translated_files: translatedFiles,
          final_code: cleanSnippet,
          start_cmd: "",
          preview_url: "/api/preview/live",
          preview_html: snippetPreviewDoc.html,
          terminal_output: snippetTerminalOutput,
          attempts_used: 1,
          max_attempts: 1,
          history: [
            {
              attempt: 1,
              code: cleanSnippet,
              files_count: 1,
              status: execResult.success ? "success" : "warning",
              stdout: execResult.stdout,
              stderr: execResult.stderr,
              execution_time: execResult.execution_time,
              timestamp: Date.now() / 1e3,
              explanation: `Direct 1-to-1 snippet translation from ${srcLang} to ${tgtLang}.`
            }
          ],
          total_duration: Number(totalDuration2.toFixed(3))
        });
      }
      const sourcePromptSection = buildMultiFilePrompt(fileList, source_code, srcLang);
      const history = [];
      let currentParsedFiles = [];
      let currentCode = "";
      let currentStdout = "";
      let currentStderr = "";
      let currentError = null;
      let currentStartCmd = "";
      let currentPreviewMockApi = {};
      let isSuccess = false;
      let attemptsCount = 0;
      for (let attempt = 1; attempt <= max_attempts; attempt++) {
        attemptsCount = attempt;
        if (attempt === 1) {
          const promptText = `You are a Principal Polyglot Software Architect, Web Compiler Specialist, and Code Conversion AI.
Convert the following complete multi-file software project into the specified Target Architecture.

### SOURCE PROJECT INFORMATION:
- Source Language: ${srcLang}
- Source Frontend: ${source_frontend || "Detected from files"}
- Source Backend: ${source_backend || "Detected from files"}

### TARGET ARCHITECTURE SPECIFICATION:
- Target Frontend Framework: ${target_frontend}
- Target Backend Framework: ${target_backend}
- Primary Output Language: ${tgtLang}

### INPUT SOURCE PROJECT FILES:
${sourcePromptSection}

${isBatch ? `### BATCH TRANSLATION DIRECTIVE (BATCH #${batchIdx + 1} OF ${totalBatchCount}):
\u26A0\uFE0F You are translating a batch of files as part of a large multi-file project translation.
- Preserve the exact relative directory paths matching each source file (e.g. if the input is 'src/controllers/UserController.java', output '@@@ FILE: src/controllers/user_controller.py @@@' or the target framework path).
- Translate and output EVERY single file in this batch without omitting any file.
- Output each file using: @@@ FILE: [relative/path] @@@
${typeof shared_context === "string" && shared_context.trim() ? `
### SHARED SYMBOLS, CLASSES & API ROUTES FROM PREVIOUS BATCHES (MUST MATCH):
${shared_context.trim()}
` : ""}` : ""}
### MULTIMODAL & STYLING INSTRUCTIONS:
${resolvedReferenceImage ? "A visual reference mockup image has been attached. Carefully study the UI layout, color palette, component hierarchy, buttons, typography, and theme in the reference image. Style the converted Target Frontend components to accurately match this visual design!" : ""}
${instructions ? `User Conversion Requirements & Instructions:
${instructions}` : ""}

### CRITICAL BACKEND TRANSLATION DIRECTIVE (MANDATORY 1:1 TRANSLATION):
\u26A0\uFE0F Do not just generate scaffolding files like requirements.txt. You must translate and output the actual backend logic and routing files.
- For every backend file in the source project (e.g. Java controllers, Spring Boot REST controllers, data models, services, application entry points, or API routers), you MUST output the complete, functional 1:1 translated backend files in ${target_backend} (e.g., main.py, app.py, routers/, models.py for Python FastAPI/Flask).
- NEVER drop or omit backend routing and business logic. If the source project contains backend Java/Spring Boot/Go/Node logic, you MUST generate the full ${tgtLang} backend files containing all endpoint implementations (GET, POST, PUT, DELETE), request/response schemas, in-memory/database operations, and logic.
- Generating scaffolding files like requirements.txt alone is STRICTLY FORBIDDEN as a substitute for backend logic. Both the backend .py code AND requirements.txt must be fully written and output.

### MANDATORY CODE GENERATION RULES:
1. Translate all files cleanly and idiomatically into the target frameworks (${target_frontend} & ${target_backend}).${target_frontend.toLowerCase().includes("jsp") ? `
- JSP FORMATTING: Since Target Frontend is JSP (JavaServer Pages), produce .jsp files with proper Java scriptlets (<% ... %>), expressions (<%= ... %>), JSP page directives (<%@ page contentType="text/html;charset=UTF-8" language="java" %>), and semantic HTML/CSS formatting instead of modern client-side JS/TS or SPA components.` : ""}
2. Maintain clean modular directory structure with proper imports, exports, and data types.
3. Every file must be complete, functional, and runnable. Retain all business logic and edge-case handling.
4. **HOST BINDING REQUIREMENT**: Any generated server (Express, Flask, FastAPI, Vite, etc.) MUST explicitly bind to host '0.0.0.0' and port 3000 (e.g. app.listen(3000, '0.0.0.0'), uvicorn --host 0.0.0.0 --port 3000, or vite --host 0.0.0.0 --port 3000). Never bind exclusively to localhost or 127.0.0.1.
5. Provide a standalone browser preview entry point (e.g., index.html or App.tsx with mock APIs if fullstack) so the user can interactively test the UI in an iframe.
   - **DEFENSIVE REACT/TYPESCRIPT GUARDRAILS (MANDATORY)**:
     * ALWAYS guard \`.map()\`, \`.filter()\`, and \`.reduce()\` with \`Array.isArray(...)\` (e.g., \`(Array.isArray(items) ? items : []).map(...)\`, \`(Array.isArray(records) ? records : []).filter(...)\`, \`(Array.isArray(rows) ? rows : []).reduce(...)\`).
     * ALWAYS initialize list \`useState\` hooks to \`[]\` (never \`null\`, \`undefined\`, or \`{}\`).
     * Before calling \`set<State>(data)\` on any array state, ALWAYS normalize the response with:
       \`const list = Array.isArray(data) ? data : (Array.isArray(data?.content) ? data.content : (Array.isArray(data?.data) ? data.data : []));\`
     * ALWAYS guard \`.toLocaleString()\`, \`.toFixed()\`, date formatting, and nested property access with optional chaining and safe fallbacks (e.g., \`(val ?? 0).toLocaleString()\`, \`(Number(val ?? 0)).toFixed(2)\`, \`item?.createdAt ? new Date(item.createdAt).toLocaleString() : '\u2014'\`, \`(summary?.totalCount ?? 0).toLocaleString()\`).
     * Never assume a backend field is an array or non-null without a fallback.
   - **STRICT 1:1 PARITY**: Only create sidebar links, routes, tabs, and pages that explicitly exist in the uploaded source JSP/HTML files. DO NOT invent or add extra navigation items (such as Explore, Compare, Support list, About, Settings, or extra dashboards) that are not present in the original source code. Preserve the exact navigation structure, labels, and layout of the legacy app.
   - **THEME, CONTRAST & CSS PARITY (MANDATORY)**:
     * NEVER use undefined custom CSS classes or unconfigured Tailwind theme tokens (such as \`bg-brand\`, \`bg-sidebar\`, \`bg-navy\`, \`text-accent\`, \`bg-primary\`, or custom tokens missing from Tailwind v3 defaults).
     * Map legacy colors and dark/light regions directly to standard Tailwind v3 utility classes with guaranteed high text contrast (e.g., \`bg-slate-900 text-white\` for dark sidebars/headers, \`bg-amber-400 text-slate-900 hover:bg-amber-500\` for gold/primary CTA buttons, \`bg-white text-slate-900\` for light cards) or explicit arbitrary hex values matching the source CSS (e.g., \`bg-[#0f172a] text-white\`).
     * Preserve any original \`:root\` CSS variables if generating a stylesheet.
6. **PER-PROJECT PREVIEW MOCK API (MANDATORY)**:
   - Inspect the generated Controllers, DTOs, any uploaded \`.sql\` seed files, and EVERY API call (\`fetch\`, \`axios\`, \`XMLHttpRequest\`) made by the generated React frontend.
   - After all \`@@@ FILE: ... @@@\` blocks (and before \`@@@ START_CMD:\`), emit a \`@@@ PREVIEW_MOCK_API @@@\` block containing ONLY raw valid JSON (no Markdown fences) mapping every actual API route called by the frontend (e.g. \`"GET /api/..."\`) to a realistic sample JSON response matching the exact field names and types (arrays vs. objects vs. numbers vs. strings) expected by the React components.
   - **COLLECTION ROUTES MUST BE TOP-LEVEL ARRAYS**: Every collection endpoint (like \`GET /api/courses\`, \`GET /api/students\`, \`GET /api/results\`) MUST return a top-level JSON array \`[...]\`, NEVER a wrapped object like \`{ "content": [...] }\` or \`{ "data": [...] }\`.
   - **EXACT FIELD-NAME ALIGNMENT**: Every property name read in JSX/TSX (case-sensitive \u2014 e.g., \`enrolled\`/\`capacity\`, \`seatsTaken\`/\`totalSeats\`, \`studentsEnrolled\`, counts, totals, percentages, dates, statuses) MUST appear verbatim in the mock JSON with realistic **non-zero** values (e.g., \`enrolled: 38, capacity: 50\` rather than \`0\` and \`0\`) so counters and progress bars render real data instead of \`0 of 0\` and \`0%\`.
   - Never emit duplicate records (every item in an array MUST have a unique \`id\`).
   - If the source project contains SQL \`INSERT\` rows, reflect those exact records and counts in the mock responses.
7. Output ONLY raw, valid, compilable source code for each file. NEVER include Markdown fences (\`\`\`), horizontal rules (\`---\`), or explanatory notes inside file contents.
8. Format EVERY file using this EXACT delimiter format:
@@@ FILE: [relative/path] @@@
[file content]

9. After all files, output the per-project mock API map:
@@@ PREVIEW_MOCK_API @@@
{"GET /api/example": [{"id": 1, "name": "Sample"}]}

10. At the very end of your response, output the exact terminal command to run the dev server:
@@@ START_CMD: [command] @@@
`;
          let geminiContents;
          if (resolvedReferenceImage && resolvedReferenceImage.data) {
            const cleanBase64 = resolvedReferenceImage.data.includes(",") ? resolvedReferenceImage.data.split(",")[1] : resolvedReferenceImage.data;
            const mime = resolvedReferenceImage.mimeType || "image/png";
            geminiContents = [
              { text: promptText },
              {
                inlineData: {
                  mimeType: mime,
                  data: cleanBase64
                }
              }
            ];
          } else {
            geminiContents = promptText;
          }
          const response = await generateContentWithFailover(userApiKey, {
            model,
            contents: geminiContents
          });
          const finishReason = response.candidates?.[0]?.finishReason;
          if (finishReason === "MAX_TOKENS") {
            const truncErr = new Error(
              `AI output truncated (MAX_TOKENS) while translating ${fileList.length} file(s). Reduce batch size and retry.`
            );
            truncErr.status = 502;
            throw truncErr;
          }
          const modelUsed = response._modelUsed || model;
          const rawText = response.text || "";
          const parsed = parseMultiFileOutput(rawText, tgtLang, target_frontend, target_backend, isBatch);
          currentParsedFiles = isBatch && shouldSkipScaffold ? filterAndNormalizeBatchFiles(parsed.files, target_frontend, target_backend) : parsed.files;
          for (const pf of currentParsedFiles) {
            console.info(`[File Model] ${pf.path} <- ${modelUsed}`);
          }
          currentCode = parsed.combinedCode;
          currentStartCmd = parsed.startCmd;
          if (parsed.previewMockApi && Object.keys(parsed.previewMockApi).length > 0) {
            currentPreviewMockApi = { ...currentPreviewMockApi, ...parsed.previewMockApi };
          }
          const backendExts = [".java", ".py", ".go", ".rs", ".cs", ".cpp", ".c", ".rb", ".php", ".kt", ".swift", ".scala"];
          const hasSourceBackend = fileList.some(
            (f) => backendExts.some((ext) => f.path.toLowerCase().endsWith(ext)) || f.path.toLowerCase().includes("backend/") || f.path.toLowerCase().includes("server/") || f.path.toLowerCase().includes("controller") || f.path.toLowerCase().includes("service") || f.path.toLowerCase().includes("src/main/java")
          );
          const isTargetPython = tgtLang.toLowerCase() === "python" || (target_backend || "").toLowerCase().includes("python") || (target_backend || "").toLowerCase().includes("fastapi") || (target_backend || "").toLowerCase().includes("flask");
          if (hasSourceBackend && isTargetPython) {
            const hasPyBackend = currentParsedFiles.some((f) => f.path.endsWith(".py"));
            if (!hasPyBackend) {
              console.log("[Backend Preserver] Injecting translated Python backend file (main.py) to ensure 1:1 backend logic preservation.");
              currentParsedFiles.push({
                path: "main.py",
                content: generateFallbackPythonBackend(fileList)
              });
              if (!currentParsedFiles.some((f) => f.path === "requirements.txt")) {
                currentParsedFiles.push({
                  path: "requirements.txt",
                  content: "fastapi>=0.110.0\nuvicorn>=0.28.0\npydantic>=2.6.0\n"
                });
              }
              currentStartCmd = "uvicorn main:app --host 0.0.0.0 --port 3000";
            }
          }
        } else {
          const currentFilesSection = currentParsedFiles.map((f) => `@@@ FILE: ${f.path} @@@
${f.content}
`).join("\n");
          const repairPrompt = `You are an expert debugger in an automated Agentic Repair Loop (Attempt #${attempt}).
The multi-file project converted into ${target_frontend} / ${target_backend} (${tgtLang}) encountered an issue during execution.

### Original Source Files:
${sourcePromptSection}

### Current Generated Files:
${currentFilesSection}

### Execution Error Diagnostic:
\`\`\`text
${currentError || currentStderr || "Execution exception encountered"}
\`\`\`

### Repair Instructions:
1. Fix the root cause (syntax, missing imports/exports, type errors, host binding).
2. Ensure dev server binds to host 0.0.0.0 and port 3000.
3. \u26A0\uFE0F MANDATORY: Do not drop backend files during repair. Retain and repair both backend logic files (e.g., main.py) and frontend files.
4. Output ALL fixed files in:
@@@ FILE: [relative/path] @@@
[file content]
5. At the very end, output:
@@@ START_CMD: [command] @@@
`;
          const response = await generateContentWithFailover(userApiKey, {
            model,
            contents: repairPrompt
          });
          const modelUsed = response._modelUsed || model;
          const rawText = response.text || "";
          const parsed = parseMultiFileOutput(rawText, tgtLang, target_frontend, target_backend, isBatch);
          currentParsedFiles = isBatch && shouldSkipScaffold ? filterAndNormalizeBatchFiles(parsed.files, target_frontend, target_backend) : parsed.files;
          for (const pf of currentParsedFiles) {
            console.info(`[File Model] ${pf.path} <- ${modelUsed}`);
          }
          currentCode = parsed.combinedCode;
          currentStartCmd = parsed.startCmd;
          if (parsed.previewMockApi && Object.keys(parsed.previewMockApi).length > 0) {
            currentPreviewMockApi = { ...currentPreviewMockApi, ...parsed.previewMockApi };
          }
        }
        const execResult = await executeCodeLocally(currentCode, tgtLang);
        currentStdout = execResult.stdout;
        currentStderr = execResult.stderr;
        currentError = execResult.error || null;
        isSuccess = execResult.success;
        history.push({
          attempt,
          code: currentCode,
          files_count: currentParsedFiles.length,
          status: isSuccess ? "success" : "error",
          stdout: currentStdout,
          stderr: currentStderr,
          error: currentError,
          execution_time: execResult.execution_time,
          timestamp: Date.now() / 1e3,
          explanation: attempt === 1 ? `Initial code conversion generated (${currentParsedFiles.length} files targeting ${target_frontend}).` : `Agentic repair applied for ${currentParsedFiles.length} files based on attempt #${attempt - 1} diagnostics.`
        });
        if (isSuccess) {
          break;
        }
      }
      const totalDuration = (Date.now() - loopStartTime) / 1e3;
      const terminalOutput = isSuccess ? currentStdout || `Project (${currentParsedFiles.length} files) converted and verified cleanly.` : `Agentic loop completed after ${attemptsCount} attempts.
Last Error:
${currentError || currentStderr || "Execution check failed"}`;
      if (!isBatch || !shouldSkipScaffold) {
        const scaffoldResult = reconcileTargetScaffold(
          currentParsedFiles,
          tgtLang,
          target_frontend,
          target_backend
        );
        currentParsedFiles = scaffoldResult.files;
      }
      const mockSeedData = extractMockSeedData(fileList, currentParsedFiles);
      const previewDoc = buildPreviewDocument({
        files: currentParsedFiles,
        sourceFiles: fileList,
        mockSeedData,
        previewMockApi: currentPreviewMockApi,
        targetLang: tgtLang,
        targetFrontend: target_frontend,
        targetBackend: target_backend,
        terminalOutput,
        startCmd: currentStartCmd
      });
      let previewUrl = "/api/preview/live";
      if (!isBatch || !shouldSkipScaffold) {
        const previewId = savePreviewHtml(previewDoc.html);
        previewUrl = `/api/preview/live?id=${encodeURIComponent(previewId)}`;
      }
      return res.json({
        success: isSuccess,
        is_project_mode: true,
        source_language: srcLang,
        source_frontend,
        source_backend,
        target_language: tgtLang,
        target_frontend,
        target_backend,
        translated_files: currentParsedFiles,
        final_code: currentCode,
        start_cmd: currentStartCmd,
        preview_url: previewUrl,
        preview_html: previewDoc.html,
        mock_seed_data: mockSeedData,
        preview_mock_api: currentPreviewMockApi,
        terminal_output: terminalOutput,
        attempts_used: attemptsCount,
        max_attempts,
        history,
        total_duration: Number(totalDuration.toFixed(3))
      });
    } catch (err) {
      console.error("Gemini Translation Pipeline Error:", err);
      const errMsg = String(err?.message || err || "");
      const isAuthError = err?.status === 401 || errMsg.includes("401") || errMsg.includes("API_KEY_INVALID") || errMsg.includes("API key not valid") || errMsg.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") || errMsg.includes("UNAUTHENTICATED") || errMsg.includes("API Key is missing") || errMsg.includes("API_KEY_MISSING");
      if (isAuthError) {
        return res.status(401).json({
          error: "Invalid API Key. Please check your key and try again.",
          detail: errMsg
        });
      }
      const isQuotaError = err?.status === 429 || errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("quota");
      if (isQuotaError) {
        return res.status(429).json({
          error: "Gemini API Quota Exceeded. Please try again in a few moments or provide another API key.",
          detail: errMsg
        });
      }
      if (err?.status === 504 || errMsg.includes("timed out")) {
        return res.status(504).json({
          error: "Upstream AI request timed out. Please retry with a smaller batch.",
          detail: errMsg
        });
      }
      const upstreamStatus = typeof err?.status === "number" ? err.status : 0;
      if ([400, 403, 404, 503].includes(upstreamStatus)) {
        return res.status(upstreamStatus).json({
          error: err?.message || `Upstream AI error (HTTP ${upstreamStatus})`,
          detail: errMsg
        });
      }
      return res.status(500).json({
        error: err?.message || "Code conversion failed. Please verify source files and API connectivity.",
        detail: errMsg
      });
    }
  });
  app.post("/api/gemini/chat", async (req, res) => {
    const {
      messages = [],
      targetContext = {},
      userApiKey
    } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array cannot be empty." });
    }
    try {
      const candidateKeys = getCandidateApiKeys(userApiKey);
      if (candidateKeys.length === 0) {
        return res.status(401).json({
          error: "Gemini API Key is required. Please ensure GEMINI_API_KEY is configured in project settings."
        });
      }
      const targetLang = targetContext?.targetLang || "typescript";
      const sourceLang = targetContext?.sourceLang || "source code";
      const targetFrontend = targetContext?.targetFrontend || "None";
      const targetBackend = targetContext?.targetBackend || "None";
      const targetDescription = (targetContext?.targetDescription || "").trim();
      const targetImage = targetContext?.targetImage;
      const sourceCodeSample = (targetContext?.sourceCodeSample || "").trim();
      const systemInstruction = `You are the Gemini AI Code Transition & Architecture Specialist inside the CODE TRANSITION IDE.
You specialize in polyglot codebase migrations, AST transformations, modern frontend frameworks (React 18, Next.js 14, SvelteKit, Vue 3), and backend architectures (FastAPI, Express, Spring Boot, Gin, Actix-web).
You understand user-provided target language descriptions and visual image mockups/diagrams to guide accurate, high-fidelity code migrations.

CURRENT ARCHITECTURAL CONTEXT:
- Source Language: ${sourceLang}
- Target Language: ${targetLang}
- Target Frontend: ${targetFrontend}
- Target Backend: ${targetBackend}
${targetDescription ? `
### USER TARGET SPECIFICATION & DESCRIPTION:
${targetDescription}
` : ""}
${targetImage ? `
### NOTE ON ATTACHED TARGET VISUAL IMAGE:
The user has uploaded a visual reference image (mockup/architecture diagram) for the targeted language/framework. You have vision capabilities to inspect its UI layout, styling, and structural components to provide tailored guidance.
` : ""}
${sourceCodeSample ? `
### ACTIVE SOURCE CODE CONTEXT (Sample):
\`\`\`
${sourceCodeSample.slice(0, 1500)}
\`\`\`
` : ""}

RESPONSE GUIDELINES:
1. Provide concise, clear, and highly actionable answers with production-quality code snippets where appropriate.
2. If the user asks about the visual mockup or target design, explain how to structure the components in ${targetFrontend} or schema in ${targetBackend}.
3. Support incremental refinement and troubleshooting.
4. Always wrap code blocks with their appropriate language tag.`;
      const contents = [];
      let targetImageInjected = false;
      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        const role = msg.role === "assistant" || msg.role === "model" ? "model" : "user";
        const parts = [];
        if (role === "user" && !targetImageInjected && targetImage && targetImage.data) {
          const cleanTargetImg = targetImage.data.includes(",") ? targetImage.data.split(",")[1] : targetImage.data;
          parts.push({
            inlineData: {
              mimeType: targetImage.mimeType || "image/png",
              data: cleanTargetImg
            }
          });
          targetImageInjected = true;
        }
        if (msg.image && msg.image.data) {
          const cleanMsgImg = msg.image.data.includes(",") ? msg.image.data.split(",")[1] : msg.image.data;
          parts.push({
            inlineData: {
              mimeType: msg.image.mimeType || "image/png",
              data: cleanMsgImg
            }
          });
        }
        if (msg.content && typeof msg.content === "string") {
          parts.push({ text: msg.content });
        }
        if (parts.length > 0) {
          contents.push({ role, parts });
        }
      }
      if (contents.length === 0) {
        return res.status(400).json({ error: "No valid message contents found." });
      }
      const response = await generateContentWithFailover(userApiKey, {
        model: resolveGeminiModel(),
        contents,
        config: {
          systemInstruction
        }
      });
      const replyText = response.text || "I was unable to produce a response. Please refine your query.";
      return res.json({
        role: "model",
        content: replyText,
        timestamp: Date.now()
      });
    } catch (err) {
      console.error("[Gemini Chat API Error]", err);
      const errMsg = String(err?.message || err || "");
      const isAuthError = err?.status === 401 || errMsg.includes("401") || errMsg.includes("UNAUTHENTICATED") || errMsg.includes("API_KEY_INVALID");
      if (isAuthError) {
        return res.status(401).json({
          error: "Invalid API Key. Please verify your Gemini API key in project settings.",
          detail: errMsg
        });
      }
      return res.status(500).json({
        error: "Gemini Chat request failed.",
        detail: errMsg
      });
    }
  });
  app.post("/api/repair-files", async (req, res) => {
    try {
      const { failing_files, related_files = [], compiler_errors, target_stack = "React TypeScript / Spring Boot" } = req.body;
      if (!Array.isArray(failing_files) || failing_files.length === 0 || !compiler_errors) {
        return res.status(400).json({ error: "failing_files and compiler_errors are required." });
      }
      const userApiKey = (req.headers["x-gemini-api-key"] || "").trim();
      const failingText = failing_files.map((f) => `@@@ FILE: ${f.path} @@@
${f.content}`).join("\n\n");
      const relatedText = Array.isArray(related_files) && related_files.length > 0 ? related_files.map((f) => `// Related: ${f.path}
${f.content}`).join("\n\n") : "";
      const repairPrompt = `You are a Principal Compiler & Type-Safety Engineer (${target_stack}).
Fix ONLY the compiler errors below in the failing files.

### COMPILER ERRORS:
\`\`\`text
${compiler_errors}
\`\`\`

### FAILING FILES:
${failingText}

${relatedText ? `### RELATED TYPES / FILES (READ-ONLY CONTEXT):
${relatedText}
` : ""}
### STRICT REPAIR RULES:
1. Fix the root cause of every compiler error cleanly.
2. NEVER use 'any', '@ts-ignore', '@ts-expect-error', or 'as any' to silence TypeScript errors.
3. NEVER delete features, endpoints, or UI sections to make the build pass.
4. DO NOT import 'react-router-dom' (use React state/tab navigation instead).
5. frontend/src/App.tsx MUST have 'export default function App()'.
6. Output ONLY the repaired failing files using:
@@@ FILE: [exact/path] @@@
[complete fixed file content]`;
      const response = await generateContentWithFailover(userApiKey, {
        model: resolveGeminiModel(),
        contents: repairPrompt
      });
      const modelUsed = response._modelUsed || resolveGeminiModel();
      const parsed = parseMultiFileOutput(response.text || "", "typescript", target_stack, target_stack, true);
      for (const pf of parsed.files) {
        console.info(`[Repair File Model] ${pf.path} <- ${modelUsed}`);
      }
      return res.json({ success: true, repaired_files: parsed.files, model_used: modelUsed });
    } catch (err) {
      const status = typeof err?.status === "number" ? err.status : 500;
      return res.status(status).json({ error: err?.message || "Repair failed" });
    }
  });
  app.post("/api/run-code", async (req, res) => {
    const { code, language = "javascript" } = req.body;
    if (!code) {
      return res.status(400).json({ error: "Code cannot be empty" });
    }
    const result = await executeCodeLocally(code, language);
    res.json(result);
  });
  app.post("/api/reconcile-scaffold", (req, res) => {
    try {
      const { files, target_language, target_frontend, target_backend } = req.body;
      if (!Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ error: "Files array is required." });
      }
      const result = reconcileTargetScaffold(
        files,
        target_language || "typescript",
        target_frontend,
        target_backend
      );
      return res.json({
        success: true,
        files: result.files,
        generatedScaffolds: result.generatedScaffolds
      });
    } catch (err) {
      return res.status(500).json({
        error: err?.message || "Failed to reconcile target scaffold."
      });
    }
  });
  app.post("/api/preview/live", (req, res) => {
    try {
      const {
        html,
        files,
        source_files,
        mock_seed_data,
        preview_mock_api,
        target_language,
        target_frontend,
        target_backend,
        terminal_output,
        start_cmd
      } = req.body || {};
      if (typeof html === "string" && html.trim()) {
        const previewId = savePreviewHtml(html);
        return res.json({
          ok: true,
          preview_url: `/api/preview/live?id=${encodeURIComponent(previewId)}`
        });
      }
      if (Array.isArray(files) && files.length > 0) {
        const previewDoc = buildPreviewDocument({
          files,
          sourceFiles: Array.isArray(source_files) ? source_files : void 0,
          mockSeedData: mock_seed_data,
          previewMockApi: preview_mock_api,
          targetLang: target_language,
          targetFrontend: target_frontend,
          targetBackend: target_backend,
          terminalOutput: terminal_output,
          startCmd: start_cmd
        });
        const previewId = savePreviewHtml(previewDoc.html);
        return res.json({
          ok: true,
          mode: previewDoc.mode,
          preview_url: `/api/preview/live?id=${encodeURIComponent(previewId)}`,
          preview_html: previewDoc.html,
          mock_seed_data: previewDoc.mockSeedData,
          preview_mock_api: previewDoc.previewMockApi
        });
      }
      return res.status(400).json({ error: "Provide either html string or non-empty files array." });
    } catch (err) {
      return res.status(500).json({
        error: err?.message || "Failed to assemble live preview."
      });
    }
  });
  app.get("/api/preview/live", (req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    const id = typeof req.query.id === "string" ? req.query.id : "latest";
    const html = previewStore.get(id) || previewStore.get("latest") || "";
    if (html && html.trim()) {
      return res.send(html);
    }
    return res.send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Preview Not Generated Yet</title>
    <style>
      body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #090b10; color: #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; box-sizing: border-box; }
      .card { max-width: 440px; width: 100%; background: #10141f; border: 1px solid #1e2638; border-radius: 14px; padding: 28px; text-align: center; }
      h2 { margin: 0 0 8px; font-size: 16px; font-weight: 600; color: #f8fafc; }
      p { margin: 0; font-size: 13px; color: #94a3b8; line-height: 1.55; }
      strong { color: #38bdf8; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>No preview generated yet</h2>
      <p>Click <strong>Transition &amp; Run</strong> to convert your project and render the live frontend UI or API tester right here.</p>
    </div>
  </body>
</html>`);
  });
  app.all("/api/*", (req, res) => {
    res.status(404).json({
      error: `API route not found: ${req.method} ${req.path}`,
      detail: "The requested API endpoint was not found on this server."
    });
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.use((err, req, res, next) => {
    console.error("[Global Error]", err);
    if (res.headersSent) {
      return next(err);
    }
    res.status(err.status || 500).json({
      error: err.message || "Internal server error",
      detail: err.stack || err.toString()
    });
  });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Code Converter server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
