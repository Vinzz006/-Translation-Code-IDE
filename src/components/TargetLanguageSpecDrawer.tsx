import React, { useRef } from "react";
import {
  Sparkles,
  Image as ImageIcon,
  FileText,
  Trash2,
  UploadCloud,
  X,
  Check,
  Bot,
  Layers,
  Cpu,
  ArrowRight,
  Info,
} from "lucide-react";
import { ReferenceImagePayload } from "../types";

interface TargetLanguageSpecDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  targetLang: string;
  targetFrontend: string;
  targetBackend: string;
  targetDescription: string;
  onSetTargetDescription: (val: string) => void;
  targetImage: ReferenceImagePayload | null;
  onSetTargetImage: (img: ReferenceImagePayload | null) => void;
  onOpenChatBot?: () => void;
}

export function TargetLanguageSpecDrawer({
  isOpen,
  onClose,
  targetLang,
  targetFrontend,
  targetBackend,
  targetDescription,
  onSetTargetDescription,
  targetImage,
  onSetTargetImage,
  onOpenChatBot,
}: TargetLanguageSpecDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload a valid image file (PNG, JPG, WebP, SVG).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      onSetTargetImage({
        data: dataUrl,
        mimeType: file.type,
        name: file.name,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const presetTemplates = [
    {
      title: "Modern Dark SPA + REST API",
      text: "Modern dark theme with Tailwind CSS, responsive 3-column dashboard card grid, smooth hover animations, and type-safe async REST API endpoints with robust JSON error schemas.",
    },
    {
      title: "Clean Enterprise Architecture",
      text: "Strict Clean Architecture: decouple controllers, service layer, and domain entities. Use dependency injection, input validation schemas, and detailed docstrings.",
    },
    {
      title: "Accessible & Responsive UI",
      text: "High-contrast accessible theme, keyboard navigable menus, mobile-responsive layout, and clean form validation states with clear error indicators.",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-[#0E111C] border border-[#23293D] rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#131726] border-b border-[#21273C] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <span>Target Language Specification & Multimodal Vision</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 border border-cyan-500/40 text-cyan-300 font-semibold">
                  LLM Context
                </span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Provide custom architectural requirements and visual mockups for the targeted language so Gemini understands exactly what to generate.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-[#252C42] hover:bg-[#1A2033] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1 text-xs">
          {/* Active Target Banner */}
          <div className="p-3 rounded-xl bg-[#141828] border border-[#242B42] flex flex-wrap items-center justify-between gap-3 font-mono">
            <div className="flex items-center gap-2 text-zinc-300">
              <span className="text-zinc-500 uppercase text-[10px] font-bold">Active Target:</span>
              <span className="px-2 py-0.5 rounded bg-[#1C2236] text-cyan-300 font-semibold">
                {targetLang.toUpperCase()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-indigo-300">
                <Layers className="w-3.5 h-3.5" />
                <span className="text-[11px] truncate max-w-[170px]">{targetFrontend}</span>
              </div>
              <span className="text-zinc-600">•</span>
              <div className="flex items-center gap-1.5 text-emerald-300">
                <Cpu className="w-3.5 h-3.5" />
                <span className="text-[11px] truncate max-w-[170px]">{targetBackend}</span>
              </div>
            </div>
          </div>

          {/* Section 1: Description for Targeted Language */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-zinc-200 flex items-center gap-2 text-xs">
                <FileText className="w-4 h-4 text-cyan-400" />
                <span>Target Language & Architecture Description</span>
              </label>
              <span className="text-[10px] text-zinc-400 font-mono">Sent to Gemini LLM</span>
            </div>

            <p className="text-[11px] text-zinc-400">
              Describe your target constraints (e.g. state management, design tokens, endpoints, schema validations, async patterns):
            </p>

            <textarea
              rows={4}
              value={targetDescription}
              onChange={(e) => onSetTargetDescription(e.target.value)}
              placeholder="e.g. Modern dark theme with Tailwind CSS, responsive 3-column dashboard card grid, smooth hover animations, and type-safe async REST API endpoints with robust JSON error schemas..."
              className="w-full bg-[#101320] border border-[#22283B] focus:border-cyan-500 rounded-xl p-3 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none font-sans leading-relaxed resize-none transition-colors"
            />

            {/* Quick Inspiration Templates */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-mono text-zinc-400 uppercase font-semibold mr-1">
                Presets:
              </span>
              {presetTemplates.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSetTargetDescription(p.text)}
                  className="px-2 py-1 rounded-md bg-[#141826] hover:bg-[#1C2134] border border-[#22283A] hover:border-cyan-500/40 text-[10px] text-zinc-300 hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  {p.title}
                </button>
              ))}
            </div>
          </div>

          {/* Section 2: Visual Mockup / Architecture Image Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-zinc-200 flex items-center gap-2 text-xs">
                <ImageIcon className="w-4 h-4 text-indigo-400" />
                <span>Target Visual Mockup / Architecture Image Upload</span>
              </label>
              <span className="text-[10px] text-indigo-400 font-mono">Multimodal Vision</span>
            </div>

            <p className="text-[11px] text-zinc-400">
              Upload a screenshot, wireframe, or architecture diagram. Gemini will analyze the visual layout, color palette, and component hierarchy to generate matching code.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageFileChange}
            />

            {!targetImage ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#242A3E] hover:border-cyan-500/60 rounded-xl bg-[#101320] hover:bg-[#131726] p-6 flex flex-col items-center justify-center cursor-pointer transition-all text-center group"
              >
                <div className="w-10 h-10 rounded-full bg-[#181D2E] group-hover:bg-cyan-950 flex items-center justify-center text-zinc-400 group-hover:text-cyan-400 mb-2 transition-colors">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <p className="text-xs text-zinc-300 font-semibold mb-1">
                  Click to attach target mockup or diagram
                </p>
                <p className="text-[11px] text-zinc-400 font-mono">
                  Supports PNG, JPG, WebP, SVG • Up to 10MB
                </p>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#121626] border border-indigo-700/50 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={targetImage.previewUrl || targetImage.data}
                    alt="Target Mockup"
                    className="w-16 h-16 rounded-lg object-cover border border-indigo-500/40 shrink-0 bg-black/40 shadow-sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {targetImage.name || "Target Reference Image"}
                    </p>
                    <p className="text-[10px] text-indigo-300 font-mono mt-0.5">
                      Multimodal Image Active ({targetImage.mimeType})
                    </p>
                    <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-mono">
                      <Check className="w-3 h-3" />
                      Attached to Gemini LLM & Chatbot
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg border border-[#252C42] hover:bg-[#1C2134] text-zinc-300 text-xs transition-colors cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTargetImage(null)}
                    className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                    title="Remove Image"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#121626] border-t border-[#20263B] flex items-center justify-between gap-3 shrink-0">
          {onOpenChatBot && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChatBot();
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#181D2E] hover:bg-[#1F253B] border border-cyan-500/40 text-cyan-300 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Bot className="w-4 h-4 text-cyan-400" />
              <span>Discuss Spec with Gemini AI Bot</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-semibold text-xs transition-all shadow-md active:scale-95 cursor-pointer"
          >
            Save & Apply Specification
          </button>
        </div>
      </div>
    </div>
  );
}
