# Claude Usage for OpenCode Desktop

Shows your Claude plan's usage limits while a Claude Agent model is selected in the composer.

## Settings

**Settings > Claude Usage** has a live preview and five settings. They work the same in every place.
The plugin's row under **Settings > Extensions > Plugins** has a button that opens it.

| Setting | Choices |
|---|---|
| **Show in** | Sidebar (default), Pill, Composer, Title bar, Command only |
| **Size** | Full (default), Compact, Mini |
| **Limits** | Both (default), Highest only |
| **Meters** | On (default) or off: the bar, ring or dot beside the numbers |
| **Color** | Theme accent (default), Green, Blue, Purple, Gray |

- Every color turns yellow from 70% and red from 90%.
- With meters off, the numbers turn yellow or red instead. The pill's words can't, so its dot comes back.
- A pill can't be blue, purple or gray, so it uses the theme accent.
- In the sidebar, the arrow folds the section to one line. Full with Both also lists per-model weekly limits.
- Click the pill or the composer's meters for every limit in full. Hover the title bar's for reset times.
- Hover the refresh button to see how old the numbers are.
- Type `/claude-usage` to show your usage in a card above the composer and refresh it. Type it again or press the cross to close it. It sends nothing to Claude.
- **Command only** shows nothing until you use `/claude-usage`. Size and Limits are hidden then, because the card always shows every limit in full.

## Install

Needs OpenCode Desktop 2.6.4 or later, and Claude Code installed and signed in with your Claude plan.

Pick one of these. The first two go in `~/.config/opencode/opencode.json` (or `opencode.jsonc`; on Windows, the folder is `%USERPROFILE%\.config\opencode`).

**npm.** Updates itself.

```json
{ "plugins": ["@jorqensen/opencode-claude-usage@latest"] }
```

**GitHub.** Updates itself when a new version is tagged. Needs Git.

```json
{ "plugins": ["github:jorqensen/opencode-claude-usage#semver:^0.1.0"] }
```

**Manual.** Doesn't update itself. Download the ZIP from GitHub (**Code > Download ZIP**) and extract it, or clone the repository, so that `plugin.toml` is at `~/.config/opencode/plugins/claude-usage/plugin.toml`.

Then approve **Claude Usage** if OpenCode Desktop asks, and open a session that uses a Claude Agent model. If it doesn't show up, restart OpenCode Desktop. It is listed under **Settings > Extensions > Plugins**.

## Where the numbers come from

- **Claude's replies.** OpenCode attaches Claude Code's limit report to each finished step. Reading it costs nothing.
- **Claude Code itself.** Refresh runs your installed `claude` with a `get_usage` request. It sends no prompt and uses no tokens.
  It also runs by itself when a number is over 30 minutes old, at most once every 30 minutes, except with **Command only**.

The plugin never reads your Claude login. Its only special permission is `process`, which it uses to run `claude`.

## If it can't find Claude Code

Give its path in `~/.config/opencode/opencode.json`:

```json
{
  "plugins": [
    { "package": "@jorqensen/opencode-claude-usage@latest", "options": { "claudePath": "/full/path/to/claude" } }
  ]
}
```

`package` is whatever you installed from. For a manual install, move the folder somewhere outside `plugins` and use its path.

## Known limits

- Both sources are undocumented or marked experimental by Anthropic, so a Claude Code update can break them.
- If you use several Claude accounts on one OpenCode server, the plugin shows whichever reported last.
- On a remote OpenCode server, numbers update only after a Claude reply.

## Development

Clone the repository anywhere outside `plugins` and put its path in `plugins` in `opencode.json`.
There is nothing to build. After editing a file, press **Reload** in the plugin's row in Settings.

To try it once without installing: `opencode-desktop --plugin-dir /path/to/opencode-claude-usage`

To release a version:

1. Set the new version in both `package.json` and `plugin.toml`, and commit.
2. `git tag v0.1.1`, then `git push origin main v0.1.1`. This updates GitHub installs.
3. `npm publish`. This updates npm installs.

`^0.1.0` only follows 0.1.x, so change it in the install steps when releasing 0.2.0.

## Files

- `package.json`: what npm and GitHub installs need
- `plugin.toml`: name, version and permissions
- `init.ts`: the settings page, the places it shows in and the refresh logic
- `view.ts`: everything it draws, and the colors to pick from
- `icons/dot.svg`: the pill's status dot
- `usage.ts`: parsing and formatting, and the easiest place to change labels or the yellow and red levels
