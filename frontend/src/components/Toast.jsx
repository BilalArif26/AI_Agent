import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const STYLES = {
  error: "border-red-500/40 bg-[#2a1718] text-red-200",
  success: "border-emerald-500/40 bg-[#15281f] text-emerald-200",
  info: "border-[#4285F4]/40 bg-[#1a2230] text-blue-100",
};

const ICONS = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const Icon = ICONS[toast.type] || Info;
  const style = STYLES[toast.type] || STYLES.info;

  return (
    <div className="fixed bottom-5 right-5 z-[100] max-w-sm animate-slide-up">
      <div
        className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md ${style}`}
        role="status"
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="text-sm leading-snug">{toast.message}</p>
        <button
          onClick={onDismiss}
          className="ml-1 rounded-full p-0.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
