"use client";

import { useEffect, useId, useRef, useState } from "react";
import { EXPLAINERS, type ExplainerId } from "@/lib/explainers";

export function Explainer({
  id,
  children,
}: {
  id: ExplainerId;
  children?: React.ReactNode;
}) {
  const copy = EXPLAINERS[id];
  const uid = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={rootRef} className="relative inline-flex align-baseline">
      <button
        type="button"
        className="explainer-trigger"
        aria-expanded={open}
        aria-controls={uid}
        onClick={() => setOpen((v) => !v)}
      >
        {children ?? copy.title.replace(/^What is /, "").replace(/\?$/, "")}
      </button>
      {open && (
        <span
          id={uid}
          role="tooltip"
          className="explainer-pop"
        >
          <strong className="block font-medium text-slate-ink">{copy.title}</strong>
          <span className="mt-1 block text-slate-body">{copy.body}</span>
        </span>
      )}
    </span>
  );
}
