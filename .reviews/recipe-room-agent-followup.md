# Recipe Room agent integration follow-up — 29 December 2026

Scope: the agent-facing setup, discovery and source-plugin changes against
`dbc42c4`, within the combined working tree. Parent owns the combined diff,
browser checks, analyzer inventory and deployment. No VPS, real account,
provider credential or global CLI configuration was changed by this pass.

## Changes and preserved boundaries

- New manual Claude/Codex/Cursor MCP entries use `recipe-room-agent`; Codex's
  matching bearer environment variable is `RECIPE_ROOM_AGENT_TOKEN`.
  Copied commands continue to target the current origin, including its port.
- MCP initialize now reports `recipe-room` / `Recipe Room`, with the existing
  source version. Tool names, grants, transports and API permission owners
  are unchanged. The domain-held approval explanation no longer names the
  upstream service.
- Skill front matter, the discovery index and ARD metadata name Recipe Room.
  The canonical skill address is
  `/.well-known/agent-skills/recipe-room/SKILL.md`; the old skill address
  serves the identical content for saved connectors. The index digest still
  covers the exact response bytes. Discovery uses the server's validated
  primary origin in production, including under a hostile Host header.
- Raw source hooks no longer assume the upstream host. They fail closed
  without a configured destination. Preparation still bakes in the selected
  origin and the token's private server file remains authoritative. This
  avoids silently rebinding an old token file to the new production host.
  Both plugin hook artifacts were rebuilt from their existing source owner.
- Plugin/runner public search keywords now say `recipe-room`. Stable plugin
  and MCP tool IDs, config paths, package/service names, webhook formats,
  environment names used internally and repository/license provenance stay
  compatible. This is not a blanket identifier migration.

## Verification

- Full runner suite: **517/517 passed**, concurrency 2.
- Source setup snippets: **3/3 passed**. Executes first/repeat fork checkout
  and preparation commands, checks Claude/Codex local marketplace installation,
  refuses an upstream source remote before changing credentials, and checks
  runner/service arguments. CLI processes are controlled test boundaries.
- Prepared plugin tests: **3/3 passed**, including selected origin, private
  credential/server guard, foreign MCP URL refusal, manifest resolution,
  licensed assets, repeated preparation and unrelated output refusal.
- Isolated PostgreSQL backend suite: **171/171 passed** across discovery,
  OAuth remote MCP, agent MCP, hooks/Stop, routine and signed webhook delivery,
  runner claim/report/permission behavior, task schedules, clocks and memory.
  It exercises serialized responses and captured routine HTTP requests, not
  just string searches. The temporary database and test storage were removed.
- Server typecheck, scoped Biome and hook artifact freshness pass. No analyzer
  configuration, baseline or threshold changed; parent owns combined Fallow.
- Existing end-to-end MCP/plugin copy expectations were updated to the actual
  Recipe Room aliases/fork marketplace. Parent owns browser execution.

The expanded backend run caught two stale pre-rebrand assertions in routine
and memory tests. Expected labels now match the existing Recipe Room output;
the memory-order assertion also requires its instruction heading to exist.
An initial hook test run exposed fixtures relying on the former implicit
upstream destination; fixtures now select their controlled origin explicitly,
and negative cases prove an unbound token goes to neither upstream nor the
production Recipe Room host.

Local evidence: `/private/tmp/recipe-room-agent-{runner,source,plugin,hooks,
backend,server-typecheck,biome}-followup.log` (the server typecheck log is
`recipe-room-agent-server-typecheck.log`).

Live Anthropic routines and installed third-party CLIs still require their
operator-provided credentials/account connections; these tests do not claim
that external live-provider acceptance. No production agent was created just
to test onboarding.
