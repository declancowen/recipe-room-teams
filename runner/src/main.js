/** The command: run, install, uninstall, release, --help, --version. */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { release } from './held.js'
import { createRunner } from './runner.js'
import { install, uninstall } from './service.js'
import { configPath, load, parseFlags, SettingsError, settingsFile } from './settings.js'

export const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version

export const HELP = `Recipe Room runner ${VERSION} — waits for work given to your Recipe Room agent and starts
a fresh Claude Code, Codex, Grok Build, Cursor, Antigravity or OpenCode
process on this machine for each piece.

  RECIPE_ROOM_TOKEN=tok_… node /path/to/recipe-room/runner/bin/runner.js --server https://app.example.com
  RECIPE_ROOM_TOKEN=tok_… node /path/to/recipe-room/runner/bin/runner.js install --server https://app.example.com

  recipe-room-runner [settings]                  run in this terminal
  recipe-room-runner install [settings]          run at every sign-in (macOS, Linux)
  recipe-room-runner uninstall [--config <file>] stop running that settings file at sign-in
  recipe-room-runner release                     let runs start again after checking
                                                 the folders a careful run changed

Settings (flags win over ${configPath('~').replace(homedir(), '~')}):
  --token <token>       the agent's token — better in RECIPE_ROOM_TOKEN, off the command line
  --server <address>    your Recipe Room origin (or RECIPE_ROOM_URL / settings file)
  --cli claude|codex|grok|cursor|opencode|agy  default claude
  --dir <folder>        where the agent works; default this folder
  --max <n>             runs at once, 1 to 8; default 8, and the agent's
                        "How many at once" in Recipe Room caps it too
  --preset careful      edits accepted, everything else asks (the default)
  --claude-path <path>  this copy of Claude Code, not the one found
  --codex-path <path>   this copy of Codex, not the one found
  --agy-path <path>     this copy of Antigravity, not the one found
  --grok-path <path>    this copy of Grok Build, not the one found
  --cursor-path <path>  this copy of Cursor's CLI, not the one found
  --opencode-path <path>  this copy of OpenCode, not the one found
  --config <file>       another settings file, for another agent here;
                        installed, it is a service of its own

Only in the settings file:
  "preset": "trusted"   no questions at all — for a machine you are willing
                        to have the agent act freely on
  "send_output": true   send every thought and text whole, and each tool's
                        output, to Recipe Room, cut to 4 KB
  "isolate_mcp": false  under trusted, let a run load your own MCP servers too
`

/** Said when the token came on the command line, where `ps` and the shell's history keep it. */
export const TOKEN_HINT =
  'The token on the command line can be read by other programs here and stays in your shell history. Next time set RECIPE_ROOM_TOKEN instead, or run install once, which keeps it in a file only you can read.'

/**
 * Run the command. Answers the exit code; the runner itself resolves it
 * when it is stopped with Ctrl-C or refused by Recipe Room.
 */
export async function main(args, { env = process.env, log = (l) => console.log(l), cwd = process.cwd(), deps = {}, onRunner } = {}) {
  let parsed
  try {
    parsed = parseFlags(args)
  } catch (e) {
    log(e.message)
    return 2
  }
  const { values, positionals } = parsed
  if (values.version) {
    log(VERSION)
    return 0
  }
  if (values.help) {
    log(HELP)
    return 0
  }
  const home = env.HOME || homedir()
  const cmd = positionals[0] ?? 'run'
  if (positionals.length > 1 || !['run', 'install', 'uninstall', 'release'].includes(cmd)) {
    log(`Unknown command: ${positionals.join(' ')}. See recipe-room-runner --help.`)
    return 2
  }
  /* The file's path alone: its service is found without a token or the rest of the settings. */
  if (cmd === 'uninstall') return uninstall({ home, file: settingsFile({ values, home, cwd }), log, ...deps.service })
  /* What an earlier careful run changed, let go (`held.js`): said, so it is let go knowingly. */
  if (cmd === 'release') {
    const { held, broken } = release(home)
    if (broken) log('The list of held folders could not be read; it is reset, and runs start again.')
    else if (!held.length) log('Nothing is held.')
    else {
      for (const h of held) log(`Let go: ${h.path}`)
      log('Runs start again in those folders.')
    }
    return 0
  }

  let settings
  try {
    settings = load({ values, env, home, cwd })
  } catch (e) {
    if (e instanceof SettingsError) {
      log(e.message)
      return 78
    }
    throw e
  }
  if (values.token !== undefined) log(TOKEN_HINT)
  if (cmd === 'install') return install({ settings, home, version: VERSION, log, ...deps.service })

  const runner = createRunner(settings, { version: VERSION, log, env, ...deps })
  onRunner?.(runner)
  return runner.start()
}
