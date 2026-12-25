import React from "react";
import { Menu, Sparkles } from "lucide-react";
import { getInitials } from "../utils/formatters";
import UsageIndicator from "./UsageIndicator";

export default function TopBar({
  onOpenMobileMenu,
  isAuthenticated,
  profile,
  activeModelName,
  usage,
  secondsLeft,
  onOpenAuth,
  onOpenProfile,
}) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between px-4 sm:px-6">
      {/* Left: mobile menu + brand/model indicator */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-full p-2 text-[#C4C7C5] transition hover:bg-[#282A2C] md:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#8AB4F8] md:hidden" />
          <div>
            <span className="text-base font-medium tracking-tight text-[#E3E3E3]">
              NovaChat
            </span>
            {activeModelName && (
              <span className="ml-2 hidden rounded-full border border-[#2C2E30] bg-[#1E1F20] px-2.5 py-0.5 text-[11px] font-medium text-[#9AA0A6] sm:inline-block">
                {activeModelName}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Usage badge + Login / Sign Up (or Profile Avatar) */}
      <div className="flex items-center gap-2.5">
        {isAuthenticated ? (
          <>
            <UsageIndicator usage={usage} secondsLeft={secondsLeft} compact />
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2 rounded-full border border-[#3C4043] bg-[#1E1F20] p-1 pr-3 text-xs font-medium text-[#E3E3E3] transition hover:bg-[#282A2C]"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <div className="gemini-spark-bg flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white">
                  {getInitials(profile?.full_name)}
                </div>
              )}
              <span className="hidden max-w-[120px] truncate sm:inline">
                {profile?.full_name || "Account"}
              </span>
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="rounded-full px-4 py-2 text-sm font-medium text-[#E3E3E3] transition hover:bg-[#282A2C]"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("signup")}
              className="rounded-full bg-[#8AB4F8] px-4 py-2 text-sm font-semibold text-[#131314] transition hover:bg-[#AECBFA]"
            >
              Sign up
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
