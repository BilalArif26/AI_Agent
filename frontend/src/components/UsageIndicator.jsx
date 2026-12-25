import React from "react";
import { Clock, Zap } from "lucide-react";
import { formatCountdown } from "../utils/formatters";

export default function UsageIndicator({ usage, secondsLeft, compact = false }) {
  const limit = usage?.limit ?? 20;
  const remaining = usage?.remaining ?? limit;
  const used = usage?.used ?? 0;
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const isLow = remaining <= 4 && remaining > 0;
  const isExhausted = remaining === 0;

  const barColor = isExhausted
    ? "bg-red-400"
    : isLow
      ? "bg-amber-400"
      : "bg-gradient-to-r from-[#4285F4] to-[#9B72CB]";

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
          isExhausted
            ? "border-red-500/40 bg-red-500/10 text-red-300"
            : isLow
              ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
              : "border-[#3C4043] bg-[#1E1F20] text-[#C4C7C5]"
        }`}
        title={
          secondsLeft > 0
            ? `${remaining} of ${limit} left · Resets in ${formatCountdown(secondsLeft)}`
            : `${remaining} of ${limit} requests remaining every ${usage?.window_hours ?? 3} hours`
        }
      >
        <Zap className="h-3.5 w-3.5" />
        <span>
          {remaining}/{limit}
        </span>
        {secondsLeft > 0 && (isExhausted || isLow) && (
          <span className="ml-0.5 text-[11px] opacity-85">
            · {formatCountdown(secondsLeft)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#2C2E30] bg-[#18191A] p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-[#E3E3E3]">
          <Zap className="h-3.5 w-3.5 text-[#8AB4F8]" />
          Requests Left
        </span>
        <span
          className={`font-semibold tabular-nums ${
            isExhausted ? "text-red-300" : isLow ? "text-amber-300" : "text-[#E3E3E3]"
          }`}
        >
          {remaining} / {limit}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#282A2C]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#9AA0A6]">
        <Clock className="h-3 w-3" />
        {secondsLeft > 0 ? (
          <span className="tabular-nums">
            {isExhausted ? "Next slot in" : "Oldest resets in"}{" "}
            <strong className="font-medium text-[#C4C7C5]">
              {formatCountdown(secondsLeft)}
            </strong>
          </span>
        ) : (
          <span>Rolling {usage?.window_hours ?? 3}-hour window ready</span>
        )}
      </div>
    </div>
  );
}
