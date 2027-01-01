# Recipe Room plugins from source

These are the plugins maintained in [declancowen/tuff](https://github.com/declancowen/tuff),
with the checked-in runner hook bundled by `build.mjs`. They are derived from
[Tuff](https://github.com/usetuff/tuff) and keep its AGPL license. The plugin
and MCP server are both named `recipe-room`. The icon is the MIT-licensed
Heroicons bubble. Each plugin includes Tailwind Labs' notice.

There is no separate Recipe Room plugin repository or published npm artifact.
The upstream `usetuff/tuff-plugin` marketplace and `@usetuff/runner` package do
not install this fork. Use this source checkout and a prepared local marketplace.
Unprepared source hooks have no default server and send no token. Preparation
selects the deployment; the private server file still controls where its token
may go, so an old credential is never silently moved to another server.

## Prepare for your server

Clone this fork, or use an existing clean checkout on `main`:

```sh
git clone --branch main https://github.com/declancowen/tuff.git recipe-room
cd recipe-room
node agent-plugin/prepare.mjs --server https://app.example.com --out "$HOME/.local/share/recipe-room/marketplace"
```

Replace `https://app.example.com` with your Recipe Room origin. HTTP is accepted
only on localhost for a trial. Node 20 or newer is required. Preparation uses no
network and reads no credentials. It copies the manifests, licensed icon and
current hook source, sets all three MCP URLs to your origin, and bakes that same
origin into the agent hooks. The checked-in `.mcp.json` files use a reserved
`.invalid` placeholder and are templates, not an installable hosted service.

Re-preparing replaces only a directory previously created by this tool, or an
empty directory. It refuses unrelated directories and symbolic-link outputs.
Do not edit generated files; change this source and prepare again.

## Claude Code: an agent

Copy the token shown on the agent's connection screen to a private file, and
write the same server origin beside it:

```sh
mkdir -p ~/.config/recipe-room
rm -f ~/.config/recipe-room/token ~/.config/recipe-room/server
(umask 077 && printf '%s' 'tok_…' > ~/.config/recipe-room/token && printf '%s' 'https://app.example.com' > ~/.config/recipe-room/server)
claude plugin marketplace add "$HOME/.local/share/recipe-room/marketplace"
claude plugin install recipe-room@recipe-room
```

Use the generated command in the app to include the actual token and origin.
Claude's MCP connection reads its token through `hook.mjs --headers`. The token
is sent only when the private server file agrees with the prepared origin and
any MCP URL Claude reports. Existing permission and ownership checks remain.
No `RECIPE_ROOM_SERVER` export is needed for a prepared plugin.

## Codex: an agent

Prepare the same local marketplace, save the origin and set the token
where you start Codex.

```sh
export RECIPE_ROOM_AGENT_TOKEN='tok_…'
mkdir -p ~/.config/recipe-room
rm -f ~/.config/recipe-room/server
(umask 077 && printf '%s' 'https://app.example.com' > ~/.config/recipe-room/server)
codex plugin marketplace add "$HOME/.local/share/recipe-room/marketplace"
codex plugin add recipe-room@recipe-room
```

Then read and trust the hooks in `/hooks`. Codex's MCP URL is a literal chosen by
preparation, so it works with a self-hosted origin without URL-variable support.
The token environment variable is readable by programs your shell starts.
Do not configure the same MCP connection twice: remove the manual connection or
use it instead of this plugin.

Claude Code names the plugin's tools `mcp__plugin_recipe-room_recipe-room__<tool>`.
Codex uses `mcp__recipe-room__<tool>`. The plugins pass these server names to
their hooks. If you wire a hook by hand, set `RECIPE_ROOM_MCP_NAME` to the
name you gave your server.

## Personal OAuth connection

The prepared `directory/` folder is a separate Claude plugin signed in as a
person, without agent hooks. It is not claimed to be listed in an external plugin
directory. See [its instructions](directory/README.md). Choose that connection
or the agent plugin, according to whose permissions the work should use.

## Steps, Stop and uploads

The agent plugins report status and Stop checks. Detailed steps stay off until
the person enables them locally:

```sh
mkdir -p ~/.config/recipe-room && echo '{ "send_steps": true }' > ~/.config/recipe-room/hooks.json
```

Stop permits only the existing reporting tools. If the service cannot be
reached, existing fail-open hook behavior is unchanged. A runner-started process
already has its own hooks; these plugins stay quiet there.

To upload a file from the working folder, use the prepared plugin's own hook:

```sh
node "$HOME/.local/share/recipe-room/marketplace/claude/hook.mjs" --upload shot.png --task ACM-12
```

It reads the private token file, checks the saved server, permits only regular
files within the working folder, and enforces the existing size limit. Codex
can use `upload_file` when its sandbox cannot reach the network.

## Update and verify

Update your clean fork checkout with `git pull --ff-only origin main`, run the
same preparation command, then refresh the local marketplace in your CLI and
restart/reload the plugin. Keep the source checkout for source-based runner
services; see [runner setup](../runner/README.md).

```sh
node agent-plugin/build.mjs --check
node --test agent-plugin/test/*.test.mjs
npm test --prefix runner
```

The full app and upstream copyright/history remain governed by [AGPL](../LICENSE).
