import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Lock, Sparkles, Zap } from "lucide-react";

export default function ModelSelector({
  models = [],
  selectedModelId,
  onSelect,
  onLockedClick,
  dropDirection = "up",
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedModel =
    models.find((m) => m.id === selectedModelId) || models[0] || null;

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const geminiModels = models.filter((m) => m.provider === "gemini");
  const groqModels = models.filter((m) => m.provider === "groq");

  const handleChoose = (model) => {
    if (model.locked) {
      setOpen(false);
      onLockedClick?.(model);
      return;
    }
    onSelect(model.id);
    setOpen(false);
  };

  const renderGroup = (title, items, IconComponent, accentClass) => {
    if (!items.length) return null;
    return (
      <div className="py-1">
        <div className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#9AA0A6]">
          <IconComponent className={`h-3 w-3 ${accentClass}`} />
          <span>{title}</span>
        </div>
        {items.map((model) => {
          const isSelected = model.id === selectedModel?.id;
          return (
            <button
              key={model.id}
              type="button"
              onClick={() => handleChoose(model)}
              className={`flex w-full items-start gap-2.5 px-3 py-2 text-left transition ${
                model.locked
                  ? "cursor-pointer opacity-70 hover:bg-[#282A2C]"
                  : isSelected
                    ? "bg-[#2C3340] text-white"
                    : "hover:bg-[#282A2C]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-medium text-[#E3E3E3]">
                    {model.name}
                  </span>
                  {model.locked ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      <Lock className="h-2.5 w-2.5" />
                      PRO
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#4285F4]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#8AB4F8]">
                      {model.badge || "Free"}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-[#9AA0A6]">
                  {model.description}
                </p>
              </div>
              <div className="mt-1 shrink-0">
                {model.locked ? (
                  <Lock className="h-3.5 w-3.5 text-amber-300/80" />
                ) : isSelected ? (
                  <Check className="h-4 w-4 text-[#8AB4F8]" />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#E3E3E3] transition hover:bg-[#333537]"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {selectedModel?.provider === "groq" ? (
          <Zap className="h-3.5 w-3.5 text-amber-400" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 text-[#8AB4F8]" />
        )}
        <span className="max-w-[130px] truncate sm:max-w-[160px]">
          {selectedModel?.short_label || selectedModel?.name || "Select model"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#9AA0A6] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`custom-scroll absolute right-0 z-50 max-h-[380px] w-72 overflow-y-auto rounded-2xl border border-[#3C4043] bg-[#1E1F20] py-1.5 shadow-2xl animate-slide-up sm:w-80 ${
            dropDirection === "up" ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {renderGroup("Google Gemini", geminiModels, Sparkles, "text-[#8AB4F8]")}
          <div className="my-1 border-t border-[#2C2E30]" />
          {renderGroup("Groq LPU", groqModels, Zap, "text-amber-400")}
        </div>
      )}
    </div>
  );
}
