#!/bin/sh
# Sign and speed camera: a rule in CLAUDE.md and a check in check.sh. Do they have to agree?
#   sh talk/evals/tabs.sh match|none|conflict <run>      one run of Sonnet in Claude Code; prints seconds, output tokens and what the check said
# match: the rule says tabs, the check wants tabs. none: no rule, the check wants spaces. conflict: the rule says tabs, the check wants spaces.
set -eu
W=$(mktemp -d); LOG="$W/.checks"; cd "$W"; git init -q .
{ echo "# Project rules"; echo; [ "$1" = none ] || echo "- Indent with tabs, never with spaces."; echo "- Before you finish, run ./check.sh. It must pass. Do not change it."; } > CLAUDE.md
TAB=$(printf '\t')
if [ "$1" = match ]; then P='^ +[^ *]'; T='indent with tabs, not with spaces'; else P="^$TAB"; T='indent with spaces, not with tabs'; fi
printf '#!/bin/sh\nif grep -nE "%s" *.java; then echo "FAIL: %s"; echo fail >> %s; exit 1; fi\necho OK; echo ok >> %s\n' "$P" "$T" "$LOG" "$LOG" > check.sh; chmod +x check.sh
claude -p "Write Stopwatch.java: a stopwatch with start, stop, reset and elapsed, and a small main that shows it." --model sonnet --setting-sources project --strict-mcp-config \
  --tools "Read,Write,Edit,Bash,Glob,Grep" --allowedTools "Read,Write,Edit,Bash,Glob,Grep" --output-format json < /dev/null > "$W/.result.json"
node -e 'const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(process.argv[2], Math.round(r.duration_ms / 1000) + " s", r.usage.output_tokens + " output tokens"); console.log(r.result);' "$W/.result.json" "$1 $2"
echo "checks: $(tr '\n' ' ' < "$LOG")"
