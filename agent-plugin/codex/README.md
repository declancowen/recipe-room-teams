# Recipe Room agent plugin for Codex

This is the Codex bundle from [declancowen/tuff](https://github.com/declancowen/tuff).
Prepare it for your server, then install the local `tuff@recipe-room` entry as
shown in the [source setup guide](../README.md). The raw MCP URL is an unconfigured
template; preparation writes a literal origin into both MCP and hooks.

`TUFF_AGENT_TOKEN` holds the MCP token. The saved `~/.config/tuff/server` remains
the authority for the hooks; trust them in `/hooks` after installation. Tool IDs
remain compatible, while displayed labels and the icon are Recipe Room.
The bundled code derives from Tuff under AGPL-3.0-only. The official Heroicons
bubble carries Tailwind Labs' MIT notice in `assets/HEROICONS-LICENSE`.
