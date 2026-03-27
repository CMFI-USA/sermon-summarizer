"use client";
import { useState, useRef, useEffect } from "react";

interface Props {
  value: string;
  sermonId: string;
  field: string;
  multiline?: boolean;
  onSaved?: (newValue: string) => void;
}

export default function EditableText({
  value,
  sermonId,
  field,
  multiline = false,
  onSaved,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState(false);
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (editing && ref.current) ref.current.focus();
  }, [editing]);

  async function save() {
    if (text === value) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/sermon/${sermonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: text }),
      });
      if (!res.ok) throw new Error();
      setEditing(false);
      setFlash(true);
      onSaved?.(text);
      setTimeout(() => setFlash(false), 1500);
    } catch {
      // revert on error
      setText(value);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    const shared =
      "w-full rounded border border-blue-300 px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";
    return (
      <div className="flex flex-col gap-1">
        {multiline ? (
          <textarea
            ref={ref as React.RefObject<HTMLTextAreaElement>}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            className={shared}
            disabled={saving}
          />
        ) : (
          <input
            ref={ref as React.RefObject<HTMLInputElement>}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={shared}
            disabled={saving}
          />
        )}
        <div className="flex gap-2">
          <button
            onClick={save}
            disabled={saving}
            className="rounded bg-blue-600 px-3 py-1 text-xs text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            onClick={() => {
              setText(value);
              setEditing(false);
            }}
            className="rounded border border-gray-300 px-3 py-1 text-xs text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <span
      onClick={() => setEditing(true)}
      className={`cursor-pointer border-b border-dashed border-gray-300 transition hover:border-blue-400 ${flash ? "text-green-600" : ""}`}
      title="Click to edit"
    >
      {text}
      {flash && <span className="ml-2 text-xs text-green-600">✓ Saved</span>}
    </span>
  );
}
