import { useEffect, useState } from "react";

type OverlayNumberProps = {
  value: number;
  min: number;
  max: number;
  suffix?: string;
  disabled?: boolean;
  onCommit: (value: number) => void;
};

export function OverlayNumber({
  value,
  min,
  max,
  suffix,
  disabled,
  onCommit,
}: OverlayNumberProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const label = suffix ? `${value}${suffix}` : String(value);

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number(String(raw).replace(/[%\s,]/g, ""));
    const next = Number.isFinite(parsed)
      ? Math.min(max, Math.max(min, Math.floor(parsed)))
      : value;
    onCommit(next);
    setEditing(false);
  };

  if (disabled) {
    return <strong className="overlay-number">{label}</strong>;
  }

  return (
    <span className="overlay-number-wrap">
      <strong
        className={editing ? "overlay-number overlay-number-sizer" : "overlay-number overlay-number-edit"}
        onClick={() => setEditing(true)}
      >
        {label}
      </strong>
      {editing ? (
        <input
          className="overlay-number-input"
          value={draft}
          autoFocus
          inputMode="numeric"
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => commit(draft)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(String(value));
              setEditing(false);
            }
          }}
        />
      ) : null}
    </span>
  );
}
