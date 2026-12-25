import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  FileDown,
  FileText,
  Image as ImageIcon,
  Sparkles,
  Zap,
} from "lucide-react";
import { formatFileSize } from "../utils/formatters";
import MarkdownRenderer from "./MarkdownRenderer";

export default function MessageList({
  messages = [],
  isSending = false,
  onExportMessage,
}) {
  const bottomRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-7 px-4 pb-8 pt-2 sm:px-6">
      {messages.map((msg) => {
        const isUser = msg.role === "user";
        const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];

        if (isUser) {
          return (
            <div key={msg.id} className="flex flex-col items-end gap-2 animate-fade-in">
              {attachments.length > 0 && (
                <div className="flex flex-wrap justify-end gap-2">
                  {attachments.map((att, idx) => (
                    <div
                      key={`${msg.id}-att-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#3C4043] bg-[#1E1F20] px-3 py-1.5 text-xs text-[#C4C7C5]"
                    >
                      {att.kind === "image" ? (
                        <ImageIcon className="h-3.5 w-3.5 text-[#C58AF9]" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-[#8AB4F8]" />
                      )}
                      <span className="max-w-[180px] truncate">{att.filename}</span>
                      {att.size_bytes > 0 && (
                        <span className="text-[10px] text-[#9AA0A6]">
                          ({formatFileSize(att.size_bytes)})
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="max-w-[85%] rounded-3xl rounded-tr-lg bg-[#282A2C] px-5 py-3 text-[15px] leading-relaxed text-[#E3E3E3] shadow-sm sm:max-w-[78%]">
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
              </div>
            </div>
          );
        }

        // Assistant turn
        const isGroq = msg.provider === "groq";
        return (
          <div key={msg.id} className="flex items-start gap-3.5 animate-fade-in">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                isGroq ? "bg-amber-500/20 text-amber-300" : "gemini-spark-bg text-white"
              }`}
            >
              {isGroq ? (
                <Zap className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              {msg.model_id && (
                <div className="mb-1 flex items-center gap-2 text-[11px] text-[#9AA0A6]">
                  <span className="font-medium text-[#C4C7C5]">
                    {isGroq ? "Groq" : "Gemini"}
                  </span>
                  <span>·</span>
                  <span className="font-mono">{msg.model_id}</span>
                </div>
              )}

              <MarkdownRenderer content={msg.content} />

              <div className="mt-2.5 flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCopy(msg.id, msg.content)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-[#9AA0A6] transition hover:bg-[#282A2C] hover:text-white"
                  title="Copy response"
                >
                  {copiedId === msg.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onExportMessage?.("pdf", msg.content)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-[#9AA0A6] transition hover:bg-[#282A2C] hover:text-white"
                  title="Download response as PDF"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => onExportMessage?.("docx", msg.content)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-[#9AA0A6] transition hover:bg-[#282A2C] hover:text-white"
                  title="Download response as Word DOCX"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>DOCX</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {isSending && (
        <div className="flex items-start gap-3.5 animate-fade-in">
          <div className="gemini-spark-bg mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
            <Sparkles className="h-4 w-4 animate-spin text-white" />
          </div>
          <div className="flex items-center gap-2 pt-2">
            <div className="typing-dot" />
            <div className="typing-dot" />
            <div className="typing-dot" />
            <span className="ml-1.5 text-xs text-[#9AA0A6]">Thinking...</span>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
