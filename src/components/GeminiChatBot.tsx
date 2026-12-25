import React, { useState, useRef, useEffect } from "react";
import { apiUrl } from "../lib/apiConfig";
import {
  Bot,
  Send,
  Sparkles,
  X,
  Paperclip,
  Trash2,
  Minimize2,
  Maximize2,
  Copy,
  Check,
  Image as ImageIcon,
  RotateCcw,
  Layers,
  Cpu,
  FileCode,
  ArrowUpRight,
  HelpCircle,
  Eye,
  AlertCircle,
} from "lucide-react";
import { ChatMessage, ReferenceImagePayload, ProjectFile } from "../types";

interface GeminiChatBotProps {
  isOpen: boolean;
  onClose: () => void;
  sourceLang: string;
  targetLang: string;
  targetFrontend: string;
  targetBackend: string;
  targetDescription: string;
  onSetTargetDescription?: (val: string) => void;
  targetImage: ReferenceImagePayload | null;
  onSetTargetImage?: (img: ReferenceImagePayload | null) => void;
  sourceFiles?: ProjectFile[];
  currentCode?: string;
  onOpenTargetSpecModal?: () => void;
}

export function GeminiChatBot({
  isOpen,
  onClose,
  sourceLang,
  targetLang,
  targetFrontend,
  targetBackend,
  targetDescription,
  onSetTargetDescription,
  targetImage,
  onSetTargetImage,
  sourceFiles = [],
  currentCode = "",
  onOpenTargetSpecModal,
}: GeminiChatBotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "initial-welcome",
      role: "model",
      content: `👋 Hello! I am your **Gemini AI Architecture & Code Transition Specialist**.

I am equipped with multimodal reasoning to understand your **source code**, your **targeted language specification**, and any **uploaded UI mockups or architecture diagrams**.

How can I help guide your migration today?`,
      timestamp: Date.now(),
    },
  ]);

  const [inputPrompt, setInputPrompt] = useState("");
  const [attachedImage, setAttachedImage] = useState<ReferenceImagePayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSpecDetails, setShowSpecDetails] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      textareaRef.current?.focus();
    }
  }, [isOpen, messages, isLoading]);

  if (!isOpen) return null;

  const handleCopyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload an image file (PNG, JPG, WebP).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setAttachedImage({
        data: dataUrl,
        mimeType: file.type,
        name: file.name,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSendMessage = async (textToSend?: string) => {
    const prompt = (textToSend || inputPrompt).trim();
    if (!prompt && !attachedImage) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      image: attachedImage || undefined,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInputPrompt("");
    setAttachedImage(null);
    setIsLoading(true);
    setChatError(null);

    // Build source sample
    let sourceSample = "";
    if (sourceFiles.length > 0) {
      sourceSample = sourceFiles
        .slice(0, 3)
        .map((f) => `// File: ${f.path}\n${f.content.slice(0, 600)}`)
        .join("\n\n");
    } else if (currentCode) {
      sourceSample = currentCode.slice(0, 1500);
    }

    try {
      const res = await fetch(apiUrl("/api/gemini/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content,
            image: m.image
              ? {
                  data: m.image.data,
                  mimeType: m.image.mimeType,
                  name: m.image.name,
                }
              : undefined,
          })),
          targetContext: {
            sourceLang,
            targetLang,
            targetFrontend,
            targetBackend,
            targetDescription,
            targetImage: targetImage
              ? {
                  data: targetImage.data,
                  mimeType: targetImage.mimeType,
                  name: targetImage.name,
                }
              : null,
            sourceCodeSample: sourceSample,
          },
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || `Server responded with status ${res.status}`);
      }

      const assistantMessage: ChatMessage = {
        id: `model-${Date.now()}`,
        role: "model",
        content: data.content || "I have analyzed your request.",
        timestamp: data.timestamp || Date.now(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      console.error("[ChatBot Error]", err);
      setChatError(err.message || "Failed to communicate with Gemini API.");
      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        role: "model",
        content: `⚠️ **Error:** ${err.message || "Unable to retrieve response."}\n\nPlease verify that your Gemini API key is configured or click retry.`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearHistory = () => {
    if (confirm("Reset conversation history?")) {
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: "model",
          content: `Conversation reset. I am ready to advise on your **${sourceLang}** ➔ **${targetLang}** (${targetFrontend} + ${targetBackend}) transition.`,
          timestamp: Date.now(),
        },
      ]);
      setChatError(null);
    }
  };

  const starterPrompts = [
    `How will my ${sourceLang} business logic map to ${targetBackend}?`,
    `Break down the target UI component structure for ${targetFrontend}`,
    targetImage
      ? "Analyze the attached target mockup image and generate matching UI layout"
      : "What dependencies should I include in the target architecture?",
    targetDescription
      ? "Validate my target architecture description against best practices"
      : `Suggest an optimal architecture pattern for ${targetFrontend} + ${targetBackend}`,
  ];

  // Helper to render markdown text with formatted code blocks
  const renderMessageContent = (content: string, messageId: string) => {
    const codeBlockRegex = /```([a-zA-Z0-9_+#.-]*)\n([\s\S]*?)```/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let blockCount = 0;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      // Text before code block
      if (match.index > lastIndex) {
        const textChunk = content.slice(lastIndex, match.index);
        parts.push(
          <div key={`text-${lastIndex}`} className="whitespace-pre-wrap leading-relaxed text-zinc-200">
            {formatInlineMarkdown(textChunk)}
          </div>
        );
      }

      const lang = match[1] || "code";
      const codeSnippet = match[2].trim();
      const codeId = `${messageId}-block-${blockCount++}`;

      parts.push(
        <div key={codeId} className="my-2.5 rounded-lg border border-[#2B3248] bg-[#0A0D15] overflow-hidden shadow-md">
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#141824] border-b border-[#252B3E] text-[11px] font-mono">
            <span className="text-cyan-400 font-semibold uppercase">{lang}</span>
            <button
              onClick={() => handleCopyCode(codeSnippet, codeId)}
              className="flex items-center gap-1 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              {copiedId === codeId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-sans">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="font-sans">Copy</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3 text-[11px] font-mono text-zinc-200 overflow-x-auto leading-relaxed bg-[#0B0E17]">
            <code>{codeSnippet}</code>
          </pre>
        </div>
      );

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < content.length) {
      const remaining = content.slice(lastIndex);
      parts.push(
        <div key={`text-remaining`} className="whitespace-pre-wrap leading-relaxed text-zinc-200">
          {formatInlineMarkdown(remaining)}
        </div>
      );
    }

    return parts;
  };

  const formatInlineMarkdown = (text: string) => {
    // Bold text formatting
    const boldRegex = /\*\*(.*?)\*\*/g;
    const segments: React.ReactNode[] = [];
    let curIdx = 0;
    let bMatch: RegExpExecArray | null;

    while ((bMatch = boldRegex.exec(text)) !== null) {
      if (bMatch.index > curIdx) {
        segments.push(text.slice(curIdx, bMatch.index));
      }
      segments.push(
        <strong key={`b-${bMatch.index}`} className="text-white font-semibold">
          {bMatch[1]}
        </strong>
      );
      curIdx = bMatch.index + bMatch[0].length;
    }
    if (curIdx < text.length) {
      segments.push(text.slice(curIdx));
    }
    return segments;
  };

  return (
    <div
      className={`fixed z-50 transition-all duration-200 flex flex-col shadow-2xl border border-[#232A40] bg-[#0E111C] ${
        isExpanded
          ? "inset-4 sm:inset-10 rounded-2xl"
          : "bottom-4 right-4 sm:bottom-6 sm:right-6 w-[94vw] sm:w-[480px] h-[650px] max-h-[85vh] rounded-xl"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#131726] border-b border-[#21273C] rounded-t-xl shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-white tracking-wide truncate">
                Gemini Architecture Assistant
              </h3>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-semibold">
                gemini-3.8-flash
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 font-mono truncate">
              <span className="text-zinc-300">{sourceLang}</span>
              <span>➔</span>
              <span className="text-cyan-300 font-semibold">{targetFrontend}</span>
              <span>+</span>
              <span className="text-emerald-300 font-semibold">{targetBackend}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setShowSpecDetails(!showSpecDetails)}
            title="Inspect Target Language Spec & Mockup Image"
            className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
              targetDescription || targetImage
                ? "bg-cyan-950/60 border-cyan-500/50 text-cyan-300"
                : "border-[#252C42] hover:bg-[#1A2033] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            onClick={handleClearHistory}
            title="Clear Chat History"
            className="p-1.5 rounded-lg border border-[#252C42] hover:bg-[#1A2033] text-zinc-400 hover:text-zinc-200 text-xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? "Collapse" : "Expand"}
            className="p-1.5 rounded-lg border border-[#252C42] hover:bg-[#1A2033] text-zinc-400 hover:text-zinc-200 text-xs transition-colors cursor-pointer"
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onClose}
            title="Close Assistant"
            className="p-1.5 rounded-lg border border-[#252C42] hover:bg-rose-950/40 hover:border-rose-700/50 text-zinc-400 hover:text-rose-300 text-xs transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Target Spec & Multimodal Image Awareness Bar */}
      {(showSpecDetails || targetDescription || targetImage) && (
        <div className="bg-[#111524] border-b border-[#1E253A] px-3.5 py-2 text-xs animate-in slide-in-from-top-1 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 font-medium text-[11px] text-zinc-300">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Target Language & Architecture Context for LLM</span>
            </div>
            {onOpenTargetSpecModal && (
              <button
                onClick={onOpenTargetSpecModal}
                className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 font-mono cursor-pointer"
              >
                <span>Edit Spec & Mockups</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            {/* Target Description */}
            <div className="bg-[#0C0F1A] border border-[#1E2436] rounded p-2">
              <span className="text-[10px] uppercase font-mono text-zinc-400 font-semibold block mb-0.5">
                Target Description:
              </span>
              <p className="text-zinc-300 line-clamp-2 text-[11px] font-sans">
                {targetDescription || "No custom target description provided yet."}
              </p>
            </div>

            {/* Target Image Mockup */}
            <div className="bg-[#0C0F1A] border border-[#1E2436] rounded p-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-mono text-zinc-400 font-semibold block mb-0.5">
                  Target Visual Mockup:
                </span>
                <p className="text-zinc-300 text-[11px] truncate">
                  {targetImage ? targetImage.name || "Mockup attached" : "No image attached"}
                </p>
              </div>
              {targetImage && (
                <img
                  src={targetImage.previewUrl || targetImage.data}
                  alt="Target Mockup"
                  className="w-8 h-8 rounded border border-cyan-500/40 object-cover shrink-0 bg-black/40"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs font-sans">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}
            >
              {!isUser && (
                <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                  <Bot className="w-3.5 h-3.5 text-white" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 shadow-sm ${
                  isUser
                    ? "bg-cyan-600 text-white rounded-tr-none"
                    : "bg-[#141826] border border-[#232A3E] text-zinc-200 rounded-tl-none"
                }`}
              >
                {/* Attached Image in Message */}
                {msg.image && (
                  <div className="mb-2 rounded-lg overflow-hidden border border-white/20 bg-black/30 max-w-[240px]">
                    <img
                      src={msg.image.previewUrl || msg.image.data}
                      alt={msg.image.name || "Attached Reference"}
                      className="w-full max-h-40 object-cover"
                    />
                    {msg.image.name && (
                      <div className="px-2 py-1 text-[10px] text-zinc-300 font-mono truncate bg-black/50">
                        {msg.image.name}
                      </div>
                    )}
                  </div>
                )}

                {/* Message Body */}
                <div className="text-[12px]">
                  {renderMessageContent(msg.content, msg.id)}
                </div>

                <div className="text-[9px] font-mono text-zinc-400 mt-1 text-right">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          );
        })}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex gap-2.5 justify-start animate-fadeIn">
            <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="w-3.5 h-3.5 text-white animate-spin" />
            </div>
            <div className="bg-[#141826] border border-[#232A3E] rounded-xl rounded-tl-none px-4 py-3 text-zinc-300 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse delay-75" />
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse delay-150" />
              <span className="text-[11px] text-zinc-400 font-mono ml-1.5">
                Gemini reasoning with target architecture & visuals...
              </span>
            </div>
          </div>
        )}

        {/* Chat Error Notice */}
        {chatError && (
          <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-700/60 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1">{chatError}</span>
            <button
              onClick={() => handleSendMessage()}
              className="px-2 py-0.5 rounded bg-rose-900/60 text-white font-semibold text-[10px] hover:bg-rose-800"
            >
              Retry
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Starter Prompts (if chat is fresh or user wants ideas) */}
      {messages.length <= 3 && !isLoading && (
        <div className="px-3 py-2 bg-[#0B0E17] border-t border-[#1C2234] flex flex-wrap gap-1.5 shrink-0">
          <span className="w-full text-[10px] font-mono text-zinc-400 uppercase font-semibold flex items-center gap-1 mb-0.5">
            <Sparkles className="w-3 h-3 text-amber-400" />
            Suggested Architectural Questions:
          </span>
          {starterPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(prompt)}
              className="text-[11px] text-left px-2.5 py-1 rounded-md bg-[#131726] hover:bg-[#1A2033] border border-[#242B40] hover:border-cyan-500/40 text-zinc-300 hover:text-white transition-all cursor-pointer truncate max-w-full"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input Composer */}
      <div className="p-3 bg-[#111422] border-t border-[#20263B] rounded-b-xl shrink-0">
        {/* Attached image preview pill */}
        {attachedImage && (
          <div className="mb-2 flex items-center gap-2 p-1.5 bg-[#171C2E] border border-cyan-500/40 rounded-lg max-w-fit">
            <img
              src={attachedImage.previewUrl || attachedImage.data}
              alt="Attached Preview"
              className="w-6 h-6 rounded object-cover border border-cyan-400/40"
            />
            <span className="text-[11px] text-cyan-200 font-mono truncate max-w-[180px]">
              {attachedImage.name || "Attached Mockup"}
            </span>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="text-zinc-400 hover:text-rose-400 p-0.5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2 bg-[#0A0D16] border border-[#242B40] focus-within:border-cyan-500 rounded-xl p-2 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach a mockup screenshot or diagram to this message"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-cyan-300 hover:bg-[#151928] transition-colors cursor-pointer shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Ask Gemini about target ${targetLang}, ${targetFrontend}, or architecture...`}
            className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none resize-none max-h-32 min-h-[24px] py-1 font-sans"
          />

          <button
            type="button"
            disabled={(!inputPrompt.trim() && !attachedImage) || isLoading}
            onClick={() => handleSendMessage()}
            className="p-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0 shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between mt-1.5 text-[10px] text-zinc-400 font-mono px-1">
          <span>Shift + Enter for new line • Enter to send</span>
          <span>Vision & Code Enabled</span>
        </div>
      </div>
    </div>
  );
}
