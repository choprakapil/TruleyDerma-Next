"use client";

import { useState } from "react";
import { Plus, Trash2, Image as ImageIcon, ChevronUp, ChevronDown } from "lucide-react";
import MediaPickerModal from "./MediaPickerModal";

const IMAGE_KEY_PATTERN = /(image|img|before|after|combined|banner|avatar|logo|icon|photo)/i;

function formatLabel(key) {
  return String(key)
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function isImageValue(key, val) {
  if (typeof val !== "string") return false;
  if (val.startsWith("/images/") || val.startsWith("/api/uploads/") || val.startsWith("/banners/")) return true;
  return IMAGE_KEY_PATTERN.test(key) && (val.includes("/") || val === "");
}

function FieldNode({ fieldKey, value, onChange, depth = 0 }) {
  const [pickerOpen, setPickerOpen] = useState(false);

  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-2.5 py-1 cursor-pointer">
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
          className="rounded border-slate-300 text-[#C98294] focus:ring-[#C98294]"
        />
        <span className="text-xs font-semibold text-charcoal-900">{formatLabel(fieldKey)}</span>
      </label>
    );
  }

  if (typeof value === "number") {
    return (
      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
          {formatLabel(fieldKey)}
        </label>
        <input
          type="number"
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#C98294]"
        />
      </div>
    );
  }

  if (typeof value === "string" || value === null || value === undefined) {
    const strVal = value ?? "";
    const showImagePicker = isImageValue(fieldKey, strVal);
    const isLong = strVal.length > 90 || strVal.includes("\n") || /(description|subtitle|text|bio|note|excerpt|disclaimer|philosophy|address)/i.test(fieldKey);

    return (
      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
          {formatLabel(fieldKey)}
        </label>
        {showImagePicker ? (
          <div className="flex items-center gap-2">
            {strVal && (
              <img
                src={strVal}
                alt={fieldKey}
                className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
              />
            )}
            <input
              type="text"
              value={strVal}
              onChange={(e) => onChange(e.target.value)}
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#C98294]"
            />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#C98294] border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Pick</span>
            </button>
            <MediaPickerModal
              isOpen={pickerOpen}
              onClose={() => setPickerOpen(false)}
              onSelect={(url) => onChange(url)}
            />
          </div>
        ) : isLong ? (
          <textarea
            rows={3}
            value={strVal}
            onChange={(e) => onChange(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#C98294]"
          />
        ) : (
          <input
            type="text"
            value={strVal}
            onChange={(e) => onChange(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#C98294]"
          />
        )}
      </div>
    );
  }

  if (Array.isArray(value)) {
    const moveItem = (idx, dir) => {
      const target = idx + dir;
      if (target < 0 || target >= value.length) return;
      const next = [...value];
      [next[idx], next[target]] = [next[target], next[idx]];
      onChange(next);
    };
    const addItem = () => {
      const template = value[0];
      if (typeof template === "string") onChange([...value, ""]);
      else if (template && typeof template === "object") {
        const blank = {};
        for (const k of Object.keys(template)) {
          blank[k] = typeof template[k] === "number" ? 0 : typeof template[k] === "boolean" ? false : Array.isArray(template[k]) ? [] : "";
        }
        onChange([...value, blank]);
      } else {
        onChange([...value, ""]);
      }
    };

    return (
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
            {formatLabel(fieldKey)} ({value.length})
          </span>
          <button
            type="button"
            onClick={addItem}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Add Item</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {value.map((item, idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200/70 pb-1.5">
                <span className="text-[11px] font-bold text-slate-500">Item #{idx + 1}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-white disabled:opacity-30"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === value.length - 1}
                    className="p-1 rounded hover:bg-white disabled:opacity-30"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(value.filter((_, i) => i !== idx))}
                    className="p-1 rounded text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <FieldNode
                fieldKey={`item_${idx}`}
                value={item}
                onChange={(nextVal) => {
                  const next = [...value];
                  next[idx] = nextVal;
                  onChange(next);
                }}
                depth={depth + 1}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (typeof value === "object") {
    const keys = Object.keys(value);
    return (
      <div className={depth > 0 ? "space-y-3 pl-3 border-l-2 border-rose-100" : "space-y-4"}>
        {depth > 0 && !fieldKey.startsWith("item_") && (
          <div className="text-xs font-bold text-charcoal-900">{formatLabel(fieldKey)}</div>
        )}
        {keys.map((k) => (
          <FieldNode
            key={k}
            fieldKey={k}
            value={value[k]}
            onChange={(nextVal) => onChange({ ...value, [k]: nextVal })}
            depth={depth + 1}
          />
        ))}
      </div>
    );
  }

  return null;
}

export default function SmartFieldEditor({ value, onChange }) {
  const [rawMode, setRawMode] = useState(false);
  const [rawText, setRawText] = useState(() => JSON.stringify(value ?? {}, null, 2));
  const [rawError, setRawError] = useState("");

  const toggleMode = () => {
    if (!rawMode) {
      setRawText(JSON.stringify(value ?? {}, null, 2));
      setRawError("");
      setRawMode(true);
    } else {
      try {
        const parsed = JSON.parse(rawText);
        onChange(parsed);
        setRawError("");
        setRawMode(false);
      } catch (e) {
        setRawError("Invalid JSON: " + e.message);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={toggleMode}
          className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-600"
        >
          {rawMode ? "Switch to Visual Form" : "Switch to Advanced JSON"}
        </button>
      </div>

      {rawMode ? (
        <div className="space-y-2">
          {rawError && <p className="text-xs text-rose-600">{rawError}</p>}
          <textarea
            rows={18}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              try {
                const parsed = JSON.parse(e.target.value);
                setRawError("");
                onChange(parsed);
              } catch (err) {
                setRawError(err.message);
              }
            }}
            className="w-full p-3 font-mono text-xs border border-slate-200 rounded-xl bg-slate-950 text-emerald-300 focus:outline-none"
          />
        </div>
      ) : (
        <FieldNode fieldKey="root" value={value ?? {}} onChange={onChange} depth={0} />
      )}
    </div>
  );
}
