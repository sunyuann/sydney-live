"use client";

import { useState } from "react";

interface CopyViewLinkProps {
  href: string;
  compact?: boolean;
}

export function CopyViewLink({ href, compact = false }: CopyViewLinkProps) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className={`copy-view-link ${compact ? "copy-view-link-compact" : ""}`}
      aria-label={copied ? "View link copied" : "Copy view link"}
      title="Copy a link to this view"
      onClick={() => {
        const write = async () => {
          try {
            await navigator.clipboard.writeText(href);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          } catch {
            setCopied(false);
          }
        };
        void write();
      }}
    >
      {copied ? "Copied" : compact ? "Link" : "Copy view link"}
    </button>
  );
}
