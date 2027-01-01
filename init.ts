// Claude Usage: your Claude plan's usage limits, in the place picked in Settings.
//
// Numbers come from two places:
//   1. Every reply from OpenCode's Claude Agent provider already carries them. Reading those is free.
//   2. Refresh asks your installed Claude Code directly. It sends no prompt and uses no tokens.

import plugin from "@opencode/plugin"
import ui from "@opencode/ui"
import { duration, fromStep, fromUsage } from "./usage"
import type { Reading } from "./usage"
import { DEFAULTS, OPTIONS, details, helpText, line, pill, preview, sidebar } from "./view"
import type { Controls, Settings, State } from "./view"

const PROVIDER = "claude-agent"
const MINUTE = 60 * 1000

/** Ask Claude Code by itself only when the numbers are older than this. Anthropic limits how often you can ask. */
const STALE = 30 * MINUTE

const REQUEST =
  JSON.stringify({
    type: "control_request",
    request_id: "claude-usage",
    request: { subtype: "get_usage", skip_behaviors: true },
  }) + "\n"

// Skips your MCP servers, settings and hooks, and leaves no session behind.
const ARGS = [
  "-p",
  "--input-format",
  "stream-json",
  "--output-format",
  "stream-json",
  "--verbose",
  "--no-session-persistence",
  "--strict-mcp-config",
  "--setting-sources=",
]

export default plugin.defineWindow((ctx) => {
  const App = ctx.GetService("App")
  const Composer = ctx.GetService("Composer")
  const Layout = ctx.GetService("Layout")
  const Popover = ctx.GetService("Popover")
  const Process = ctx.GetService("Process")
  const Server = ctx.GetService("Server")
  const Servers = ctx.GetService("Servers")
  const Sessions = ctx.GetService("Sessions")
  const Store = ctx.GetService("Store")
  const System = ctx.GetService("System")

  // One reading per OpenCode server, because a remote server can use another Claude account.
  const readings = Store.Value<Record<string, Reading>>("readings", {})
  const lastAsk = Store.Value<number>("last-ask", 0)
  const saved = Store.Value<Partial<Settings>>("settings", {})
  const folded = Store.Value<boolean>("folded", false)
  const changed = ctx.CreateSignal()
  let loading = false
  let error = ""
  /** Whether the card the command opens is showing. */
  let card = false

  const settings = (): Settings => ({ ...DEFAULTS, ...saved.Get() })
  const change = (part: Partial<Settings>) => saved.Set({ ...settings(), ...part })

  const serverKey = () => Servers.Current() || "local"
  const current = (): Reading => readings.Get()[serverKey()] || {}

  function save(server: string, reading: Reading) {
    if (Object.keys(reading).length === 0) return
    const all = readings.Get()
    // Merge: a report can leave a window out, and its last known number is still useful.
    readings.Set({ ...all, [server]: { ...all[server], ...reading } })
    changed.Fire()
  }

  // 1. Free: the numbers on each finished Claude reply.
  Server.OnEvent("session.step.ended", { allServers: true }).Connect((event) => {
    const rateLimit = event.data && event.data.native && event.data.native.rateLimit
    if (rateLimit) save(event.serverId, fromStep(rateLimit, System.Now()))
  })

  // 2. On request: ask Claude Code.
  async function runClaude() {
    const run = (program: string, args: string[]) => Process.RunAsync({ program, args, stdin: REQUEST, timeout: 45 })
    const custom = ctx.options.claudePath
    if (typeof custom === "string" && custom) return run(custom, ARGS)

    const direct = await run("claude", ARGS)
    if (!direct.error) return direct
    // Apps started from the Dock or Start menu often don't have your terminal's PATH.
    if (App.Platform === "windows") return run("cmd", ["/d", "/c", "claude", ...ARGS])
    const path = 'PATH="$HOME/.local/bin:$HOME/.claude/local:/opt/homebrew/bin:/usr/local/bin:$PATH"'
    return run("/bin/sh", ["-c", `${path} exec claude "$@"`, "sh", ...ARGS])
  }

  async function refresh() {
    if (loading) return
    if (!Server.IsLocal()) {
      error = "This server is on another machine, so its numbers update after each Claude reply."
      changed.Fire()
      return
    }
    const server = serverKey()
    loading = true
    error = ""
    lastAsk.Set(System.Now())
    changed.Fire()
    try {
      const output = await runClaude()
      const answer = fromUsage(output.stdout || "", System.Now())
      if ("reading" in answer) save(server, answer.reading)
      else if (output.error) error = `Couldn't start Claude Code: ${output.error}`
      else if (output.timedOut) error = "Claude Code took too long to answer."
      else error = answer.error
    } catch (cause) {
      error = `Couldn't ask Claude Code: ${cause}`
    }
    loading = false
    changed.Fire()
  }

  function refreshIfStale() {
    // With nothing on screen, the command asks when it's used.
    if (settings().place === "none") return
    const session = Sessions.Routed()
    if (!session || session.providerId !== PROVIDER || !Server.IsLocal()) return
    const now = System.Now()
    if (now - lastAsk.Get() < STALE) return
    const reading = current()
    const fresh = (name: string) => reading[name] !== undefined && now - reading[name].seenAt < STALE
    if (!fresh("five_hour") || !fresh("seven_day")) task.spawn(refresh)
  }

  Sessions.RoutedChanged.Connect(refreshIfStale)
  task.spawn(refreshIfStale)
  // Keeps the countdowns moving.
  setInterval(() => changed.Fire(), MINUTE)

  ctx.AddCommand({
    id: "refresh",
    title: "Claude Usage: Show",
    description: "Show your current Claude plan usage",
    keywords: "claude usage limit weekly quota",
    slash: { name: "claude-usage" },
    run: () => {
      showCard(!card)
      if (card) task.spawn(refresh)
    },
  })

  function showCard(open: boolean) {
    card = open
    changed.Fire()
  }

  function state(): State {
    changed.Version()
    return { reading: current(), now: System.Now(), settings: settings() }
  }

  /** Whether to draw in this place now. */
  function shows(place: Settings["place"]) {
    if (settings().place !== place) return false
    const model = Composer.Model()
    return !!model && model.providerId === PROVIDER
  }

  function controls({ reading, now }: State): Controls {
    const newest = Math.max(0, ...Object.values(reading).map((used) => used.seenAt))
    const status = loading
      ? "Checking…"
      : newest === 0
        ? "No numbers yet"
        : now - newest < MINUTE
          ? "Updated just now"
          : `Updated ${duration(now - newest)} ago`
    return { status, error, loading, refresh: () => void task.spawn(refresh) }
  }

  function menu() {
    const now = state()
    return details(now, controls(now))
  }

  // What the command opens, whatever "Show in" says.
  ctx.AddSlot({
    id: "card",
    at: "composer.before",
    render: () => {
      const now = state()
      if (!card) return null
      const actions = controls(now)
      return ui.col({ w: "full", pb: 8 }, [
        ui.col({ w: "full", radius: 10, fill: "surface-1" }, [
          details(now, { ...actions, close: () => showCard(false) }, `Claude Usage · ${actions.status}`),
        ]),
      ])
    },
  })

  ctx.AddSlot({
    id: "sidebar",
    at: "sidebar.footer",
    render: () => {
      if (!shows("sidebar")) return null
      const now = state()
      return sidebar(now, { ...controls(now), folded: folded.Get(), fold: () => folded.Set(!folded.Get()) })
    },
  })

  ctx.AddComposerPill({
    id: "pill",
    show: () => (shows("pill") ? pill(state()) : null),
    renderMenu: menu,
  })

  ctx.AddSlot({
    id: "composer",
    at: "composer.toolbar",
    render: () => {
      if (!shows("composer")) return null
      const now = state()
      // The outer row matters: OpenCode replaces the key of the outermost element, and the popover opens beside a key.
      return ui.row({ shrink: false }, [
        ui.row(
          {
            key: "claude-usage-composer",
            role: "button",
            label: "Claude Usage",
            help: helpText(now),
            helpSide: "top",
            h: 28,
            px: 6,
            radius: 6,
            align: "center",
            shrink: false,
            hover: "surface-hover",
            press: "surface-press",
            onPress: () => {
              Popover.Toggle({ id: "usage", anchorKey: "claude-usage-composer", side: "top", align: "start", gap: 6 })
            },
          },
          [line(now)],
        ),
      ])
    },
  })

  ctx.AddPopover({
    id: "usage",
    render: () => ui.col({ w: 280, pad: 4, radius: 10, fill: "surface-1", shadow: "floating" }, [menu()]),
  })

  ctx.AddSlot({
    id: "titlebar",
    at: "titlebar.end",
    render: () => {
      if (!shows("titlebar")) return null
      const now = state()
      return ui.row({ role: "group", label: "Claude Usage", help: helpText(now), px: 8, align: "center", shrink: false }, [
        line(now, { bars: true }),
      ])
    },
  })

  // The same five settings for every place, in the same order.
  const ROWS = [
    { id: "place", title: "Show in", description: "Where your usage appears while a Claude model is selected. /claude-usage always works" },
    { id: "size", title: "Size", description: "How much detail to show" },
    { id: "limits", title: "Limits", description: "Show both limits, or only the one you are closest to" },
    { id: "meters", title: "Meters", description: "Show a bar, ring or dot beside the numbers" },
    { id: "color", title: "Color", description: "Always turns yellow from 70% and red from 90%" },
  ]

  function control(id: string, title: string) {
    const key = `claude-usage-${id}`
    if (id === "meters") {
      return ui.switch({
        key,
        label: title,
        checked: settings().meters,
        onChange: (event) => change({ meters: event.checked === true }),
      })
    }
    return ui.select({
      key,
      label: title,
      value: settings()[id],
      options: OPTIONS[id],
      onChange: (event) => change({ [id]: event.value }),
    })
  }

  // The plugin's own row on the Plugins page, where people look first.
  ctx.AddSetting({
    id: "claude-usage-open",
    title: "Claude Usage settings",
    description: "Place, size, limits, meters and color are on their own page",
    render: () =>
      ui.row({}, [
        ui.button({ key: "claude-usage-open", text: "Open", size: "small", onPress: () => Layout.OpenSettings("usage") }),
      ]),
  })
  ctx.AddSettingsPage({
    id: "usage",
    title: "Claude Usage",
    description: "How your Claude plan's limits are shown",
    icon: "status",
    entries: ROWS.map(({ id, title, description }) => ({
      id: `claude-usage-${id}`,
      title,
      description,
      keywords: "claude quota usage limit",
    })),
    render: () => {
      const now = state()
      const example = Object.keys(now.reading).length === 0
      if (example) {
        now.reading = {
          five_hour: { pct: 41, resetsAt: now.now + 171 * MINUTE, seenAt: now.now },
          seven_day: { pct: 63, resetsAt: now.now + 5000 * MINUTE, seenAt: now.now },
        }
      }
      const { place, color } = now.settings
      const limited = place === "pill" && color !== "green" && color !== "accent"
      return ui.col({ w: "full", gap: 24 }, [
        ui.col({ key: "claude-usage-preview", w: "full", gap: 8 }, [
          ui.text(example ? "Preview with example numbers" : "Preview", { size: 12, color: "text-weak" }),
          ui.row({ w: "full", minH: 150, pad: 16, radius: 8, align: "center", justify: "center", fill: "surface-1" }, [preview(now)]),
        ]),
        ui.settingsList(
          { key: "claude-usage-settings" },
          // The command's card always has every limit in full, so these two would do nothing.
          ROWS.filter(({ id }) => place !== "none" || (id !== "size" && id !== "limits")).map(({ id, title, description }) =>
            ui.settingsRow(
              {
                id: `claude-usage-${id}`,
                title,
                description:
                  id === "color" && limited ? `${description}. A pill can't be this color, so it uses the theme accent` : description,
              },
              control(id, title),
            ),
          ),
        ),
      ])
    },
  })
})
