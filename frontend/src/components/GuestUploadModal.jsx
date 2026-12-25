import React from "react";
import { Lock, LogIn, UserPlus, X } from "lucide-react";

export default function GuestUploadModal({
  isOpen,
  title = "Sign in to upload files",
  description = "File uploads, mobile camera capture, chat history, and document generation are available to registered users. Sign in or create a free account to continue.",
  onClose,
  onLogin,
  onSignUp,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-[#3C4043] bg-[#1E1F20] p-6 text-center shadow-2xl animate-slide-up">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#9AA0A6] transition hover:bg-[#333537] hover:text-white"
          aria-label="Close popup"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4285F4]/15 text-[#8AB4F8]">
          <Lock className="h-6 w-6" />
        </div>

        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#9AA0A6]">{description}</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onLogin}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8AB4F8] px-4 py-2.5 text-sm font-semibold text-[#131314] transition hover:bg-[#AECBFA]"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={onSignUp}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-[#3C4043] bg-[#282A2C] px-4 py-2.5 text-sm font-medium text-[#E3E3E3] transition hover:bg-[#333537]"
          >
            <UserPlus className="h-4 w-4" />
            <span>Create Free Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}
