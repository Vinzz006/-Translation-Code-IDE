import React, { useState } from "react";
import { Github, Check, Copy, ExternalLink, ShieldCheck, X, AlertCircle, Loader2 } from "lucide-react";
import { AuthUser, OAuthConfig } from "../types";

interface OAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthUser | null;
  oauthConfig: OAuthConfig | null;
  onLogin: (provider: "github" | "google") => Promise<void>;
  onLogout: () => void;
  isAuthenticating: boolean;
}

export function OAuthModal({
  isOpen,
  onClose,
  currentUser,
  oauthConfig,
  onLogin,
  onLogout,
  isAuthenticating,
}: OAuthModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"login" | "config">("login");

  if (!isOpen) return null;

  const devUrl =
    oauthConfig?.devCallbackUrl ||
    "https://ais-dev-yaeogbnkoqkbherun4bxsd-869232284314.asia-east1.run.app/auth/callback";
  const sharedUrl =
    oauthConfig?.sharedCallbackUrl ||
    "https://ais-pre-yaeogbnkoqkbherun4bxsd-869232284314.asia-east1.run.app/auth/callback";

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div
        className="relative w-full max-w-lg bg-[#0F1320] border border-[#222C44] rounded-2xl shadow-2xl overflow-hidden text-zinc-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E273F] bg-[#141A2D]/70">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-white">OAuth 2.0 Authentication</h3>
              <p className="text-[11px] text-zinc-400">Secure GitHub & Google Single Sign-On</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-[#1E273F] px-6 bg-[#0B0E18]">
          <button
            onClick={() => setActiveTab("login")}
            className={`py-2.5 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === "login"
                ? "border-cyan-400 text-cyan-400 font-semibold"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {currentUser ? "User Profile" : "Sign In"}
          </button>
          <button
            onClick={() => setActiveTab("config")}
            className={`py-2.5 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === "config"
                ? "border-cyan-400 text-cyan-400 font-semibold"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Provider Settings & URLs
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {activeTab === "login" && (
            <div>
              {currentUser ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-4 rounded-xl bg-[#14192B] border border-[#212942]">
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-12 h-12 rounded-full border border-cyan-500/40 object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white text-sm truncate">{currentUser.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                          {currentUser.provider}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 truncate">{currentUser.email}</p>
                      <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
                        Session Active & Valid
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#0B0E18] border border-[#1E263E] text-xs text-zinc-400">
                    <p className="mb-1 font-medium text-zinc-300">OAuth Permissions Granted:</p>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] text-zinc-400">
                      <li>Read developer profile and verified email</li>
                      <li>Run and preview sandboxed code translations</li>
                      <li>Sync conversion presets & multimodal parameters</li>
                    </ul>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      onClick={onClose}
                      className="px-4 py-2 rounded-lg bg-[#182035] hover:bg-[#202B47] text-xs text-zinc-200 font-medium transition-colors cursor-pointer"
                    >
                      Done
                    </button>
                    <button
                      onClick={() => {
                        onLogout();
                        onClose();
                      }}
                      className="px-4 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Log Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Authenticate using standard OAuth 2.0 popup authorization to access code conversion, AI code
                    execution, and preset syncing.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* GitHub Button */}
                    <button
                      id="modal-oauth-github"
                      disabled={isAuthenticating}
                      onClick={() => onLogin("github")}
                      className="flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-[#161B2B] hover:bg-[#1E253C] border border-[#25304C] hover:border-zinc-400 text-xs font-semibold text-white transition-all cursor-pointer shadow-md active:scale-98 disabled:opacity-50"
                    >
                      {isAuthenticating ? (
                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                      ) : (
                        <Github className="w-4 h-4 text-white" />
                      )}
                      <span>Sign in with GitHub</span>
                    </button>

                    {/* Google Button */}
                    <button
                      id="modal-oauth-google"
                      disabled={isAuthenticating}
                      onClick={() => onLogin("google")}
                      className="flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-[#161B2B] hover:bg-[#1E253C] border border-[#25304C] hover:border-zinc-400 text-xs font-semibold text-white transition-all cursor-pointer shadow-md active:scale-98 disabled:opacity-50"
                    >
                      {isAuthenticating ? (
                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                      )}
                      <span>Sign in with Google</span>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-800/40 text-xs text-cyan-200/90 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-cyan-300 mb-0.5">Direct Provider Popup Authentication</p>
                      <p className="text-[11px] text-cyan-200/75 leading-relaxed">
                        Polyglot requests standard identity profile scopes and transmits tokens via secure cross-origin
                        postMessage communication, fully compatible with the preview iframe.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "config" && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#141A2D] border border-[#212B47] text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Configured OAuth Credentials</span>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span
                      className={`px-2 py-0.5 rounded ${
                        oauthConfig?.githubConfigured ? "bg-emerald-950 text-emerald-300" : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      GitHub: {oauthConfig?.githubConfigured ? "Configured" : "Demo Mode"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        oauthConfig?.googleConfigured ? "bg-emerald-950 text-emerald-300" : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      Google: {oauthConfig?.googleConfigured ? "Configured" : "Demo Mode"}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  To use your real OAuth client applications, register the exact callback URLs below in your{" "}
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-400 underline inline-flex items-center gap-0.5"
                  >
                    GitHub Developer Settings <ExternalLink className="w-2.5 h-2.5" />
                  </a>{" "}
                  or{" "}
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-400 underline inline-flex items-center gap-0.5"
                  >
                    Google Cloud Console <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  .
                </p>
              </div>

              {/* Callback URLs list */}
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-zinc-300 font-medium">Development Callback URL</span>
                    <button
                      onClick={() => handleCopy(devUrl, "dev")}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-mono cursor-pointer"
                    >
                      {copiedField === "dev" ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy URL
                        </>
                      )}
                    </button>
                  </div>
                  <div className="p-2.5 bg-[#080B13] border border-[#1E263E] rounded-lg text-xs font-mono text-zinc-300 break-all select-all">
                    {devUrl}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-zinc-300 font-medium">Shared / Production Callback URL</span>
                    <button
                      onClick={() => handleCopy(sharedUrl, "shared")}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-mono cursor-pointer"
                    >
                      {copiedField === "shared" ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy URL
                        </>
                      )}
                    </button>
                  </div>
                  <div className="p-2.5 bg-[#080B13] border border-[#1E263E] rounded-lg text-xs font-mono text-zinc-300 break-all select-all">
                    {sharedUrl}
                  </div>
                </div>
              </div>

              {/* Required Env Vars */}
              <div className="p-3 bg-[#080B13] border border-[#1B2236] rounded-xl text-[11px] text-zinc-400">
                <span className="font-semibold text-zinc-300 block mb-1">Environment Variables in AI Studio:</span>
                <code className="block text-zinc-300 font-mono text-[10px] space-y-0.5">
                  <div>GITHUB_CLIENT_ID=your_client_id</div>
                  <div>GITHUB_CLIENT_SECRET=your_client_secret</div>
                  <div>GOOGLE_CLIENT_ID=your_google_id</div>
                  <div>GOOGLE_CLIENT_SECRET=your_google_secret</div>
                </code>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
