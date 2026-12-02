"use client";

import React from "react";
import { BREAKDOWN_OPTIONS, supportsAccumulated, type Breakdown } from "@/lib/reports/breakdown";
import { Chip } from "./ui";

interface Props {
  /** The catalog entry's breakdowns; the control is hidden unless it includes accumulated. */
  breakdowns?: string[] | null;
  value: Breakdown;
  onChange: (value: Breakdown) => void;
  /** A select for tight toolbars; the default is chips with help text. */
  compact?: boolean;
  id?: string;
}

export function BreakdownSelect({ breakdowns, value, onChange, compact, id = "breakdown" }: Props) {
  if (!supportsAccumulated(breakdowns)) return null;
  if (compact) {
    return (
      <select
        id={id}
        aria-label="Breakdown"
        value={value}
        onChange={(e) => onChange(e.target.value as Breakdown)}
        className="h-8 rounded-lg border border-slate-200 px-2 text-xs max-w-[200px]"
      >
        {BREAKDOWN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  const current = BREAKDOWN_OPTIONS.find((o) => o.value === value);
  return (
    <div>
      <p className="text-xs font-bold text-slate-600 mb-1.5">Breakdown</p>
      <div className="flex gap-2" role="group" aria-label="Report breakdown">
        {BREAKDOWN_OPTIONS.map((o) => (
          <Chip key={o.value} active={value === o.value} onClick={() => onChange(o.value)}>{o.label}</Chip>
        ))}
      </div>
      <p className="text-xs text-slate-500 mt-1.5">{current?.label} - {current?.help}</p>
    </div>
  );
}
