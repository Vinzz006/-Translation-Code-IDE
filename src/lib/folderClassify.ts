import { ProjectFile, LanguageDetectionResult } from "../types";
import { detectProjectLanguage } from "./languages";
import {
  classifyFile,
  classifyFileType,
  FileCategory,
  FileClassificationResult,
} from "./fileClassification";

export {
  classifyFile,
  classifyFileType,
  type FileCategory,
  type FileClassificationResult,
};

export interface FolderClassification {
  detected: "frontend" | "backend" | "fullstack";
  frontendFileCount: number;
  backendFileCount: number;
  totalFiles: number;
  details: string;
  languageDetection?: LanguageDetectionResult;
}

export function classifyFolder(files: ProjectFile[]): FolderClassification {
  if (!files || files.length === 0) {
    return {
      detected: "fullstack",
      frontendFileCount: 0,
      backendFileCount: 0,
      totalFiles: 0,
      details: "No files uploaded",
    };
  }

  let frontendCount = 0;
  let backendCount = 0;

  for (const file of files) {
    const classification = classifyFile(file.path, file.content);
    if (classification.category === "frontend") {
      frontendCount++;
    } else if (classification.category === "backend") {
      backendCount++;
    }
  }

  let detected: "frontend" | "backend" | "fullstack";
  let details = "";

  if (frontendCount === 0 && backendCount > 0) {
    detected = "backend";
    details = `Detected ${backendCount} backend files and 0 frontend files.`;
  } else if (backendCount === 0 && frontendCount > 0) {
    detected = "frontend";
    details = `Detected ${frontendCount} frontend files and 0 backend files.`;
  } else {
    detected = "fullstack";
    details = `Detected ${frontendCount} frontend files and ${backendCount} backend files.`;
  }

  const langDetection = detectProjectLanguage(files);

  return {
    detected,
    frontendFileCount: frontendCount,
    backendFileCount: backendCount,
    totalFiles: files.length,
    details,
    languageDetection: langDetection,
  };
}
