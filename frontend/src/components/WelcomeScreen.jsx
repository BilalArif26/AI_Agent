import React from "react";
import { Code2, FileText, Image as ImageIcon, Lightbulb, Sparkles, Wand2 } from "lucide-react";
import { getDynamicWelcome, QUICK_PROMPTS } from "../utils/welcomeMessages";

const CATEGORY_ICONS = {
  learn: Lightbulb,
  code: Code2,
  write: FileText,
  create: Wand2,
};

export default function WelcomeScreen({
  displayName,
  welcomeSeed = 0,
  onSelectPrompt,
  onOpenGenerator,
}) {
  const { heading, subline } = getDynamicWelcome(displayName, welcomeSeed);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-start px-3 pb-4 pt-5 text-center sm:min-h-full sm:justify-center sm:px-6 sm:pb-6 sm:pt-4">
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3 py-1 text-[11px] text-[#C4C7C5] sm:mb-4 sm:px-3.5 sm:py-1.5 sm:text-xs">
        <Sparkles className="h-3 w-3 text-[#8AB4F8] sm:h-3.5 sm:w-3.5" />
        <span>Powered by Google Gemini & Groq</span>
      </div>

      <h1 className="gemini-gradient-text px-1 text-2xl font-semibold leading-tight tracking-tight sm:text-5xl">
        {heading}
      </h1>
      <p className="mt-2 max-w-xl px-1 text-xs leading-relaxed text-[#9AA0A6] sm:mt-3 sm:text-base">
        {subline}
      </p>

      {/* Quick prompt suggestions */}
      <div className="mt-5 grid w-full grid-cols-1 gap-2 text-left sm:mt-8 sm:grid-cols-2 sm:gap-3">
        {QUICK_PROMPTS.map((item) => {
          const Icon = CATEGORY_ICONS[item.category] || Sparkles;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group rounded-xl border border-[#2C2E30] bg-[#1E1F20] p-3 transition hover:border-[#4285F4]/50 hover:bg-[#252729] sm:rounded-2xl sm:p-4"
            >
              <div className="mb-1 flex items-center gap-2 text-xs font-medium text-[#E3E3E3] sm:mb-2 sm:text-sm">
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#8AB4F8] transition group-hover:scale-110 sm:h-4 sm:w-4" />
                <span>{item.title}</span>
              </div>
              <p className="line-clamp-2 text-[11px] leading-relaxed text-[#9AA0A6] sm:text-xs">
                {item.prompt}
              </p>
            </button>
          );
        })}
      </div>

      {/* Direct generator pills */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:mt-5 sm:gap-2">
        <button
          type="button"
          onClick={() => onOpenGenerator("pdf")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3 py-1.5 text-[11px] font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white sm:px-3.5 sm:text-xs"
        >
          <FileText className="h-3 w-3 text-[#8AB4F8] sm:h-3.5 sm:w-3.5" />
          <span>Create PDF</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenGenerator("docx")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3 py-1.5 text-[11px] font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white sm:px-3.5 sm:text-xs"
        >
          <FileText className="h-3 w-3 text-sky-400 sm:h-3.5 sm:w-3.5" />
          <span>Create Word Doc</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenGenerator("image")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3 py-1.5 text-[11px] font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white sm:px-3.5 sm:text-xs"
        >
          <ImageIcon className="h-3 w-3 text-[#C58AF9] sm:h-3.5 sm:w-3.5" />
          <span>Generate Image</span>
        </button>
      </div>
    </div>
  );
}