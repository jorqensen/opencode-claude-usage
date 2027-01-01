# AGENTS.md

An unofficial OpenCode Desktop (GUI) plugin that shows Claude plan usage. It has no server or TUI part.
API docs: https://opencode.ai/docs/build/plugins/gui/

## Code

- `init.ts`: settings, slots, the command and refreshing. `view.ts`: everything drawn. `usage.ts`: parsing and formatting, with no OpenCode APIs.
- There is no build step, and there are no dependencies or tests. OpenCode loads the `.ts` files directly.
- To try a change, press **Reload** on the plugin in **Settings > Extensions > Plugins**. After changing `name` in `package.json`, restart OpenCode instead.

## Rules

- Never read Claude credentials or send a prompt to get usage. Only use the limits in replies and the `get_usage` request.
- Keep automatic refreshes to at most one every 30 minutes (`STALE`), because Anthropic limits them.
- Both usage sources are undocumented, so treat every field as optional.
- Don't rename the plugin `id`, store names or setting values. Users would lose their settings.
- A new file the plugin needs must be added to `files` in `package.json`. The npm package and the ZIP both use that list.
- Keep README image links absolute, so they also work on npm. Never put real session names or usage in screenshots.
- Use Conventional Commits.

## Release

Only release when the maintainer asks.

1. Set the same version in `package.json` and `plugin.toml`. For a new minor version, also update `#semver:^0.1.0` in the README.
2. Run `npm pack --dry-run` and check the file list. Commit.
3. Tag and push, with the new version:

   ```sh
   git tag -m v0.1.1 v0.1.1
   git push origin main v0.1.1
   ```

   The tag updates GitHub installs, and `.github/workflows/release.yml` creates the GitHub release with its ZIP. Check that it passed.
4. Ask the maintainer to run `npm publish`, because it needs their passkey. npm can take a few minutes to make the version available.

Never move a pushed tag or reuse a version. Fix mistakes in a new patch version.
