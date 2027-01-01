// Pure logic: turning what Claude Code reports into one reading. No host APIs in here.

export type Window = {
  /** Percent used. Can pass 100. */
  pct: number
  /** When the window resets, in ms since the epoch. */
  resetsAt: number | null
  /** When this number was reported, in ms since the epoch. */
  seenAt: number
}

/** Windows by name: `five_hour`, `seven_day`, and any per-model weekly ones. */
export type Reading = Record<string, Window>

const isNumber = (value: unknown): value is number => typeof value === "number" && isFinite(value)

/**
 * Reads the `rateLimit` that OpenCode's Claude Agent provider attaches to a finished step.
 * There, utilization is a 0-1 fraction and resetsAt is in seconds.
 */
export function fromStep(rateLimit: any, seenAt: number): Reading {
  const reading: Reading = {}
  if (!rateLimit) return reading
  const add = (name: string, window: any) => {
    if (!window || !isNumber(window.utilization)) return
    reading[name] = {
      pct: window.utilization * 100,
      resetsAt: isNumber(window.resetsAt) ? window.resetsAt * 1000 : null,
      seenAt,
    }
  }
  // Older form: one window at the top level. The full list below wins when both are there.
  if (rateLimit.rateLimitType && rateLimit.rateLimitType !== "overage") add(rateLimit.rateLimitType, rateLimit)
  const windows = rateLimit.unifiedWindows || {}
  for (const name of Object.keys(windows)) add(name, windows[name])
  return reading
}

export type Answer = { reading: Reading } | { error: string }

/**
 * Reads the output of Claude Code's `get_usage` request.
 * There, utilization is already 0-100 and resets_at is an ISO date.
 */
export function fromUsage(stdout: string, seenAt: number): Answer {
  for (const line of stdout.split("\n")) {
    let message: any
    try {
      message = JSON.parse(line)
    } catch (_) {
      continue
    }
    if (!message || message.type !== "control_response") continue
    const response = message.response || {}
    if (response.subtype !== "success") return { error: String(response.error || "Claude Code refused the request.") }
    const usage = response.response || {}
    if (!usage.rate_limits_available) {
      return { error: "No plan limits. Claude Code isn't signed in with a Claude subscription." }
    }
    const limits = usage.rate_limits
    if (!limits) return { error: "Claude didn't return any limits. Try again in a few minutes." }

    const reading: Reading = {}
    const add = (name: string, window: any) => {
      if (!window || !isNumber(window.utilization)) return
      const resetsAt = window.resets_at ? Date.parse(window.resets_at) : NaN
      reading[name] = { pct: window.utilization, resetsAt: isNumber(resetsAt) ? resetsAt : null, seenAt }
    }
    for (const name of ["five_hour", "seven_day", "seven_day_opus", "seven_day_sonnet"]) add(name, limits[name])
    for (const model of limits.model_scoped || []) add(`Weekly, ${model.display_name}`, model)
    if (Object.keys(reading).length === 0) return { error: "Claude returned no usage windows for this plan." }
    return { reading }
  }
  return { error: "Claude Code gave no usage answer. It may need an update." }
}

/** A window whose reset has passed is empty again, whatever the last report said. */
export function percent(window: Window, now: number): number {
  return window.resetsAt !== null && window.resetsAt <= now ? 0 : Math.round(window.pct)
}

export function tone(pct: number): "success" | "warning" | "danger" {
  return pct >= 90 ? "danger" : pct >= 70 ? "warning" : "success"
}

export function duration(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes % 60}m`
  return `${minutes}m`
}

const LABELS: Record<string, string> = {
  five_hour: "5-hour",
  seven_day: "Weekly",
  seven_day_opus: "Weekly, Opus",
  seven_day_sonnet: "Weekly, Sonnet",
  seven_day_overage_included: "Weekly, incl. extra usage",
}

export function label(name: string): string {
  return LABELS[name] || name
}

export function shortLabel(name: string): string {
  return name === "five_hour" ? "5h" : name === "seven_day" ? "7d" : label(name)
}

/** 5-hour first, then weekly, then the rest by name. */
export function order(reading: Reading): string[] {
  const rank = (name: string) => (name === "five_hour" ? 0 : name === "seven_day" ? 1 : 2)
  return Object.keys(reading).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1))
}
