import type { MockSeedData, PreviewMockApiMap } from "./lib/mockSeedExtractor";

export interface ProjectFile {
  path: string;
  content: string;
  isScaffold?: boolean;
}

export interface LanguageDetectionResult {
  language: string;
  isPartial?: boolean;
  note?: string;
  reason: string;
  scopeType?: "frontend" | "backend" | "fullstack";
}

export interface ProjectAnalysis {
  sourceFrontend: string;
  sourceBackend: string;
  summary: string;
  keyDependencies: string[];
  detectedEntryPoint: string;
  languageOverview: string;
}

export interface ReferenceImagePayload {
  data: string; // base64 encoded string (without data URL prefix or raw)
  mimeType: string;
  name?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  content: string;
  timestamp: number;
  image?: ReferenceImagePayload;
}

export interface TargetLanguageSpec {
  description: string;
  image: ReferenceImagePayload | null;
}

export interface TranslationAttemptRecord {
  id: string;
  timestamp: number;
  formattedTime: string;
  sourceLang: string;
  targetLang: string;
  targetFrontend: string;
  targetBackend: string;
  status: "success" | "error" | "warning";
  attemptsUsed: number;
  maxAttempts: number;
  filesCount: number;
  duration: number;
  summary: string;
  steps: DebugStep[];
  code?: string;
  files?: ProjectFile[];
}

export interface DebugStep {
  attempt: number;
  code: string;
  files_count?: number;
  status: "translated" | "executing" | "success" | "error" | "fixed";
  stdout: string;
  stderr: string;
  error?: string | null;
  execution_time: number;
  timestamp: number;
  explanation?: string | null;
}

export interface TranslationResponse {
  success: boolean;
  is_project_mode?: boolean;
  is_jsp_split_performed?: boolean;
  source_language?: string;
  source_frontend?: string;
  source_backend?: string;
  target_language?: string;
  target_frontend?: string;
  target_backend?: string;
  analysis?: ProjectAnalysis;
  translated_files?: ProjectFile[];
  final_code: string;
  start_cmd?: string;
  preview_url?: string;
  preview_html?: string;
  mock_seed_data?: MockSeedData;
  preview_mock_api?: PreviewMockApiMap;
  terminal_output: string;
  attempts_used: number;
  max_attempts: number;
  history: DebugStep[];
  total_duration: number;
}

export interface LanguageOption {
  id: string;
  name: string;
  monacoLang: string;
  ext: string;
}

export interface FrameworkOption {
  id: string;
  name: string;
  category: "frontend" | "backend";
  description: string;
  defaultLang: string;
}

export interface PresetProject {
  name: string;
  sourceLang: string;
  targetLang?: string;
  defaultTargetFrontend?: string;
  defaultTargetBackend?: string;
  description: string;
  files: ProjectFile[];
}

export interface AuthUser {
  email: string;
  name: string;
  avatar: string;
  provider: "github" | "google" | "email";
}

export interface OAuthConfig {
  githubConfigured: boolean;
  googleConfigured: boolean;
  devCallbackUrl: string;
  sharedCallbackUrl: string;
  currentOrigin: string;
}
