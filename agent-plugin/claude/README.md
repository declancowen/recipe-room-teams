# Recipe Room agent plugin for Claude Code

This folder is part of the [Recipe Room fork](https://github.com/declancowen/tuff).
It provides the chosen server's MCP tools as an agent, optional local step
reporting, and the existing Stop checks. The technical plugin/server IDs stay
`tuff`, while the display name and licensed Heroicons bubble are Recipe Room.

Prepare this source with your server origin, then install the **local**
`tuff@recipe-room` marketplace entry. See the [complete source setup](../README.md),
including token/server files, uploads, Stop behavior and update commands.
The raw `.mcp.json` in this source is a template and must be prepared first.

No token goes to a different origin merely because an environment variable was
changed: the saved server file and MCP URL checks remain authoritative. A
runner-started process uses the runner's own hooks; this plugin stays quiet.

Derived from upstream [Tuff](https://github.com/usetuff/tuff), licensed under
AGPL-3.0-only. The Heroicons notice is in `.claude-plugin/HEROICONS-LICENSE`.
