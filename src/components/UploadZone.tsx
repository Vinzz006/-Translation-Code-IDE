import React, { useRef, useState } from "react";
import {
  UploadCloud,
  FolderTree,
  FileCode,
  Sparkles,
  ArrowRight,
  Code2,
} from "lucide-react";
import { ProjectFile } from "../types";
import { flattenRedundantPathWrappers } from "../lib/treeUtils";
import { PRESET_PROJECTS } from "../data/presets";
import { scanUploadedFileList, scanDroppedItems } from "../lib/fileScanner";

interface UploadZoneProps {
  onFilesLoaded: (files: ProjectFile[], isSingleSnippet?: boolean) => void;
  onSelectPreset: (presetIndex: number) => void;
}

export function UploadZone({
  onFilesLoaded,
  onSelectPreset,
}: UploadZoneProps) {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragNotice, setDragNotice] = useState<string | null>(null);

  const processFileList = async (fileList: FileList) => {
    const loadedFiles = await scanUploadedFileList(fileList);
    if (loadedFiles.length > 0) {
      const flattened = flattenRedundantPathWrappers(loadedFiles);
      onFilesLoaded(flattened, loadedFiles.length === 1 && !fileList[0]?.webkitRelativePath);
    }
  };

  const handleFolderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFileList(e.target.files);
    }
    if (folderInputRef.current) folderInputRef.current.value = "";
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFileList(e.target.files);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const loaded = await scanDroppedItems(e.dataTransfer);
    if (loaded.length > 0) {
      const flattened = flattenRedundantPathWrappers(loaded);
      onFilesLoaded(flattened, loaded.length === 1);
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col items-center p-4 sm:p-6 bg-[#090A0F] text-zinc-300 select-none overflow-y-auto">
      {/* Hidden file & folder inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        // @ts-ignore
        webkitdirectory="true"
        directory=""
        className="hidden"
        onChange={handleFolderChange}
      />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="w-full max-w-2xl my-auto py-2 flex flex-col items-center text-center space-y-4 sm:space-y-5">
        {/* Main Drop Area */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => folderInputRef.current?.click()}
          className={`w-full p-6 sm:p-8 md:p-9 rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center space-y-3.5 shadow-xl ${
            isDragging
              ? "border-cyan-400 bg-cyan-950/20 shadow-[0_0_24px_rgba(6,182,212,0.2)] scale-[1.01]"
              : "border-[#23283B] hover:border-cyan-500/60 bg-[#0E1018] hover:bg-[#121522]"
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500/10 via-blue-500/10 to-indigo-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-md">
            <UploadCloud className="w-7 h-7" />
          </div>

          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-semibold text-white">
              Drag & drop your code or project folder here
            </h3>
            <p className="text-[11px] sm:text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
              Supports full multi-file directory structures (Python, React, Java, Go, Rust, C++) or individual code files
            </p>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                folderInputRef.current?.click();
              }}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold rounded-lg shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span>Upload Project Folder</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="px-3.5 py-2 bg-[#171B2A] hover:bg-[#20253A] text-zinc-200 text-xs font-medium rounded-lg border border-[#272D43] flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <FileCode className="w-3.5 h-3.5 text-indigo-400" />
              <span>Select File(s)</span>
            </button>
          </div>
        </div>

        {/* Preset Sample Projects */}
        <div className="w-full space-y-2">
          <div className="flex items-center gap-2 justify-center text-zinc-400 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Or test with a sample multi-file project:</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            {PRESET_PROJECTS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectPreset(idx)}
                className="p-3 rounded-lg bg-[#0E1018] hover:bg-[#141724] border border-[#202538] hover:border-[#2F3650] text-left transition-all cursor-pointer group shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white group-hover:text-cyan-300 transition-colors">
                    {preset.name}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase bg-[#141724] px-1.5 py-0.2 rounded border border-[#202538]">
                    {preset.sourceLang}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
                  {preset.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
