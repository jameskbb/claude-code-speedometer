#!/usr/bin/env bash
# Runs the plugin's tests with `claude plugin test`: tests/*.test.tsx, plus
# docs/src/*.test.tsx where that folder exists. The kit runs the tests under one
# folder that also holds .claude-plugin/plugin.json and a hooks/hooks.json whose
# module sits inside it, and the tests stay out of plugins/gauge-cluster (the
# folder submitted to the plugin directory), so this stages a copy of the
# repository's layout in a temporary folder with a manifest and hooks file at
# its root that load the plugin, and runs the kit there.
set -eu
cd "$(dirname "$0")/.."
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
mkdir -p "$t/.claude-plugin" "$t/hooks" "$t/docs/src"
cp -r plugins tests "$t/"
cp plugins/gauge-cluster/.claude-plugin/plugin.json "$t/.claude-plugin/"
echo '{ "modules": ["../plugins/gauge-cluster/hooks/register.tsx"] }' >"$t/hooks/hooks.json"
for f in docs/src/*.test.tsx; do [ -e "$f" ] && cp "$f" "$t/docs/src/"; done
claude plugin test "$t"
