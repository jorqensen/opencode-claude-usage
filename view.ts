// Everything the plugin draws. The same parts are used in every place, and in the preview in Settings.

import ui from "@opencode/ui"
import { duration, label, order, percent, shortLabel, tone } from "./usage"
import type { Reading, Window } from "./usage"

export type Settings = {
  place: "sidebar" | "pill" | "composer" | "titlebar" | "none"
  size: "full" | "compact" | "mini"
  limits: "both" | "highest"
  meters: boolean
  color: "green" | "accent" | "blue" | "purple" | "gray"
}

export const DEFAULTS: Settings = { place: "sidebar", size: "full", limits: "both", meters: true, color: "accent" }

export const OPTIONS = {
  place: [
    { value: "sidebar", label: "Sidebar" },
    { value: "pill", label: "Pill" },
    { value: "composer", label: "Composer" },
    { value: "titlebar", label: "Title bar" },
    { value: "none", label: "Command only" },
  ],
  size: [
    { value: "full", label: "Full" },
    { value: "compact", label: "Compact" },
    { value: "mini", label: "Mini" },
  ],
  limits: [
    { value: "both", label: "Both" },
    { value: "highest", label: "Highest only" },
  ],
  color: [
    { value: "accent", label: "Theme accent" },
    { value: "green", label: "Green" },
    { value: "blue", label: "Blue" },
    { value: "purple", label: "Purple" },
    { value: "gray", label: "Gray" },
  ],
}

const COLORS = { green: "status-success", accent: "accent", blue: "#3b82f6", purple: "#8b5cf6", gray: "icon-base" }

/** What there is to draw. */
export type State = { reading: Reading; now: number; settings: Settings }

/** The picked color, until a limit is close: then yellow or red. */
function meterColor(pct: number, settings: Settings) {
  return tone(pct) === "success" ? COLORS[settings.color] : `status-${tone(pct)}`
}

/** Without a meter beside it, the percentage has to carry the warning itself. */
function percentColor(pct: number, settings: Settings) {
  return settings.meters || tone(pct) === "success" ? "text-strong" : `status-${tone(pct)}`
}

function highest({ reading, now }: State): string | undefined {
  return order(reading).reduce<string | undefined>(
    (best, name) => (best && percent(reading[best], now) >= percent(reading[name], now) ? best : name),
    undefined,
  )
}

/** The limits to show. `all` adds the per-model weekly ones to Both. */
function shown(state: State, all = false): string[] {
  const top = highest(state)
  if (!top) return []
  if (state.settings.limits === "highest") return [top]
  const names = order(state.reading).filter((name) => all || name === "five_hour" || name === "seven_day")
  return names.length > 0 ? names : [top]
}

function resetText(used: Window, now: number) {
  if (used.resetsAt === null) return ""
  return used.resetsAt <= now ? "Has reset" : `Resets in ${duration(used.resetsAt - now)}`
}

/** A tooltip with the full name and reset time of each limit shown. */
export function helpText(state: State): string {
  return shown(state)
    .map((name) => [`${label(name)}: ${percent(state.reading[name], state.now)}%`, resetText(state.reading[name], state.now)])
    .map((parts) => parts.filter(Boolean).join(". "))
    .join("\n")
}

const nothingYet = () => ui.text("No Claude usage yet", { size: 12, color: "text-weak", noWrap: true })

// Not `ui.progressBar`: it has no color of your choice.
function bar(name: string, pct: number, settings: Settings, size: { w?: number | "full"; grow?: number }) {
  return ui.row({ ...size, minW: 0, h: 4, radius: 2, clip: true, fill: "surface-4", role: "img", label: `${label(name)} ${pct}%` }, [
    ui.box({ w: `${Math.min(100, pct)}%`, h: 4, radius: 2, shrink: false, fill: meterColor(pct, settings) }),
  ])
}

function number(pct: number, settings: Settings) {
  return ui.text(`${pct}%`, { size: 12, color: percentColor(pct, settings), tabular: true, noWrap: true })
}

/** The limits side by side: the composer, the title bar, and the sidebar's Mini. */
export function line(state: State, options: { size?: Settings["size"]; bars?: boolean } = {}) {
  const { reading, now, settings } = state
  const size = options.size || settings.size
  const names = shown(state)
  if (names.length === 0) return nothingYet()
  return ui.row(
    { gap: size === "full" ? 12 : 8, align: "center", shrink: false },
    names.map((name) => {
      const pct = percent(reading[name], now)
      const meter = !settings.meters
        ? null
        : options.bars && size === "full"
          ? bar(name, pct, settings, { w: 36 })
          : ui.progressCircle({ size: 14, percentage: Math.min(100, pct), progress: meterColor(pct, settings) })
      const words =
        size === "mini"
          ? null
          : ui.text(size === "full" ? label(name) : shortLabel(name), { size: 12, color: "text-weak", noWrap: true })
      // A bar goes after its name, a ring before it.
      const parts = options.bars && size === "full" ? [words, meter] : [meter, words]
      return ui.row({ key: name, gap: size === "full" ? 6 : 4, align: "center", shrink: false }, [...parts, number(pct, settings)])
    }),
  )
}

/** The limits under each other. Full has reset times, Compact is one line per limit. */
function rows(state: State, size: "full" | "compact", names: string[]) {
  const { reading, now, settings } = state
  if (names.length === 0) return [nothingYet()]
  return names.map((name) => {
    const pct = percent(reading[name], now)
    if (size === "compact") {
      return ui.row({ key: name, w: "full", gap: 8, align: "center" }, [
        ui.text(label(name), { size: 12, color: "text-base", minW: 44, noWrap: true }),
        settings.meters ? bar(name, pct, settings, { grow: 1 }) : ui.spacer(),
        number(pct, settings),
      ])
    }
    const reset = resetText(reading[name], now)
    return ui.col({ key: name, w: "full", gap: 5 }, [
      ui.row({ w: "full", align: "center" }, [
        ui.text(label(name), { size: 12, weight: "medium", color: "text-strong" }),
        ui.spacer(),
        number(pct, settings),
      ]),
      settings.meters ? bar(name, pct, settings, { w: "full" }) : null,
      reset ? ui.text(reset, { size: 11, color: "text-weak" }) : null,
    ])
  })
}

/** What the sidebar section and the menus can do. The preview has none of it. */
export type Controls = {
  status: string
  error: string
  loading: boolean
  refresh: () => void
  folded?: boolean
  fold?: () => void
  close?: () => void
}

/** A heading with its buttons, then the limits. */
function section(state: State, size: Settings["size"], names: string[], controls?: Controls, heading = "Claude Usage") {
  const mini = size === "mini" || !!(controls && controls.folded)
  const buttons = controls
    ? [
        ui.iconButton({
          key: "claude-usage-refresh",
          icon: "refresh",
          variant: "ghost-muted",
          size: "small",
          label: "Refresh Claude usage",
          help: controls.status,
          helpSide: "top",
          disabled: controls.loading,
          onPress: controls.refresh,
        }),
        // Mini is already as small as folded.
        controls.fold && size !== "mini"
          ? ui.iconButton({
              key: "claude-usage-fold",
              icon: controls.folded ? "chevron-right" : "chevron-down",
              variant: "ghost-muted",
              size: "small",
              label: controls.folded ? "Unfold Claude usage" : "Fold Claude usage",
              onPress: controls.fold,
            })
          : null,
        controls.close
          ? ui.iconButton({
              key: "claude-usage-close",
              icon: "close",
              variant: "ghost-muted",
              size: "small",
              label: "Close Claude usage",
              onPress: controls.close,
            })
          : null,
      ]
    : []
  return ui.col({ role: "region", label: "Claude Usage", w: "full", px: 12, py: 8, gap: size === "full" ? 10 : 6 }, [
    ui.row({ w: "full", minH: 24, align: "center" }, [
      mini
        ? ui.row({ help: helpText(state), helpSide: "top" }, [line(state, { size: "mini" })])
        : ui.text(heading, { size: 12, color: "text-weak" }),
      ui.spacer(),
      ...buttons,
    ]),
    ...(mini ? [] : rows(state, size as "full" | "compact", names)),
    controls && controls.error ? ui.text(controls.error, { size: 11, color: "status-danger", wrap: true }) : null,
  ])
}

export function sidebar(state: State, controls?: Controls) {
  return section(state, state.settings.size, shown(state, state.settings.size === "full"), controls)
}

/** Every limit in full, whatever the settings: what the pill, the composer button and the command open. */
export function details(state: State, controls?: Controls, heading?: string) {
  return section(state, "full", order(state.reading), controls, heading)
}

/** The pill is OpenCode's own, so it is only words, and an icon in one of a few colors. */
export function pill(state: State) {
  const { reading, now, settings } = state
  const names = shown(state)
  if (names.length === 0) return { label: "Claude Usage", title: "Claude Usage" }
  const worst = tone(Math.max(...names.map((name) => percent(reading[name], now))))
  const words = { full: label, compact: shortLabel, mini: () => "" }[settings.size]
  return {
    label: names.map((name) => `${words(name)} ${percent(reading[name], now)}%`.trim()).join(" · "),
    // Its words can't change color, so the dot comes back as a warning even with meters off.
    icon: settings.meters || worst !== "success" ? "dot" : undefined,
    tone: worst === "success" && settings.color !== "green" ? "accent" : worst,
    title: "Claude Usage",
  }
}

/** How the picked settings look, for the settings page. */
export function preview(state: State) {
  if (state.settings.place === "sidebar") return ui.col({ w: 240, radius: 8, fill: "bg-weak" }, [sidebar(state)])
  if (state.settings.place === "none") return ui.col({ w: 320, radius: 10, fill: "surface-2" }, [details(state)])
  if (state.settings.place === "titlebar") return line(state, { bars: true })
  if (state.settings.place === "composer") return line(state)
  const look = pill(state)
  const ink = look.tone === "accent" ? "accent" : `status-${look.tone}`
  return ui.row({ h: 28, px: 10, gap: 6, radius: 8, align: "center", fill: "surface-2" }, [
    look.icon ? ui.icon(look.icon, { size: 16, color: ink }) : null,
    ui.text(look.label, { size: 13, color: "text-strong", noWrap: true }),
  ])
}
