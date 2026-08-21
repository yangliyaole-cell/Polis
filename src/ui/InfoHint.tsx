import { useEffect, useRef, useState } from "react";

type InfoHintProps = {
  lines: string[];
  label: string;
};

export function InfoHint({ lines, label }: InfoHintProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  if (lines.length === 0) return null;

  return (
    <span className="info-hint-wrap" ref={wrapRef}>
      <button
        type="button"
        className="info-hint-btn"
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
      >
        !
      </button>
      {open ? (
        <div className="info-hint-pop" role="tooltip">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null}
    </span>
  );
}
