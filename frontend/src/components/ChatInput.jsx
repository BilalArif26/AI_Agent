import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Camera,
  FileText,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Wand2,
  X,
} from "lucide-react";
import { useSpeechInput } from "../hooks/useSpeechInput";
import { formatFileSize } from "../utils/formatters";
import ModelSelector from "./ModelSelector";

export default function ChatInput({
  value,
  onChange,
  onSend,
  disabled = false,
  isSending = false,
  isAuthenticated,
  onGuestUploadBlocked,
  models = [],
  selectedModelId,
  onSelectModel,
  onLockedModelClick,
  attachedFiles = [],
  onAddFiles,
  onRemoveFile,
  onOpenGenerator,
  onError,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const textareaRef = useRef(null);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const { isListening, toggleListening } = useSpeechInput({
    onTranscript: (transcript) => {
      onChange((value ? `${value.trimEnd()} ` : "") + transcript);
      textareaRef.current?.focus();
    },
    onError,
  });

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const handlePlusClick = () => {
    // Strictly show upload options only after authentication
    if (!isAuthenticated) {
      onGuestUploadBlocked?.();
      return;
    }
    setMenuOpen((prev) => !prev);
  };

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) {
      onAddFiles?.(selected);
    }
    e.target.value = "";
    setMenuOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if ((value.trim() || attachedFiles.length > 0) && !isSending && !disabled) {
        onSend();
      }
    }
  };

  const canSend =
    (value.trim().length > 0 || attachedFiles.length > 0) && !isSending && !disabled;

  return (
    <div className="safe-bottom mx-auto w-full max-w-3xl shrink-0 px-3 pt-2 sm:px-6 sm:pb-4">
      {/* Hidden real file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Gemini-inspired pill container */}
      <div className="rounded-[24px] border border-[#333537] bg-[#1E1F20] px-2.5 py-2 shadow-xl transition focus-within:border-[#5F6368] sm:rounded-[28px] sm:px-3 sm:py-2.5">
        {/* Attached files preview chips */}
        {attachedFiles.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5 px-1.5 pt-0.5 sm:gap-2 sm:px-2 sm:pt-1">
            {attachedFiles.map((file, idx) => {
              const isImg = file.type?.startsWith("image/");
              return (
                <div
                  key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-[#3C4043] bg-[#282A2C] px-2.5 py-1 text-[11px] text-[#E3E3E3] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs"
                >
                  {isImg ? (
                    <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#C58AF9]" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#8AB4F8]" />
                  )}
                  <span className="max-w-[120px] truncate sm:max-w-[140px]">
                    {file.name}
                  </span>
                  <span className="text-[10px] text-[#9AA0A6]">
                    {formatFileSize(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFile(idx)}
                    className="rounded-full p-0.5 text-[#9AA0A6] hover:bg-[#3C4043] hover:text-white"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isListening
              ? "Listening... speak now"
              : "Ask NovaChat AI..."
          }
          disabled={isSending}
          className="custom-scroll max-h-[160px] w-full resize-none bg-transparent px-2.5 py-1 text-[15px] leading-relaxed text-[#E3E3E3] placeholder-[#9AA0A6] outline-none disabled:opacity-60 sm:px-3 sm:py-1.5"
        />

        {/* Bottom action toolbar */}
        <div className="mt-1 flex items-center justify-between gap-1 px-0.5 sm:gap-2 sm:px-1">
          {/* Left: Plus upload button (auth gated) + mobile camera */}
          <div className="relative flex shrink-0 items-center gap-0.5 sm:gap-1" ref={menuRef}>
            <button
              type="button"
              onClick={handlePlusClick}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#C4C7C5] transition hover:bg-[#333537] hover:text-white sm:h-9 sm:w-9"
              title={
                isAuthenticated
                  ? "Upload files, take photo, or generate documents"
                  : "Sign in to upload files"
              }
              aria-label="Open upload options"
            >
              <Plus
                className={`h-5 w-5 transition-transform duration-200 ${
                  menuOpen ? "rotate-45" : ""
                }`}
              />
            </button>

            {menuOpen && isAuthenticated && (
              <div className="fixed inset-x-3 bottom-20 z-50 w-auto rounded-2xl border border-[#3C4043] bg-[#242628] py-1.5 shadow-2xl animate-slide-up sm:absolute sm:inset-x-auto sm:bottom-full sm:left-0 sm:mb-2 sm:w-60">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#E3E3E3] transition hover:bg-[#333537]"
                >
                  <ImageIcon className="h-4 w-4 text-[#C58AF9]" />
                  <span>Upload Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#E3E3E3] transition hover:bg-[#333537]"
                >
                  <Paperclip className="h-4 w-4 text-[#8AB4F8]" />
                  <span>Upload PDF / DOC / TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#E3E3E3] transition hover:bg-[#333537]"
                >
                  <Camera className="h-4 w-4 text-emerald-400" />
                  <span>Take Photo (Camera)</span>
                </button>
                <div className="my-1 border-t border-[#333537]" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenGenerator?.("pdf");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#E3E3E3] transition hover:bg-[#333537]"
                >
                  <FileText className="h-4 w-4 text-sky-400" />
                  <span>Generate PDF / Word</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenGenerator?.("image");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#E3E3E3] transition hover:bg-[#333537]"
                >
                  <Wand2 className="h-4 w-4 text-amber-300" />
                  <span>Generate AI Image</span>
                </button>
              </div>
            )}

            {/* Direct Mobile Camera Shortcut */}
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  onGuestUploadBlocked?.();
                  return;
                }
                cameraInputRef.current?.click();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#C4C7C5] transition hover:bg-[#333537] hover:text-white sm:hidden"
              title="Take Photo"
              aria-label="Take Photo"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          {/* Right: Model Selector + Microphone + Send */}
          <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
            <ModelSelector
              models={models}
              selectedModelId={selectedModelId}
              onSelect={onSelectModel}
              onLockedClick={onLockedModelClick}
              dropDirection="up"
            />
            
            <button
              type="button"
              onClick={toggleListening}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition sm:h-9 sm:w-9 ${
                isListening
                  ? "animate-pulse bg-red-500/20 text-red-300"
                  : "text-[#C4C7C5] hover:bg-[#333537] hover:text-white"
              }`}
              title={isListening ? "Stop listening" : "Voice input"}
              aria-label={isListening ? "Stop listening" : "Voice input"}
            >
              {isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onSend}
              disabled={!canSend}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition sm:h-9 sm:w-9 ${
                canSend
                  ? "bg-[#E3E3E3] text-[#131314] hover:bg-white"
                  : "cursor-not-allowed bg-[#282A2C] text-[#5F6368]"
              }`}
              title="Send message"
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4 stroke-[2.4]" />
            </button>
          </div>
        </div>
      </div>

      <p className="mt-1.5 text-center text-[10px] text-[#7A7E85] sm:mt-2 sm:text-[11px]">
        NovaChat AI can make mistakes. Verify important information.
      </p>
    </div>
  );
}