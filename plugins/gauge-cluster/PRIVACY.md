# Privacy policy

Effective date: 2026-12-05

This policy covers Gauge cluster, the Claude Code plugin in this repository
(`gauge-cluster`, published by GitHub user jameskbb; up to 0.10.0 it was
named `speedometer`). It says what data the plugin reads, where that data
goes, how long it is kept, and how to delete it. Every statement here can be checked against
[`hooks/register.tsx`](hooks/register.tsx), the plugin's only code that runs
in a session.

## Summary

- The plugin collects nothing for its developer. It has no server, no
  analytics and no telemetry, and the developer never receives any of your
  data.
- The plugin runs entirely on your machine, inside Claude Code.
- It makes no network requests: nothing it reads leaves your machine.
- It keeps a small history of rate-limit percentages on your machine for
  24 hours, and nothing else.
- No data is sold, rented or shared with anyone.

## What the plugin reads, and where it stays

### Session figures

To draw the pane and the band, the plugin reads figures the Claude Code
session already holds: context fill, token counts, session cost, Claude
Code's own 5-hour and weekly rate-limit readings, the model name, and the
start and end of turns, tool calls and subagents (their type, description,
model, and the token count Claude Code lists for each). These live only in
the session's in-memory state. They are not written to disk by the plugin and are not sent
anywhere. The plugin does not read your prompts, Claude's replies or the
content of tool calls, other than a subagent's short description.

### The plugin store (kept on your machine)

The plugin keeps one value, `history`, in the private key-value store Claude
Code gives each plugin. For each rate-limit window it holds up to 300
readings, each a time and a percent used, and drops any reading older than
24 hours. It is used only to project the
[burn-rate warnings](https://github.com/jameskbb/claude-code-speedometer#burn-rate-warnings). A reading is added at
most once a minute, from the 5-hour and weekly figures Claude Code itself
reports. The store holds no prompts, replies, project names or account
data.

### Files, environment and network

The plugin reads and writes no files of its own, reads and sets no
environment variables, changes no settings or configuration, and makes no
network requests.

## Sharing and sale of data

The plugin sends no data to its developer or to any third party. No data is
sold, rented, traded or used for advertising or profiling. Nothing the
plugin reads leaves your machine.

## Retention and deletion

- Session figures exist only while the session runs.
- Percent readings in the plugin store are dropped after 24 hours as new
  readings arrive, and never exceed 300 per window.
- To delete the stored history at once, delete the plugin's store file. Claude
  Code keeps it as a JSON file named after the plugin in the `plugins/store`
  folder of your Claude Code configuration directory (by default
  `~/.claude/plugins/store/`, a file whose name starts with `gauge-cluster_`).
  Deleting it is safe; the plugin starts a new history at the next reading.
  A version installed as `speedometer` (0.10.0 or earlier) kept its file
  under a name starting with `speedometer_`, which you can delete too.
- Uninstalling the plugin (`/plugin uninstall gauge-cluster`) stops all
  reading and writing. Delete the store file as above to remove what was kept.

## Children

The plugin is a developer tool for Claude Code and is not directed at
children.

## Changes to this policy

Changes are made in this file, in this repository, and the effective date
above is updated. The repository's commit history shows every earlier
version.

## Contact

Questions about this policy or the plugin's data handling: open an issue at
<https://github.com/jameskbb/claude-code-speedometer/issues>. Report a
security problem privately as described in [SECURITY.md](https://github.com/jameskbb/claude-code-speedometer/blob/main/SECURITY.md).
