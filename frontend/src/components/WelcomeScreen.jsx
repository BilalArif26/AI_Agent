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
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col items-center justify-center px-4 pb-6 pt-4 text-center sm:px-6">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3.5 py-1.5 text-xs text-[#C4C7C5]">
        <Sparkles className="h-3.5 w-3.5 text-[#8AB4F8]" />
        <span>Powered by Google Gemini & Groq</span>
      </div>

      <h1 className="gemini-gradient-text text-3xl font-semibold tracking-tight sm:text-5xl">
        {heading}
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9AA0A6] sm:text-base">
        {subline}
      </p>

      {/* Quick prompt suggestions */}
      <div className="mt-8 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-2">
        {QUICK_PROMPTS.map((item) => {
          const Icon = CATEGORY_ICONS[item.category] || Sparkles;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group rounded-2xl border border-[#2C2E30] bg-[#1E1F20] p-4 transition hover:border-[#4285F4]/50 hover:bg-[#252729]"
            >
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#E3E3E3]">
                <Icon className="h-4 w-4 text-[#8AB4F8] transition group-hover:scale-110" />
                <span>{item.title}</span>
              </div>
              <p className="line-clamp-2 text-xs leading-relaxed text-[#9AA0A6]">
                {item.prompt}
              </p>
            </button>
          );
        })}
      </div>

      {/* Direct generator pills */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => onOpenGenerator("pdf")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3.5 py-1.5 text-xs font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white"
        >
          <FileText className="h-3.5 w-3.5 text-[#8AB4F8]" />
          <span>Create PDF</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenGenerator("docx")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3.5 py-1.5 text-xs font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white"
        >
          <FileText className="h-3.5 w-3.5 text-sky-400" />
          <span>Create Word Doc</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenGenerator("image")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2C2E30] bg-[#1E1F20] px-3.5 py-1.5 text-xs font-medium text-[#C4C7C5] transition hover:border-[#3C4043] hover:bg-[#282A2C] hover:text-white"
        >
          <ImageIcon className="h-3.5 w-3.5 text-[#C58AF9]" />
          <span>Generate Image</span>
        </button>
      </div>
    </div>
  );
}
