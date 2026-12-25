import React from "react";
import {
  FileText,
  Image as ImageIcon,
  LogIn,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { getInitials } from "../utils/formatters";
import UsageIndicator from "./UsageIndicator";

export default function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  isAuthenticated,
  profile,
  chats = [],
  activeChatId,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onOpenAuth,
  onOpenProfile,
  onOpenGenerator,
  usage,
  secondsLeft,
}) {
  const displayName = isAuthenticated ? profile?.full_name || "User" : "Guest";

  const sidebarContent = (isMobileDrawer = false) => {
    const isNarrow = !isMobileDrawer && collapsed;

    return (
      <aside
        className={`flex h-screen flex-col border-r border-[#26282B] bg-[#1E1F20] transition-[width] duration-200 ease-out ${
          isNarrow ? "w-[72px]" : "w-[272px]"
        }`}
      >
        {/* ------------------------------------------------------------ */}
        {/* FIXED TOP: Logo + Collapse + New Chat                        */}
        {/* ------------------------------------------------------------ */}
        <div className="shrink-0 px-3 pb-2 pt-3">
          <div
            className={`mb-3 flex items-center ${
              isNarrow ? "justify-center" : "justify-between"
            }`}
          >
            {!isNarrow && (
              <div className="flex items-center gap-2.5 pl-1">
                <div className="gemini-spark-bg flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <span className="text-[15px] font-semibold tracking-tight text-white">
                  NovaChat
                </span>
              </div>
            )}

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-full p-2 text-[#9AA0A6] transition hover:bg-[#333537] hover:text-white"
                aria-label="Close sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="rounded-full p-2 text-[#9AA0A6] transition hover:bg-[#333537] hover:text-white"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onNewChat();
              if (isMobileDrawer) onCloseMobile();
            }}
            className={`flex w-full items-center gap-2.5 rounded-full bg-[#282A2C] text-sm font-medium text-[#E3E3E3] transition hover:bg-[#333537] ${
              isNarrow ? "h-11 justify-center px-0" : "px-4 py-2.5"
            }`}
            title="New chat"
          >
            <Plus className="h-4 w-4 shrink-0 text-[#8AB4F8]" />
            {!isNarrow && <span>New chat</span>}
          </button>

          {!isNarrow && (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenGenerator("pdf");
                  if (isMobileDrawer) onCloseMobile();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#2C2E30] bg-[#18191A] px-2 py-1.5 text-[11px] font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white"
              >
                <FileText className="h-3.5 w-3.5 text-[#8AB4F8]" />
                <span>PDF / Doc</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenGenerator("image");
                  if (isMobileDrawer) onCloseMobile();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#2C2E30] bg-[#18191A] px-2 py-1.5 text-[11px] font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#C58AF9]" />
                <span>Image AI</span>
              </button>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------ */}
        {/* SCROLLABLE MIDDLE: ONLY Recent Chats scrolls                 */}
        {/* ------------------------------------------------------------ */}
        <div className="flex min-h-0 flex-1 flex-col px-3 pt-2">
          {!isNarrow && (
            <p className="mb-1.5 shrink-0 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#9AA0A6]">
              Recent Chats
            </p>
          )}

          <div className="custom-scroll min-h-0 flex-1 overflow-y-auto pb-2 pr-0.5">
            {!isAuthenticated ? (
              !isNarrow && (
                <div className="mx-1 mt-1 rounded-2xl border border-dashed border-[#3C4043] bg-[#18191A]/70 p-3.5 text-center">
                  <p className="text-xs leading-relaxed text-[#9AA0A6]">
                    Sign in to save conversations and access your history across devices.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#282A2C] px-3 py-1.5 text-xs font-medium text-[#8AB4F8] transition hover:bg-[#333537]"
                  >
                    <LogIn className="h-3 w-3" />
                    <span>Sign In</span>
                  </button>
                </div>
              )
            ) : chats.length === 0 ? (
              !isNarrow && (
                <p className="px-2 py-4 text-xs text-[#9AA0A6]">
                  No conversations yet. Start a new chat to begin.
                </p>
              )
            ) : (
              <ul className="space-y-0.5">
                {chats.map((chat) => {
                  const active = chat.id === activeChatId;
                  return (
                    <li key={chat.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectChat(chat.id);
                          if (isMobileDrawer) onCloseMobile();
                        }}
                        title={chat.title}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition ${
                          active
                            ? "bg-[#2C3340] text-white"
                            : "text-[#C4C7C5] hover:bg-[#282A2C] hover:text-white"
                        } ${isNarrow ? "justify-center px-0" : "pr-8"}`}
                      >
                        <MessageSquare className="h-4 w-4 shrink-0 text-[#9AA0A6]" />
                        {!isNarrow && (
                          <span className="truncate text-[13px]">{chat.title}</span>
                        )}
                      </button>
                      {!isNarrow && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteChat(chat.id);
                          }}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#9AA0A6] opacity-0 transition hover:bg-[#3C4043] hover:text-red-300 group-hover:opacity-100"
                          title="Delete chat"
                          aria-label="Delete chat"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* ------------------------------------------------------------ */}
        {/* FIXED BOTTOM: Usage Limit + Profile Section                  */}
        {/* ------------------------------------------------------------ */}
        <div className="shrink-0 border-t border-[#26282B] p-3">
          {!isNarrow && isAuthenticated && (
            <div className="mb-2.5">
              <UsageIndicator usage={usage} secondsLeft={secondsLeft} />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (isAuthenticated) onOpenProfile();
              else onOpenAuth("login");
              if (isMobileDrawer) onCloseMobile();
            }}
            className={`flex w-full items-center gap-2.5 rounded-2xl p-2 text-left transition hover:bg-[#282A2C] ${
              isNarrow ? "justify-center" : ""
            }`}
            title={isAuthenticated ? `${displayName} · Profile` : "Guest · Sign in"}
          >
            {isAuthenticated && profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="h-8 w-8 shrink-0 rounded-full border border-[#3C4043] object-cover"
              />
            ) : isAuthenticated ? (
              <div className="gemini-spark-bg flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
                {getInitials(displayName)}
              </div>
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3C4043] bg-[#282A2C] text-[#9AA0A6]">
                <User className="h-4 w-4" />
              </div>
            )}

            {!isNarrow && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#E3E3E3]">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-[#9AA0A6]">
                  {isAuthenticated
                    ? profile?.tier === "pro"
                      ? "Pro Plan"
                      : "Free Plan"
                    : "Click to sign in"}
                </p>
              </div>
            )}
          </button>
        </div>
      </aside>
    );
  };

  return (
    <>
      {/* Desktop fixed-height sidebar */}
      <div className="hidden h-screen shrink-0 md:block">{sidebarContent(false)}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] flex md:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm animate-fade-in"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-screen">{sidebarContent(true)}</div>
        </div>
      )}
    </>
  );
}
