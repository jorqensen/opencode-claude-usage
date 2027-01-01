# Claude Usage for OpenCode Desktop

See how much of your Claude plan you've used, and when it resets, without leaving OpenCode.

![OpenCode Desktop with Claude usage at the bottom of the sidebar](screenshots/sidebar.png)

It shows your 5-hour and weekly limits while you have a Claude Agent model selected. The bars turn yellow at 70% and red at 90%.

> [!NOTE]
> This is an unofficial community plugin. It isn't made, endorsed or supported by Anthropic or OpenCode.

## Install

You need OpenCode Desktop 2.6.4 or later, and [Claude Code](https://code.claude.com/docs) installed and signed in with your Claude plan.

Pick one way to install:

| | Good for | Updates itself |
|---|---|---|
| [npm](#npm) | Most people | Yes |
| [AI agent](#ai-agent) | Letting AI do it for you | Yes |
| [ZIP](#zip) | Not editing any config | No |
| [GitHub](#github) | Installing without npm (needs Git) | Yes |

Then [finish in OpenCode](#finish-in-opencode).

### npm

Open `opencode.json` (or `opencode.jsonc`) in your [config folder](#where-is-my-config-folder), add this and save:

```json
{
  "plugins": ["@jorqensen/opencode-claude-usage@latest"]
}
```

If the file doesn't exist, create `opencode.json`. If it already has settings, keep them and add only the `"plugins"` line, or add the name to the `"plugins"` list you have.

### AI agent

Paste this prompt into OpenCode, or any AI agent that can edit files on your computer.

<details>
<summary>Show the prompt</summary>

```text
Install the OpenCode Desktop plugin "@jorqensen/opencode-claude-usage" for me.

1. Find my global OpenCode config: opencode.json or opencode.jsonc in ~/.config/opencode (on Windows, %USERPROFILE%\.config\opencode). If neither exists, create opencode.json there.
2. Add "@jorqensen/opencode-claude-usage@latest" to the "plugins" list, and create the list if it's missing. Keep all my other settings, plugins and comments. If this plugin is already listed, don't add it again.
3. Read the file again and check that it's still valid.
4. Run "claude --version" to check that Claude Code is installed. If it isn't, tell me, but don't install it.

Don't change anything else. When you're done, show me what you changed. Then tell me to approve "Claude Usage" if OpenCode Desktop asks, open a session with a Claude Agent model, and restart OpenCode Desktop if my usage doesn't show up in the sidebar.
```

</details>

### ZIP

1. [Download claude-usage.zip](https://github.com/jorqensen/opencode-claude-usage/releases/latest/download/claude-usage.zip).
2. Extract it into the `plugins` folder in your [config folder](#where-is-my-config-folder). Create `plugins` if it isn't there. You should end up with `plugins/claude-usage/plugin.toml`.
3. Restart OpenCode Desktop.

To update, replace the `claude-usage` folder with the one from the new ZIP.

### GitHub

Follow the [npm](#npm) steps, but use this name:

```json
{
  "plugins": ["github:jorqensen/opencode-claude-usage#semver:^0.1.0"]
}
```

### Finish in OpenCode

1. Approve **Claude Usage** if OpenCode Desktop asks.
2. Open a session and pick a Claude Agent model. Your usage appears at the bottom of the sidebar.

Don't see it? Restart OpenCode Desktop, then check that Claude Usage is turned on in **Settings > Extensions > Plugins**.

To uninstall, remove the plugin from the `"plugins"` list, or delete the `claude-usage` folder if you used the ZIP.

### Where is my config folder?

- **Windows:** press `Win + R`, paste `%USERPROFILE%\.config\opencode` and press Enter.
- **macOS:** in Finder, press `Cmd + Shift + G`, paste `~/.config/opencode` and press Enter.
- **Linux:** open `~/.config/opencode`.

## Choose where it goes

The sidebar is the default. You can also put it in:

**A pill above the message box**

![Usage in a pill above the message box](screenshots/pill.png)

**The message box**

![Usage beside the model name in the message box](screenshots/composer.png)

**The title bar**

![Usage in the title bar](screenshots/titlebar.png)

Click the pill or the meters in the message box to see every limit in full. In the title bar, hover to see when each limit resets.

Or keep it hidden and type `/claude-usage` when you want to check. The command works wherever you put the plugin, and it doesn't send a message to Claude.

![The card that /claude-usage opens](screenshots/card.png)

## Settings

Open **Settings > Claude Usage**. The preview at the top changes as you do.

![The Claude Usage settings page](screenshots/settings.png)

| Setting | What you can pick |
|---|---|
| **Show in** | Sidebar, Pill, Composer (the message box), Title bar, or Command only |
| **Size** | Full, Compact or Mini |
| **Limits** | Both, or only the one you're closest to |
| **Meters** | Turn the bar, ring or dot beside the numbers on or off |
| **Color** | Your theme's accent, green, blue, purple or gray. The pill can only be green or the accent color. |

## Questions

### Does checking my usage use any of it up?

No. Claude Code already reports your limits with each reply, and the plugin reads them from there. The refresh button asks Claude Code for the latest numbers without sending a prompt.

When you start OpenCode or switch sessions, the plugin also refreshes numbers that are more than 30 minutes old, unless you've picked **Command only**.

### Can it see my Claude login?

The plugin never reads it. It asks the Claude Code app on your computer, which is already signed in. That's why it needs permission to run other programs (`process`).

### It says it couldn't start Claude Code

First check that Claude Code is installed and that `claude` works in a terminal. If it does, tell the plugin where to find it. Run `where claude` in Command Prompt on Windows, or `which claude` on macOS and Linux, then put that path in your config:

```json
{
  "plugins": [
    {
      "package": "@jorqensen/opencode-claude-usage@latest",
      "options": { "claudePath": "/full/path/to/claude" }
    }
  ]
}
```

On Windows, write the path with forward slashes, like `C:/Users/you/.local/bin/claude.exe`. If you installed from GitHub, keep that name in `package`. If you used the ZIP, move the folder out of `plugins` and use its path.

### Why are my numbers wrong or missing?

- Anthropic doesn't document these numbers or marks them as experimental, so a Claude Code update can break the plugin. If that happens, [open an issue](https://github.com/jorqensen/opencode-claude-usage/issues).
- If you use several Claude accounts on one OpenCode server, you'll see whichever one reported last.
- If OpenCode runs on another computer, the numbers only update after Claude replies.

## Development

Clone the repository outside OpenCode's `plugins` folder and add its path to `"plugins"` in your config. There's nothing to build. After editing a file, press **Reload** on the plugin in **Settings > Extensions > Plugins**.

To try it once without installing it, run `opencode-desktop --plugin-dir /path/to/opencode-claude-usage`.

| File | What's in it |
|---|---|
| `init.ts` | The settings page, the places it shows in, and refreshing |
| `view.ts` | Everything it draws, and the colors |
| `usage.ts` | Reading and formatting the numbers, including the yellow and red levels |
| `plugin.toml` | Name, version and permissions |
| `package.json` | What npm and GitHub installs need |

To release a version:

1. Set the new version in both `package.json` and `plugin.toml`, and commit.
2. Run `git tag v0.1.1`, then `git push origin main v0.1.1`. This updates GitHub installs, and a GitHub Action creates the release with its ZIP.
3. Run `npm publish`. This updates npm installs.

GitHub installs on `^0.1.0` only get 0.1.x versions, so update that line above when you release 0.2.0.

The screenshots come from OpenCode Desktop's demo mode with example numbers.

## License

[MIT](LICENSE)
