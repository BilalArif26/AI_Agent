import React, { useEffect, useState } from "react";
import {
  Download,
  FileText,
  FileType2,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "../services/api";
import { triggerBlobDownload } from "../utils/formatters";

const TABS = [
  { id: "pdf", label: "PDF Report", icon: FileText },
  { id: "docx", label: "Word (DOCX)", icon: FileType2 },
  { id: "image", label: "AI Image", icon: ImageIcon },
];

export default function GenerateModal({
  isOpen,
  initialTab = "pdf",
  accessToken,
  selectedModelId,
  conversationId,
  onClose,
  onSuccess,
  onError,
  onUsageRefresh,
}) {
  const [tab, setTab] = useState(initialTab);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [content, setContent] = useState("");
  const [draftWithAi, setDraftWithAi] = useState(true);
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [generating, setGenerating] = useState(false);
  const [previewImgUrl, setPreviewImgUrl] = useState(null);
  const [lastImageBlob, setLastImageBlob] = useState(null);
  const [lastFilename, setLastFilename] = useState("");

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab || "pdf");
      setPreviewImgUrl(null);
      setLastImageBlob(null);
      setLastFilename("");
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    return () => {
      if (previewImgUrl) URL.revokeObjectURL(previewImgUrl);
    };
  }, [previewImgUrl]);

  if (!isOpen) return null;

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!accessToken) {
      onError?.("Please sign in to generate downloadable files.");
      return;
    }

    setGenerating(true);
    try {
      if (tab === "image") {
        if (content.trim().length < 3) {
          onError?.("Please describe the image you want to generate.");
          setGenerating(false);
          return;
        }
        const { blob, filename } = await api.generateImage(accessToken, {
          prompt: content.trim(),
          aspect_ratio: aspectRatio,
          conversation_id: conversationId || null,
        });
        if (previewImgUrl) URL.revokeObjectURL(previewImgUrl);
        const url = URL.createObjectURL(blob);
        setPreviewImgUrl(url);
        setLastImageBlob(blob);
        setLastFilename(filename);
        onUsageRefresh?.();
        onSuccess?.(`Image generated: ${filename}`);
      } else {
        if (!title.trim()) {
          onError?.("Please enter a document title.");
          setGenerating(false);
          return;
        }
        if (!content.trim()) {
          onError?.(
            draftWithAi
              ? "Please describe the topic or outline for AI to write."
              : "Please enter the document content."
          );
          setGenerating(false);
          return;
        }

        const payload = {
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          content: draftWithAi ? "" : content.trim(),
          prompt: draftWithAi ? content.trim() : null,
          draft_with_ai: draftWithAi,
          model_id: selectedModelId,
          conversation_id: conversationId || null,
        };

        const { blob, filename } =
          tab === "pdf"
            ? await api.generatePdf(accessToken, payload)
            : await api.generateDocx(accessToken, payload);

        triggerBlobDownload(blob, filename);
        if (draftWithAi) onUsageRefresh?.();
        onSuccess?.(`Downloaded ${filename}`);
        onClose();
      }
    } catch (err) {
      onError?.(err.message || "Generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !generating) onClose();
      }}
    >
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-[#3C4043] bg-[#1E1F20] p-6 shadow-2xl animate-slide-up">
        <button
          type="button"
          onClick={onClose}
          disabled={generating}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#9AA0A6] transition hover:bg-[#333537] hover:text-white disabled:opacity-50"
          aria-label="Close generator"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <div className="gemini-spark-bg flex h-9 w-9 items-center justify-center rounded-xl">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Generate & Download</h2>
            <p className="text-xs text-[#9AA0A6]">
              Real PDF (ReportLab), Word (python-docx), and Gemini AI images
            </p>
          </div>
        </div>

        {/* Format tabs */}
        <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#131314] p-1">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition ${
                  active
                    ? "bg-[#282A2C] text-white shadow"
                    : "text-[#9AA0A6] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleGenerate} className="custom-scroll space-y-4 overflow-y-auto pr-1">
          {tab !== "image" ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#C4C7C5]">
                  Document Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Project Architecture Proposal"
                  className="w-full rounded-xl border border-[#3C4043] bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none focus:border-[#8AB4F8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#C4C7C5]">
                  Subtitle (optional)
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Prepared for Engineering Review"
                  className="w-full rounded-xl border border-[#3C4043] bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none focus:border-[#8AB4F8]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2C2E30] bg-[#131314] px-3.5 py-2.5">
                <div>
                  <span className="block text-xs font-medium text-[#E3E3E3]">
                    Draft full content with AI
                  </span>
                  <span className="block text-[11px] text-[#9AA0A6]">
                    Uses 1 request from your rolling quota
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={draftWithAi}
                  onChange={(e) => setDraftWithAi(e.target.checked)}
                  className="h-4 w-4 accent-[#8AB4F8]"
                />
              </label>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#C4C7C5]">
                  {draftWithAi ? "Topic / Instructions" : "Document Body (Markdown supported)"}
                </label>
                <textarea
                  rows={5}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={
                    draftWithAi
                      ? "Describe sections, key points, tone, and audience..."
                      : "## Overview\nPaste or write Markdown content here..."
                  }
                  className="w-full resize-none rounded-xl border border-[#3C4043] bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none focus:border-[#8AB4F8]"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#C4C7C5]">
                  Image Prompt
                </label>
                <textarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Describe the scene, lighting, style, and composition..."
                  className="w-full resize-none rounded-xl border border-[#3C4043] bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none focus:border-[#8AB4F8]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#C4C7C5]">
                  Aspect Ratio
                </label>
                <div className="flex flex-wrap gap-2">
                  {["1:1", "16:9", "9:16", "4:3", "3:4"].map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                        aspectRatio === ratio
                          ? "border-[#8AB4F8] bg-[#4285F4]/20 text-[#8AB4F8]"
                          : "border-[#3C4043] bg-[#131314] text-[#9AA0A6] hover:text-white"
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              {previewImgUrl && (
                <div className="overflow-hidden rounded-2xl border border-[#3C4043] bg-[#131314] p-2">
                  <img
                    src={previewImgUrl}
                    alt="Generated preview"
                    className="max-h-64 w-full rounded-xl object-contain"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      lastImageBlob && triggerBlobDownload(lastImageBlob, lastFilename)
                    }
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download {lastFilename}</span>
                  </button>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={generating}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8AB4F8] px-4 py-2.5 text-sm font-semibold text-[#131314] transition hover:bg-[#AECBFA] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating {tab.toUpperCase()}...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>
                  {tab === "image"
                    ? "Generate Image"
                    : `Generate & Download ${tab.toUpperCase()}`}
                </span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
