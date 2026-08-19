import { useEffect, useState } from "react";

type SlotNameProps = {
  name: string;
  placeholder: string;
  editable: boolean;
  onCommit: (name: string) => void;
};

export function SlotName({ name, placeholder, editable, onCommit }: SlotNameProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const shown = name || placeholder;

  useEffect(() => {
    setDraft(name);
  }, [name]);

  if (!editable) {
    return (
      <div className="slot-name-wrap">
        <strong className="slot-name">{shown}</strong>
      </div>
    );
  }

  return (
    <div className="slot-name-wrap">
      <strong
        className={editing ? "slot-name slot-name-sizer" : "slot-name slot-name-edit"}
        onClick={() => {
          if (!editing) setEditing(true);
        }}
      >
        {shown}
      </strong>
      {editing ? (
        <input
          className="slot-name-input"
          value={draft}
          autoFocus
          maxLength={24}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            onCommit(draft);
            setEditing(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(name);
              setEditing(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}
