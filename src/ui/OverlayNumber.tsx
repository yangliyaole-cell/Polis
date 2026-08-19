import { useEffect, useState } from "react";

type OverlayNumberProps = {
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onCommit: (value: number) => void;
};

export function OverlayNumber({
  value,
  min,
  max,
  disabled,
  onCommit,
}: OverlayNumberProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    const next = Number.isFinite(parsed)
      ? Math.min(max, Math.max(min, Math.floor(parsed)))
      : value;
    onCommit(next);
    setEditing(false);
  };

  if (disabled) {
    return <strong className="overlay-number">{value}</strong>;
  }

  return (
    <span className="overlay-number-wrap">
      <strong
        className={editing ? "overlay-number overlay-number-sizer" : "overlay-number overlay-number-edit"}
        onClick={() => setEditing(true)}
      >
        {value}
      </strong>
      {editing ? (
        <input
          className="overlay-number-input"
          value={draft}
          autoFocus
          inputMode="numeric"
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
