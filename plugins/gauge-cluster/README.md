# gauge-cluster

A Claude Code plugin that shows your 5-hour and weekly usage windows as a gauge cluster in a pane beside the chat, with a one-line band of context, cost and turn stats above the prompt. It has 24 looks to pick from under `/config`, from three plain dials to vehicle dashboards, and it warns when a usage window is on course to run out before it resets.

Screenshots of every look, the configuration options and the development notes are in the [repository README](https://github.com/jameskbb/claude-code-speedometer#readme).

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install gauge-cluster --marketplace jameskbb/claude-code-speedometer
```

The pane opens on its own once the session has a reading; `/gauge-cluster` reopens it if you closed it. Pick a look under `/config`, row **Gauge cluster**.

## What it reads, writes and sends

All of the plugin's code is in the `hooks` folder: `hooks/register.tsx` and the looks in `hooks/themes/`. The plugin runs no processes, makes no network requests and sends no telemetry. Nothing it reads leaves your machine.

### From the session

It reads the session's own figures through the engine: context fill, token counts, cost, the engine's 5-hour and weekly rate-limit readings, the model name, and the start and end of turns, tool calls and subagents (type, description, model, and the token count Claude Code lists for each subagent). These only draw the pane and the band, live in the session's state and are never written to disk or sent anywhere. It reads no prompt, reply or tool content.

### Plugin store (kept across sessions)

One key, `history`: for each rate-limit window, up to 300 samples of a time and a percent used, none older than 24 hours. It is written at most once a minute, from the 5-hour and weekly figures Claude Code reports. It is read back to work out the burn-rate warnings. Nothing else is stored.

### Settings, files and environment variables

It changes no settings or configuration, reads and sets no environment variables, and reads and writes no files of its own. It reads the options you set under `/config` as Claude Code hands them to it.

### What it adds to the session

- **A command**: `/gauge-cluster`, which opens the pane. Its `command.run` hook answers only that command; every other command passes through untouched.
- **What it shows**: the pane, the band, and toasts for 80% and 90% context and for a window on course to run out before it resets. Nothing is ever added to the conversation.

### What its hooks change

Nothing. Every hook only watches and passes its event on as it came: it changes nothing in a request to the model or in Claude's reply, and it adds, blocks and changes no tool calls. It hooks `session.start`, `session.measure` and `session.compact` for the figures, `turn.start` and `turn.complete` for turn stats and subagents, `tool.call` to count tool calls, and `ui.render` to draw the pane and the band. It holds no `turn.step` hook, so it never sits in the model's response stream.

- **`tool.call`** (an event that is also a call name): it counts the call, sets the activity badge and, for a subagent's call, reads that agent's token count from Claude Code's agent list. The call runs exactly as it was made.
- **`turn.start`**: when a subagent's first turn starts, it reads that agent's type, description, model and token count from Claude Code's agent list and adds it to the pane's list. It holds no hook on the spawn itself, so it never sits where a subagent's prompt, settings or tools are set. The turn starts exactly as it would have.

## Privacy

The plugin collects nothing for its developer. [PRIVACY.md](PRIVACY.md) is the privacy policy: what it reads, what it keeps on your machine and for how long, and how to delete it.

## Support and license

Report bugs and ask questions in [GitHub Issues](https://github.com/jameskbb/claude-code-speedometer/issues). MIT licensed; see [LICENSE](LICENSE).
