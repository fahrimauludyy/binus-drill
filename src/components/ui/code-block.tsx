"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

const KEYWORDS = new Set([
  "int",
  "long",
  "char",
  "void",
  "float",
  "double",
  "const",
  "return",
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "break",
  "continue",
  "struct",
  "typedef",
  "sizeof",
  "unsigned",
  "static",
  "size_t",
  "SET",
  "DOWHILE",
  "ENDDO",
  "IF",
  "THEN",
  "ENDIF",
  "PRINT",
  "MOD",
]);

function highlightLine(line: string): React.ReactNode[] {
  if (/^\s*#/.test(line)) {
    return [
      <span key="pp" className="text-[#34D399]">
        {line}
      </span>,
    ];
  }

  const commentIdx = line.indexOf("//");
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : "";

  const tokens = codePart.split(
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?(?:LL)?\b|\b[A-Za-z_]\w*\b)/g
  );

  const nodes: React.ReactNode[] = tokens.map((token, idx) => {
    if (!token) return null;
    if (
      (token.startsWith('"') && token.endsWith('"')) ||
      (token.startsWith("'") && token.endsWith("'"))
    ) {
      return (
        <span key={idx} className="text-[#FBBF24]">
          {token}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?(?:LL)?$/.test(token)) {
      return (
        <span key={idx} className="text-[#6EE7B7]">
          {token}
        </span>
      );
    }
    if (KEYWORDS.has(token)) {
      return (
        <span key={idx} className="text-[#10B981] font-medium">
          {token}
        </span>
      );
    }
    return (
      <span key={idx} className="text-[#E5E7EB]">
        {token}
      </span>
    );
  });

  if (commentPart) {
    nodes.push(
      <span key="comment" className="text-[#5C6470] italic">
        {commentPart}
      </span>
    );
  }
  return nodes;
}

interface CodeBlockProps {
  code: string;
  label?: string;
  className?: string;
  copyable?: boolean;
}

export function CodeBlock({
  code,
  label,
  className,
  copyable = true,
}: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const lines = code.replace(/\r\n/g, "\n").split("\n");

  return (
    <div
      className={cn(
        "rounded-xl border border-[#22262E] bg-[#0B0D10] overflow-hidden",
        className
      )}
    >
      {(label || copyable) && (
        <div className="flex items-center justify-between border-b border-[#22262E] bg-[#111317] px-3.5 py-2">
          <span className="text-xs font-medium text-[#9CA3AF]">
            {label ?? "Potongan Kode"}
          </span>
          {copyable && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[#9CA3AF] transition-colors hover:bg-[#181B20] hover:text-[#F3F4F6] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                  <span className="text-[#10B981]">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
      <pre className="overflow-x-auto p-4 text-[13px] leading-6 font-mono">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="table-row">
              <span className="table-cell pr-4 text-right select-none text-[#5C6470] tabular-nums">
                {idx + 1}
              </span>
              <span className="table-cell whitespace-pre">
                {highlightLine(line)}
              </span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
