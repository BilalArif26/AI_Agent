import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-2xl border border-[#333537] bg-[#0D0E0F]">
      <div className="flex items-center justify-between border-b border-[#26282B] bg-[#18191A] px-3.5 py-1.5 text-[11px] text-[#9AA0A6]">
        <span className="font-mono uppercase">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[#C4C7C5] transition hover:bg-[#2C2E30] hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="custom-scroll overflow-x-auto p-3.5 text-[13px] leading-relaxed text-[#E3E3E3]">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text, keyPrefix = "i") {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`${keyPrefix}-${idx++}`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`${keyPrefix}-${idx++}`}
          className="rounded-md bg-[#282A2C] px-1.5 py-0.5 font-mono text-[0.88em] text-[#AECBFA]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`${keyPrefix}-${idx++}`} className="italic text-[#D2D5D9]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={`${keyPrefix}-${idx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#8AB4F8] underline decoration-[#8AB4F8]/40 underline-offset-2 hover:decoration-[#8AB4F8]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function parseTable(lines) {
  return lines
    .map((l) =>
      l
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim())
    )
    .filter((cells) => !cells.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s+/g, ""))));
}

export default function MarkdownRenderer({ content = "" }) {
  const blocks = [];
  const raw = String(content || "");
  const codeRegex = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  let blockKey = 0;

  while ((match = codeRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: "text", value: raw.slice(lastIndex, match.index) });
    }
    blocks.push({
      type: "code",
      language: match[1] || "text",
      value: match[2].replace(/\n$/, ""),
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < raw.length) {
    blocks.push({ type: "text", value: raw.slice(lastIndex) });
  }

  const renderTextBlock = (text, prefix) => {
    const lines = text.split("\n");
    const elements = [];
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        i++;
        continue;
      }

      // Table
      if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
        const tableLines = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          tableLines.push(lines[i]);
          i++;
        }
        const rows = parseTable(tableLines);
        if (rows.length > 0) {
          elements.push(
            <div
              key={`${prefix}-tbl-${i}`}
              className="custom-scroll my-3 overflow-x-auto rounded-2xl border border-[#333537]"
            >
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#1E1F20] text-[#E3E3E3]">
                  <tr>
                    {rows[0].map((cell, cIdx) => (
                      <th
                        key={cIdx}
                        className="border-b border-[#333537] px-3.5 py-2 font-semibold"
                      >
                        {renderInline(cell, `${prefix}-th-${i}-${cIdx}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26282B]">
                  {rows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#1E1F20]/50">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2 text-[#C4C7C5]">
                          {renderInline(cell, `${prefix}-td-${i}-${rIdx}-${cIdx}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        continue;
      }

      if (trimmed.startsWith("### ")) {
        elements.push(
          <h3
            key={`${prefix}-h3-${i}`}
            className="mb-1.5 mt-4 text-base font-semibold text-white"
          >
            {renderInline(trimmed.slice(4), `${prefix}-h3i-${i}`)}
          </h3>
        );
        i++;
        continue;
      }
      if (trimmed.startsWith("## ")) {
        elements.push(
          <h2
            key={`${prefix}-h2-${i}`}
            className="mb-2 mt-5 text-lg font-semibold text-white"
          >
            {renderInline(trimmed.slice(3), `${prefix}-h2i-${i}`)}
          </h2>
        );
        i++;
        continue;
      }
      if (trimmed.startsWith("# ")) {
        elements.push(
          <h1
            key={`${prefix}-h1-${i}`}
            className="mb-2 mt-5 text-xl font-bold text-white"
          >
            {renderInline(trimmed.slice(2), `${prefix}-h1i-${i}`)}
          </h1>
        );
        i++;
        continue;
      }

      if (trimmed === "---" || trimmed === "***") {
        elements.push(<hr key={`${prefix}-hr-${i}`} className="my-4 border-[#333537]" />);
        i++;
        continue;
      }

      if (/^>\s+/.test(trimmed)) {
        elements.push(
          <blockquote
            key={`${prefix}-bq-${i}`}
            className="my-2 border-l-2 border-[#8AB4F8] pl-3 text-sm italic text-[#C4C7C5]"
          >
            {renderInline(trimmed.replace(/^>\s+/, ""), `${prefix}-bqi-${i}`)}
          </blockquote>
        );
        i++;
        continue;
      }

      // Bullet list
      if (/^[-*•]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
          i++;
        }
        elements.push(
          <ul key={`${prefix}-ul-${i}`} className="my-2 list-disc space-y-1.5 pl-5 text-[#E3E3E3]">
            {items.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(item, `${prefix}-uli-${i}-${idx}`)}
              </li>
            ))}
          </ul>
        );
        continue;
      }

      // Numbered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
          i++;
        }
        elements.push(
          <ol key={`${prefix}-ol-${i}`} className="my-2 list-decimal space-y-1.5 pl-5 text-[#E3E3E3]">
            {items.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(item, `${prefix}-oli-${i}-${idx}`)}
              </li>
            ))}
          </ol>
        );
        continue;
      }

      elements.push(
        <p key={`${prefix}-p-${i}`} className="my-2 leading-7 text-[#E3E3E3]">
          {renderInline(trimmed, `${prefix}-pi-${i}`)}
        </p>
      );
      i++;
    }
    return elements;
  };

  return (
    <div className="space-y-1 break-words text-[15px]">
      {blocks.map((block) =>
        block.type === "code" ? (
          <CodeBlock key={blockKey++} language={block.language} code={block.value} />
        ) : (
          <div key={blockKey++}>{renderTextBlock(block.value, `b${blockKey}`)}</div>
        )
      )}
    </div>
  );
}
