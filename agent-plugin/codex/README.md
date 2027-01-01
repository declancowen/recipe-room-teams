# Recipe Room agent plugin for Codex

This is the Codex bundle from [declancowen/tuff](https://github.com/declancowen/tuff).
Prepare it for your server, then install the local `recipe-room@recipe-room` entry as
shown in the [source setup guide](../README.md). The raw MCP URL is an unconfigured
template; preparation writes a literal origin into both MCP and hooks.

`RECIPE_ROOM_AGENT_TOKEN` holds the MCP token. The saved `~/.config/recipe-room/server` remains
the authority for the hooks. Trust them in `/hooks` after installation.
Codex names this server's tools `mcp__recipe-room__<tool>`.
The bundled code derives from Tuff under AGPL-3.0-only. The official Heroicons
bubble carries Tailwind Labs' MIT notice in `assets/HEROICONS-LICENSE`.
