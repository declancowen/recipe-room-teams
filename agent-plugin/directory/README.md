# Recipe Room personal MCP plugin for Claude Code

This source variant connects as you through your Recipe Room deployment's OAuth
page. It has no agent token file and no agent hooks. It is not published to or
verified in an external plugin directory.

First [prepare the source](../README.md) for your actual server origin. Then load
the prepared directory with Claude Code's local-plugin option:

```sh
claude --plugin-dir "$HOME/.local/share/recipe-room/marketplace/directory"
```

Run `/mcp`, choose **recipe-room** and authenticate. The chosen server opens in your
browser and asks which workspace and access you allow. The server's existing
permissions govern the tools. Revoking the connection in Account disconnects it.
Use this personal connection or the agent plugin, according to whose permissions
you intend to use, and avoid duplicate connections.

MCP requests go to the origin chosen during preparation. The deployment owner
sets its privacy and support policies; the upstream hosted service is separate.
Derived from [Tuff](https://github.com/usetuff/tuff), under AGPL-3.0-only, with the
MIT-licensed Heroicons notice in `.claude-plugin/HEROICONS-LICENSE`.
