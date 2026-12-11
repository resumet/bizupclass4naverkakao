"use client";

import { useState } from "react";
import { copyText } from "./client";

export function CopyButton({ text, label = "복사", className = "btn" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? "복사됨 ✓" : label}
    </button>
  );
}
