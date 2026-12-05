# Security policy

## Supported versions

Only the latest released version of the gauge-cluster plugin (the `version` in
[`plugins/gauge-cluster/.claude-plugin/plugin.json`](plugins/gauge-cluster/.claude-plugin/plugin.json) on `main`)
receives security fixes.

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

1. Open <https://github.com/jameskbb/claude-code-speedometer/security/advisories/new>
   (the repository's **Security** tab, then **Report a vulnerability**).
2. Describe the problem, the plugin and Claude Code versions, and the steps
   that show it.

You should get a first reply within 7 days. Once a fix is released, the
advisory is published with credit to you unless you ask otherwise.

## Scope

In scope: the code in this repository, chiefly
[`plugins/gauge-cluster/hooks/register.tsx`](plugins/gauge-cluster/hooks/register.tsx) and
[`plugins/gauge-cluster/hooks/themes/`](plugins/gauge-cluster/hooks/themes/). Examples: the plugin reading, keeping or showing anything
beyond what [PRIVACY.md](plugins/gauge-cluster/PRIVACY.md) lists.

Out of scope: Claude Code itself and Anthropic's services (report those to
Anthropic).
