/**
 * Connectivity states: one calm, shared vocabulary for "is this tracker reporting?".
 *
 * The backend resolves the state per tracker (`connectivity` block on vehicles and
 * devices). The realtime socket only carries is_online + a timestamp, so
 * resolveConnectivity() mirrors the backend rule to keep live views current between
 * refreshes. Everything here is null-safe: older responses without `connectivity`
 * fall back to is_online.
 */

export type ConnectivityState =
  | "online"
  | "delayed"
  | "signal_lost"
  | "offline"
  | "dormant"
  | "not_connected";

export const CONNECTIVITY_STATES: ConnectivityState[] = [
  "online",
  "delayed",
  "signal_lost",
  "offline",
  "dormant",
  "not_connected",
];

export interface Connectivity {
  state: ConnectivityState;
  label: string;
  is_online: boolean;
  last_seen_at: string | null;
  silent_minutes: number | null;
  silent_for: string | null;
}

export interface ConnectivityWindows {
  delayed_after_minutes: number;
  signal_lost_after_minutes: number;
  offline_after_minutes: number;
  dormant_after_days: number;
}

export interface ConnectivityCounts {
  online: number;
  delayed: number;
  signal_lost: number;
  offline: number;
  dormant: number;
  not_connected: number;
}

/** Same defaults the platform ships with; only used until the real windows load. */
export const DEFAULT_CONNECTIVITY_WINDOWS: ConnectivityWindows = {
  delayed_after_minutes: 2,
  signal_lost_after_minutes: 10,
  offline_after_minutes: 120,
  dormant_after_days: 14,
};

export interface ConnectivityStyle {
  label: string;
  /** Pill classes (bg + text + border) */
  badge: string;
  /** Small dot */
  dot: string;
  text: string;
  /** Plain-language hint, safe to show in tooltips */
  hint: string;
}

export const CONNECTIVITY_STYLE: Record<ConnectivityState, ConnectivityStyle> = {
  online: {
    label: "Online",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    text: "text-emerald-600",
    hint: "Reporting normally.",
  },
  delayed: {
    label: "Online",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    text: "text-emerald-600",
    hint: "Reporting a little less often than usual. Still treated as online.",
  },
  signal_lost: {
    label: "Signal lost",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
    text: "text-amber-600",
    hint: "Common causes: no network coverage, low SIM data or power. Still counted as online.",
  },
  offline: {
    label: "Offline",
    badge: "bg-red-50 text-red-700 border-red-100",
    dot: "bg-red-500",
    text: "text-red-600",
    hint: "No data for a while. Worth a follow-up.",
  },
  dormant: {
    label: "Dormant",
    badge: "bg-slate-100 text-slate-500 border-slate-200",
    dot: "bg-slate-300",
    text: "text-slate-400",
    hint: "No data for weeks. Not counted in uptime.",
  },
  not_connected: {
    label: "Not yet connected",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-400",
    text: "text-sky-600",
    hint: "Waiting for the tracker's first connection.",
  },
};

export function isConnectivityState(v: unknown): v is ConnectivityState {
  return typeof v === "string" && (CONNECTIVITY_STATES as string[]).includes(v);
}

/** True when the tracker is reporting right now (online + delayed). */
export function isReporting(state: ConnectivityState | null | undefined): boolean {
  return state === "online" || state === "delayed";
}

/**
 * True when the tracker counts as online: reporting, or signal lost. A tracker only
 * goes offline once its silence passes the offline window. Signal lost stays visible
 * as a marker (amber ring, its own filter) but is not counted against the fleet.
 */
export function countsAsOnline(state: ConnectivityState | null | undefined): boolean {
  return isReporting(state) || state === "signal_lost";
}

/** Parses API timestamps, which may arrive without a zone suffix (UTC). */
export function parseTimestampMs(ts: string | number | null | undefined): number | null {
  if (ts == null || ts === "") return null;
  if (typeof ts === "number") return Number.isFinite(ts) ? ts : null;
  const s = ts.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(ts) ? ts : ts.replace(" ", "T") + "Z";
  const ms = new Date(s).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** "4 min", "5 h", "3 days" - same shape the backend sends as silent_for. */
export function formatSilentFor(minutes: number | null | undefined): string | null {
  if (minutes == null || !Number.isFinite(minutes) || minutes < 0) return null;
  const m = Math.floor(minutes);
  if (m < 1) return "under 1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "day" : "days"}`;
}

/**
 * Mirrors the backend rule for live updates. silent <= delayed -> online;
 * <= signal_lost -> delayed; <= offline -> signal_lost; <= dormant days -> offline;
 * otherwise dormant. No last packet -> not_connected.
 */
export function resolveConnectivity(params: {
  lastPacketAt: string | number | null | undefined;
  windows?: ConnectivityWindows | null;
  now?: number;
}): Connectivity {
  const w = params.windows ?? DEFAULT_CONNECTIVITY_WINDOWS;
  const now = params.now ?? Date.now();
  const lastMs = parseTimestampMs(params.lastPacketAt);

  if (lastMs == null) {
    return {
      state: "not_connected",
      label: CONNECTIVITY_STYLE.not_connected.label,
      is_online: false,
      last_seen_at: null,
      silent_minutes: null,
      silent_for: null,
    };
  }

  const silentMinutes = Math.max(0, (now - lastMs) / 60_000);
  let state: ConnectivityState;
  if (silentMinutes <= w.delayed_after_minutes) state = "online";
  else if (silentMinutes <= w.signal_lost_after_minutes) state = "delayed";
  else if (silentMinutes <= w.offline_after_minutes) state = "signal_lost";
  else if (silentMinutes <= w.dormant_after_days * 1440) state = "offline";
  else state = "dormant";

  return {
    state,
    label: CONNECTIVITY_STYLE[state].label,
    is_online: countsAsOnline(state),
    last_seen_at: new Date(lastMs).toISOString(),
    silent_minutes: Math.floor(silentMinutes),
    silent_for: formatSilentFor(silentMinutes),
  };
}

/** Reads and validates a server `connectivity` block; null when absent or malformed. */
export function readConnectivity(raw: unknown): Connectivity | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Partial<Connectivity>;
  if (!isConnectivityState(c.state)) return null;
  return {
    state: c.state,
    label: c.label || CONNECTIVITY_STYLE[c.state].label,
    is_online: typeof c.is_online === "boolean" ? c.is_online : countsAsOnline(c.state),
    last_seen_at: c.last_seen_at ?? null,
    silent_minutes: typeof c.silent_minutes === "number" ? c.silent_minutes : null,
    silent_for: c.silent_for ?? null,
  };
}

/**
 * Best available connectivity for a tracker:
 *  - a live last packet (newer than the server block) is resolved locally with the org windows;
 *  - otherwise the server block;
 *  - otherwise a local resolve from the last packet time, or is_online alone.
 */
export function pickConnectivity(params: {
  server?: unknown;
  lastPacketAt?: string | number | null;
  isOnline?: boolean | null;
  windows?: ConnectivityWindows | null;
  now?: number;
}): Connectivity | null {
  const server = readConnectivity(params.server);
  const liveMs = parseTimestampMs(params.lastPacketAt);
  const serverMs = parseTimestampMs(server?.last_seen_at);

  if (server && (liveMs == null || (serverMs != null && serverMs >= liveMs))) {
    // Keep the server's block, but re-age it locally so it doesn't go stale on screen.
    if (serverMs != null && params.windows) {
      return resolveConnectivity({ lastPacketAt: serverMs, windows: params.windows, now: params.now });
    }
    return server;
  }
  if (liveMs != null) {
    return resolveConnectivity({ lastPacketAt: liveMs, windows: params.windows, now: params.now });
  }
  if (params.isOnline == null) return null;
  const state: ConnectivityState = params.isOnline ? "online" : "offline";
  return {
    state,
    label: CONNECTIVITY_STYLE[state].label,
    is_online: params.isOnline,
    last_seen_at: null,
    silent_minutes: null,
    silent_for: null,
  };
}

/** "14 Nov, 09:32" in the viewer's locale; falls back to "unknown". */
export function formatLastSeen(ts: string | null | undefined): string {
  const ms = parseTimestampMs(ts);
  if (ms == null) return "unknown";
  const d = new Date(ms);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return sameDay ? `today ${time}` : `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

/** Plain, calm one-line explanation for a connectivity block. */
export function describeConnectivity(c: Connectivity | null | undefined): string {
  if (!c) return "";
  const seen = formatLastSeen(c.last_seen_at);
  const ago = c.silent_for ?? "a while";
  switch (c.state) {
    case "online":
      return c.last_seen_at ? `Last seen ${seen}` : "Reporting normally";
    case "delayed":
      return `Last update ${ago} ago`;
    case "signal_lost":
      return `Signal lost - last seen ${seen} (${ago} ago). Common causes: no network coverage, low SIM data or power.`;
    case "offline":
      return `Offline for ${ago}, last seen ${seen}`;
    case "dormant":
      return `No data for ${ago}`;
    case "not_connected":
      return "Waiting for first connection";
  }
}

/** Shorter variant for dense cells and map popups (no cause list). */
export function describeConnectivityShort(c: Connectivity | null | undefined): string {
  if (!c) return "";
  const seen = formatLastSeen(c.last_seen_at);
  const ago = c.silent_for ?? "a while";
  switch (c.state) {
    case "online":
      return c.last_seen_at ? `Last seen ${seen}` : "";
    case "delayed":
      return `Last update ${ago} ago`;
    case "signal_lost":
      return `Signal lost - last seen ${seen} (${ago} ago)`;
    case "offline":
      return `Offline for ${ago}, last seen ${seen}`;
    case "dormant":
      return `No data for ${ago}`;
    case "not_connected":
      return "Waiting for first connection";
  }
}

/** Sum of the counts that mean "online": online, delayed and signal lost. */
export function reportingCount(counts: Partial<ConnectivityCounts> | null | undefined): number {
  return (counts?.online ?? 0) + (counts?.delayed ?? 0) + (counts?.signal_lost ?? 0);
}

/** Words for the settings preview, e.g. "2 min", "2 h". */
export function formatWindow(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 min";
  if (minutes < 60) return `${minutes} min`;
  if (minutes % 60 === 0) return `${minutes / 60} h`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const CONNECTIVITY_CHART_COLOR: Record<string, string> = {
  online: "#10b981",
  signal_lost: "#f59e0b",
  offline: "#ef4444",
  dormant: "#94a3b8",
  not_connected: "#7dd3fc",
};

/**
 * Summary rows for a device-status response. "Online" is online + delayed + signal lost. Without the
 * `connectivity` block (older backend) it falls back to the plain online/offline numbers.
 * Zero-count extra states are left out so the chart stays calm.
 */
export function deviceStatusBreakdown(
  summary: { online?: number; offline?: number; connectivity?: Partial<ConnectivityCounts> | null } | null | undefined,
): { key: string; name: string; value: number; color: string }[] {
  const c = summary?.connectivity;
  if (!c) {
    return [
      { key: "online", name: "Online", value: summary?.online ?? 0, color: CONNECTIVITY_CHART_COLOR.online },
      { key: "offline", name: "Offline", value: summary?.offline ?? 0, color: CONNECTIVITY_CHART_COLOR.offline },
    ];
  }
  const rows = [
    { key: "online", name: "Online", value: reportingCount(c), color: CONNECTIVITY_CHART_COLOR.online },
    { key: "offline", name: "Offline", value: c.offline ?? 0, color: CONNECTIVITY_CHART_COLOR.offline },
    { key: "dormant", name: "Dormant", value: c.dormant ?? 0, color: CONNECTIVITY_CHART_COLOR.dormant },
    { key: "not_connected", name: "Not yet connected", value: c.not_connected ?? 0, color: CONNECTIVITY_CHART_COLOR.not_connected },
  ];
  return rows.filter((r) => r.key === "online" || r.key === "offline" || r.value > 0);
}

export type WindowField = "delayed_after_minutes" | "signal_lost_after_minutes" | "offline_after_minutes";
export const WINDOW_FIELDS: WindowField[] = ["delayed_after_minutes", "signal_lost_after_minutes", "offline_after_minutes"];

/**
 * Validates the settings draft (blank = use the platform value). Returns per-field errors
 * and, when valid, the PUT body (null for blanks). The server stays the authority.
 */
export function validateWindowDraft(
  draft: Record<WindowField, string>,
  platform: Pick<ConnectivityWindows, WindowField>,
  bounds: Record<WindowField, { min: number; max: number }>,
): { errors: Partial<Record<WindowField, string>>; payload?: Record<WindowField, number | null>; effective: Record<WindowField, number> } {
  const errors: Partial<Record<WindowField, string>> = {};
  const payload = {} as Record<WindowField, number | null>;
  const effective = {} as Record<WindowField, number>;
  for (const f of WINDOW_FIELDS) {
    const raw = draft[f].trim();
    if (raw === "") {
      payload[f] = null;
      effective[f] = platform[f];
      continue;
    }
    const n = Number(raw);
    const b = bounds[f];
    if (!Number.isInteger(n)) errors[f] = "Enter a whole number of minutes.";
    else if (n < b.min || n > b.max) errors[f] = `Use a value between ${b.min} and ${b.max} minutes.`;
    else {
      payload[f] = n;
      effective[f] = n;
      continue;
    }
    effective[f] = platform[f];
  }
  if (!Object.keys(errors).length) {
    if (effective.delayed_after_minutes >= effective.signal_lost_after_minutes)
      errors.signal_lost_after_minutes = "Signal lost must come after Delayed.";
    if (effective.signal_lost_after_minutes >= effective.offline_after_minutes)
      errors.offline_after_minutes = "Offline must come after Signal lost.";
  }
  return Object.keys(errors).length ? { errors, effective } : { errors, payload, effective };
}

/** "Online up to 2 min, Delayed to 10 min, Signal lost to 2 h, then Offline". */
export function describeTimeline(w: Pick<ConnectivityWindows, WindowField>): string {
  return `Online up to ${formatWindow(w.delayed_after_minutes)}, Delayed to ${formatWindow(w.signal_lost_after_minutes)}, Signal lost to ${formatWindow(w.offline_after_minutes)} (still online), then Offline.`;
}
