#!/bin/zsh
# Started by the LaunchAgent after a reboot, launchd gives a bare PATH: find claude, codex, node, gh the same way a login shell does.
[ -f "$HOME/.zprofile" ] && source "$HOME/.zprofile" >/dev/null 2>&1
export PATH="$HOME/.local/bin:$HOME/.claude/local:/opt/homebrew/bin:/usr/local/bin:$HOME/.npm-global/bin:$HOME/bin:$PATH"
export CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0   # Nov 22 (Grok audit): the CLI was killing builder and tester agents 10 min after the orchestrator's last turn; the budget timer and usage guard still bound every run
# AnyGym Fable Loop with a Claude usage budget (G, Oct 30: leave usage for G all week).
# Fable orchestrates, Opus builds, Sonnet tests. Resumes from PLAN.md, stops at ALL DONE.
# Budget lives in .loop-budget (reread before every run, edit any time):
#   G, Nov 22 10:06 PM: time of day never holds back work. With ALLDAY=1 (set in .loop-budget) the only limits are usage:
#   74% of the 5 hour window, weekly pacing to 85% by Thursday 4 PM, and a 4% start gap. The first start gets a KICKOFF run right away.
# Pause any time: touch .loop-pause    Resume: rm .loop-pause
cd "$(dirname "$0")"
LOG=overnight-loop.log
CFG=.loop-budget
STATE=.loop-hours
[ -f $CFG ] || cat > $CFG <<'CFGEOF'
# AnyGym loop budget. The loop rereads this before every run.
MODEL=claude-fable-5-2
START_HOUR=12       # Guam time: runs may start from noon (G sleeps 3 PM to 11 PM)
END_HOUR=0          # Guam time: any run still going at midnight is stopped (0 = midnight)
DAY_HOURS=5         # most loop hours per day, spreads the week evenly
WEEK_HOURS=30       # most loop hours per usage week (resets Thursday 8 PM Guam time)
KICKOFF_HOURS=2     # one run right away the first time the loop starts, counts toward the week
CFGEOF
PLUG=""
[ -d "$HOME/claude-mods/pocketsim-guard" ] && PLUG="--plugin-dir $HOME/claude-mods/pocketsim-guard"
tk(){ TZ=Pacific/Guam date "$@"; }   # G moved to Guam (Nov 5): all windows and day counts are Guam time
weekkey(){ local dow=$(tk +%u) h=$(tk +%H) d; d=$(( (dow - 4 + 7) % 7 )); [ $d -eq 0 ] && [ $((10#$h)) -lt 20 ] && d=7; tk -v-${d}d +%F; }
used(){ local k=$(weekkey); awk -v k="$k" '$1==k{s+=$NF} END{print s+0}' $STATE 2>/dev/null || echo 0; }
usedday(){ local k=$(tk +%F); awk -v k="$k" 'NF==3 && $2==k{s+=$3} END{print s+0}' $STATE 2>/dev/null || echo 0; }
in_window(){ [ "${ALLDAY:-0}" = 1 ] && return 0; local h=$((10#$(tk +%H))); if [ $START_HOUR -le $END_HOUR ]; then [ $h -ge $START_HOUR ] && [ $h -lt $END_HOUR ]; else [ $h -ge $START_HOUR ] || [ $h -lt $END_HOUR ]; fi; }
window_left(){ local e=$(tk -j -f "%Y-%m-%d %H:%M:%S" "$(tk +%F) $(printf %02d $END_HOUR):00:00" +%s) now=$(date +%s); [ $e -le $now ] && e=$((e+86400)); echo $((e-now)); }
say(){ echo "=== $* $(date) ===" >> "$LOG"; }
hand(){ bash .loop-tools/handoff.sh pause "$1" >/dev/null 2>&1; return 0; }   # G, Nov 27: at a cap, hand review to Grok through ~/anygym-handoff.md
# G, Nov 15 and Nov 22: build any time. Usage caps (74% of 5 h, 85% of the week) apply at every hour; there is no awake or asleep rule.
# Numbers come from .usage-tap, written by the status line tap (.claude/usage-tap.sh) with Claude Code's own rate limit data.
tap_fresh(){ [ -f .usage-tap ] || return 1; local ts=$(grep '^ts=' .usage-tap | cut -d= -f2); [ -n "$ts" ] && [ $(( $(date +%s) - ts )) -lt 600 ]; }   # G rule 5 (Nov 22): readings older than 10 minutes are not trusted
tapv(){ grep "^$1=" .usage-tap 2>/dev/null | cut -d= -f2; }
week_allowed(){ # G, Nov 17: never leave G with nothing; spread what is left evenly until the weekly reset
  local stop=${WEEK_STOP:-85} wr=$(tapv week_reset) w=$(tapv week) now=$(date +%s) line wr0 t0 p0 span
  [ -z "$wr" ] && { echo $stop; return; }
  line=$(cat .week-pace 2>/dev/null); wr0=${line%% *}
  if [ "$wr0" != "$wr" ]; then echo "$wr $now ${w:-0}" > .week-pace; line="$wr $now ${w:-0}"; fi
  t0=$(echo "$line" | cut -d' ' -f2); p0=$(echo "$line" | cut -d' ' -f3)
  span=$(( wr - 14400 - t0 )); [ $span -lt 3600 ] && { echo $stop; return; }
  local lead=${WEEK_LEAD:-25};   # G, Nov 22: "if you can go, let's go"; still 85% max by 4 h before the reset
   local a=$(( p0 + lead + (stop - p0 - lead) * (now - t0) / span )); [ $a -gt $stop ] && a=$stop; echo $a   # lead: may run this far ahead of the even pace (Nov 19: a lead of 2 made runs stop after 4 min)
}
over_limit(){ tap_fresh || return 1; local f=$(tapv five) w=$(tapv week); [ "${w:-0}" -ge "$(week_allowed)" ] && { echo week; return 0; }; local cap=${FIVE_STOP:-74}; if [ -f .five-override ]; then read -r oc ou < .five-override; case "$oc" in ""|*[!0-9]*) oc=${FIVE_STOP:-74};; esac; [ "$(date +%s)" -lt "${ou:-0}" ] 2>/dev/null && cap=$oc; fi; [ "${f:-0}" -ge $cap ] && { echo five; return 0; }; return 1; }   # .five-override "cap until": a one run exception G approved
tap_age(){ local ts=$(tapv ts); [ -n "$ts" ] && echo $(( $(date +%s) - ts )) || echo 99999; }
probe(){ local root="$PWD" d="$HOME/.cache/anygym-probe"; mkdir -p "$d"; date +%s > .usage-probe-at; ( cd "$d" && perl -e 'alarm shift; exec @ARGV' 90 claude --model haiku --output-format stream-json --verbose -p "Reply with OK only." 2>/dev/null | node "$root/.loop-tools/stream-tap.mjs" "$root/.usage-tap" >/dev/null 2>&1 ); }
probe_due(){ [ $(tap_age) -gt ${PROBE_EVERY:-300} ] || return 1; local pa=$(cat .usage-probe-at 2>/dev/null); [ $(( $(date +%s) - ${pa:-0} )) -gt ${PROBE_EVERY:-300} ]; }
hold_set(){ local r=$(tapv five_reset) cap=$(( $(date +%s) + 14400 )); [ -n "$r" ] && [ "$r" -gt $(date +%s) ] 2>/dev/null || r=$(( $(date +%s) + 3600 )); [ "$r" -gt "$cap" ] && r=$cap; echo "$r" > .usage-hold; }   # G rule 11: holds expire within 4 hours   # never restart before the 5h window resets
usage_watch(){ while sleep 30; do probe_due && probe; local why=$(over_limit); [ -z "$why" ] && ! tap_fresh && [ $(( $(date +%s) - $(cat .usage-probe-at 2>/dev/null || echo 0) )) -gt 120 ] && why=stale; if [ -n "$why" ]; then [ "$why" = five ] && hold_set; echo "=== usage guard: $why limit reached ($(tapv five)% of 5h, $(tapv week)% of week), stopping this run $(date) ===" >> "$LOG"; echo "$why" > .usage-stop; pkill -TERM -P $1 2>/dev/null; kill -TERM $1 2>/dev/null; return; fi; done; }
ntfy(){ "$HOME/bin/anygym-push.sh" "$@" >/dev/null 2>&1; }   # G's phone rules (Nov 22): ntfy KIND "Title" "Body", KIND live|stop|pause|fixed|daily. Plain words, no codes.
gtime(){ TZ=Pacific/Guam date -r "$1" '+%a %l:%M %p' | tr -s ' '; }   # "Thu 8:00 PM"
run_check(){ # G rule 9: an hour into a run, usage must have gone up AND a real (non WIP) commit must exist. Args: pid start W0 run_no
  sleep ${RUNCHECK_AFTER:-3600}; kill -0 $1 2>/dev/null || return 0
  local w1=$(tapv week) rc=$(git log --since="$(date -r $2 '+%Y-%m-%d %H:%M:%S' 2>/dev/null)" --invert-grep --grep='^WIP' --format=%h 2>/dev/null | wc -l | tr -d ' ')
  if [ "${w1:-0}" -le "${3:-0}" ] || [ "${rc:-0}" -eq 0 ]; then say "60 minute check: run $4 week usage ${3:-?} to ${w1:-?}, real commits ${rc:-0}"
    :; fi; }
short_runs(){ # G rule 6: 2 runs in a row under 5 minutes pauses the loop (up to 4 h) and tells G once
  [ "$(tail -n 2 .run-durations 2>/dev/null | awk '$2 < 300 {c++} END {print c+0}')" -ge 2 ] || return 0
  [ "$(cat .stall-ntfy 2>/dev/null)" != "$(tail -n 1 .run-durations | cut -d' ' -f1)" ] || return 0
  tail -n 1 .run-durations | cut -d' ' -f1 > .stall-ntfy; local why6=$(grep '^===' "$LOG" | grep -v 'pushed s4-run\|started the' | tail -3 | cut -c5-120 | tr '\n' ' ') pu=$(( $(date +%s) + 14400 ))
  echo "until=$pu reason: 2 runs in a row under 5 minutes" > .loop-pause; say "stall watch: 2 runs in a row under 5 minutes, loop paused for up to 4 hours. Last status: $why6"
  ntfy pause "Claude paused itself to save usage" "Its last 2 work sessions ended in under 5 minutes, so it stopped instead of wasting usage. It starts again by $(gtime $pu). Nothing for you to do."; }
# One ntfy push per cloud builder run, so G sees in the morning that the cloud (free credit) worked.
cloudcheck(){ git fetch -q origin 2>/dev/null || return
  local br=$(git for-each-ref --sort=-committerdate --count=1 --format='%(refname:short)' 'refs/remotes/origin/s[0-9]*')
  local last=$(git log -1 --author="AnyGym cloud builder" --format=%H origin/master "$br" 2>/dev/null)
  [ -z "$last" ] && return; local seen=$(cat .cloud-seen 2>/dev/null); [ "$last" = "$seen" ] && return
  echo "$last" > .cloud-seen; [ -z "$seen" ] && seen=$(git log -1 --format=%H --before="12 hours ago" "$br")
  local items=$(git log --author="AnyGym cloud builder" --format=%s "$seen".."$br" origin/master 2>/dev/null | grep -iE '^Checkpoint ' | sed 's/^Checkpoint //; s/: .*//' | sort -u | head -6 | tr '\n' ';' | sed 's/;$//; s/;/; /g')
  # Estimated credit left: cloud build hours (lock taken to released, from GitHub) x CLOUD_RATE dollars per hour from .loop-budget.
  local mins=$(git log --reverse --format='%ct %s' origin/cloud-builder-lock 2>/dev/null | awk '/lock taken/{t=$1} /lock released/{if(t){m+=($1-t)/60; t=0}} END{print int(m)}')
  local money=""
  if [ -n "$CLOUD_RATE" ] && [ -n "$CLOUD_START" ]; then money=$(awk -v r="$CLOUD_RATE" -v s="$CLOUD_START" -v m="$mins" 'BEGIN{printf " About $%.0f of the cloud credit left (estimate, %.1f cloud hours so far).", s-r*m/60, m/60}'); fi
  say "cloud builder worked: ${items:-nothing finished yet}.$money"   # routine, log only (G's phone rule 7)
  say "cloud builder work seen ($last)"; }
# One summary push when the day's building ends: what shipped and what to check on the phone.
DAYSTART=$(git rev-parse master 2>/dev/null); RANTODAY=0
daydone(){ [ $RANTODAY -eq 1 ] || return; RANTODAY=0
  local shipped=$(git log --reverse --first-parent --format=%s "$DAYSTART"..master 2>/dev/null | grep -i '^Checkpoint' | sed 's/^Checkpoint //')
  local now=$(awk '/=== STOP HERE/{exit} /^- \[ \] [0-9]/{sub(/^- \[ \] /,""); print substr($0,1,60); exit}' PLAN.md)
  say "done for today. shipped: $(echo "$shipped" | tr '\n' ';') next: $now"   # the ready to test pushes and the 9 PM summary cover this (G's phone rule 7)
  DAYSTART=$(git rev-parse master 2>/dev/null); }
# Sharing the build with the cloud builder (G's waking hours, midnight to noon Guam time):
# before each run take the cloud's pushed work; after each run save and push gmini's work so the cloud can continue.
cloud_busy(){ local lk=$(git log -1 --format=%ct origin/cloud-builder-lock 2>/dev/null) lkm=$(git log -1 --format=%s origin/cloud-builder-lock 2>/dev/null)
  [ -n "$lk" ] && [ $(( $(date +%s) - lk )) -lt 10200 ] && ! echo "$lkm" | grep -qi released; }
# Bring gmini up to date with GitHub (the cloud builder's work), keeping gmini's own unsaved and unpushed work on top.
catch_up(){ local br=$(git branch --show-current); git fetch -q origin 2>>"$LOG"
  git rev-parse -q --verify "origin/$br" >/dev/null || return 0
  git merge-base --is-ancestor "origin/$br" HEAD && return 0          # nothing new on GitHub
  local st=""; [ -n "$(git status --porcelain)" ] && git stash -q -u 2>>"$LOG" && st=1
  if git merge-base --is-ancestor HEAD "origin/$br"; then git merge -q --ff-only "origin/$br" 2>>"$LOG"
  else git rebase -q "origin/$br" 2>>"$LOG" || { git rebase --abort 2>/dev/null; say "could not combine gmini's unpushed work with the cloud's, left as is"; ntfy stop "Updates are stuck" "The Mac mini and the cloud helper changed the same thing, so new work can't go out. Tell Claude in chat so it can sort it out."; }
  fi
  [ -n "$st" ] && { git stash pop -q 2>>"$LOG" || say "stash pop conflict, gmini's local edits are kept in git stash"; }
  [ "$(git branch --show-current)" = "$br" ] && git merge-base --is-ancestor master origin/master 2>/dev/null && git fetch -q origin master:master 2>/dev/null
  say "up to date with GitHub on $br ($(git rev-parse --short HEAD))"; return 0; }
sync_in(){ git fetch -q origin 2>>"$LOG"
  if cloud_busy; then say "cloud builder is active (lock), waiting"; return 1; fi
  catch_up; return 0; }
sync_out(){ local br=$(git branch --show-current); git fetch -q origin 2>>"$LOG"
  if cloud_busy; then say "cloud builder is active, gmini's work stays on gmini until it finishes"; return 0; fi
  catch_up
  if [ -n "$(git status --porcelain)" ]; then git add -A && git commit -q -m "WIP gmini: work in progress at the end of a build run (the next builder continues it) [skip ci]" 2>>"$LOG"; fi
  if git push -q origin "$br" 2>>"$LOG" && git push -q origin master 2>>"$LOG"; then say "pushed $br for the cloud builder ($(git rev-parse --short HEAD))"; else say "push to GitHub failed, will retry after the next run"; fi; }
LOOP_V=2
# Keep the phone watcher in step with .anygym-ntfy.sh (reinstalls it when it changed), so G never has to.
W=$(mktemp); sed -n '/^cat > "\$HOME\/bin\/anygym-notify.sh"/,/^__NOTIFY_EOF__/p' .anygym-ntfy.sh | sed '1d;$d' > "$W"
if [ -s "$W" ] && ! cmp -s "$W" "$HOME/bin/anygym-notify.sh"; then bash .anygym-ntfy.sh >/dev/null 2>&1; echo "=== phone watcher updated $(date) ===" >> "$LOG"; fi; rm -f "$W"
say "AnyGym loop started (budget mode)"
sync_out   # anything left from before this start goes to GitHub for the cloud builder
SELF_HASH=$(md5 -q run-overnight.sh 2>/dev/null)
n=0; FAST=0; WAITMSG=""
KICK=0; [ -f $STATE ] || KICK=1
while [ $n -lt 300 ]; do
  source ./$CFG
  cloudcheck
  # The script file changed since this loop started: reload it between runs (never during one).
  if [ -n "$SELF_HASH" ] && [ "$(md5 -q run-overnight.sh 2>/dev/null)" != "$SELF_HASH" ]; then sleep 5
    if zsh -n ./run-overnight.sh 2>>.loop-script.err; then say "loop script changed, reloading it"; exec zsh ./run-overnight.sh
    else SELF_HASH=$(md5 -q run-overnight.sh 2>/dev/null); say "loop script changed but does not parse, keeping the running one"; :; fi
  fi
  # Grok helper (G, Nov 17): live tests through Grok Bot, reviews and audits through the Grok Build CLI. Keep it running.
  dups=$(awk '/^- \[[ x!]\] /{t=$0; sub(/^- \[[ x!]\] /,"",t); split(t,a," "); print a[1]}' PLAN.md | sort | uniq -d | tr '\n' ' ')   # G rule 12
  if [ -n "$dups" ] && [ "$(cat .dup-ntfy 2>/dev/null)" != "$dups" ]; then echo "$dups" > .dup-ntfy; say "PLAN has duplicate item numbers: $dups"; fi   # log only: Claude renumbers (G's phone rule 7)
  lastreal=$(git log -1 --format=%ct --invert-grep --grep='^WIP' 2>/dev/null || echo 0)
  if [ ! -f .loop-pause ] && [ $(( $(date +%s) - ${lastreal:-0} )) -gt 43200 ] && [ $(( $(date +%s) - $(cat .noprog-ntfy 2>/dev/null || echo 0) )) -gt 43200 ]; then
    date +%s > .noprog-ntfy; say "stall watch: no real commit in 12 hours"
    ntfy stop "Nothing has been finished in 12 hours" "The overnight work is running but not getting anything done. Tell Claude in chat so it can find out why."
  fi
  if [ -f .codex-restart ]; then rm -f .codex-restart; tmux kill-session -t codex-helper 2>/dev/null; say "restarting the Codex helper (asked by Claude)"; sleep 2; fi
  if [ -f .codex-helper.sh ] && /bin/bash -n .codex-helper.sh 2>/dev/null && command -v tmux >/dev/null 2>&1 && command -v codex >/dev/null 2>&1 && ! tmux has-session -t codex-helper 2>/dev/null; then env -u TMUX tmux new-session -d -s codex-helper "bash $PWD/.codex-helper.sh" && say "started the Codex helper (tmux session codex-helper)"; fi
  if [ -f .grok-restart ]; then rm -f .grok-restart; tmux kill-session -t grok-helper 2>/dev/null; say "restarting the Grok helper (asked by Claude)"; sleep 2; fi
  for hs in .grok-helper.sh .codex-helper.sh; do   # never start a helper that does not parse in this Mac's own bash (Nov 19 crash loop)
    if [ -f "$hs" ] && ! /bin/bash -n "$hs" 2>/dev/null; then hh=$(md5 -q "$hs" 2>/dev/null)
      [ "$(cat ".broken-$hs" 2>/dev/null)" != "$hh" ] && { echo "$hh" > ".broken-$hs"; say "$hs has a syntax error, not starting it"; :; }
    else rm -f ".broken-$hs" 2>/dev/null; fi
  done
  if [ -f .grok-helper.sh ] && /bin/bash -n .grok-helper.sh 2>/dev/null && command -v tmux >/dev/null 2>&1 && { command -v grok >/dev/null 2>&1 || [ -x "$HOME/.grok/bin/grok" ]; } && ! tmux has-session -t grok-helper 2>/dev/null; then env -u TMUX tmux new-session -d -s grok-helper "bash $PWD/.grok-helper.sh 2>>$PWD/.grok-helper.err" && say "started the Grok helper (tmux session grok-helper)"; fi
  if ! command -v claude >/dev/null 2>&1; then { [ "$WAITMSG" != noclaude ] || [ $(( $(date +%s) - ${NOCLAUDE_AT:-0} )) -gt 43200 ]; } && { NOCLAUDE_AT=$(date +%s); say "claude command not found on PATH ($PATH), waiting"; ntfy stop "Claude can't start on the Mac mini" "Nothing is being worked on until this is fixed. Tell Claude in chat."; }; WAITMSG=noclaude; sleep 600; continue; fi
  if [ -f .loop-pause ]; then pu=$(grep -o 'until=[0-9]*' .loop-pause | head -1 | cut -d= -f2); if [ -n "$pu" ] && [ $(date +%s) -ge $pu ]; then mv .loop-pause .loop-pause.expired; say "pause expired, resuming"; fi; fi   # a pause can carry until=<epoch>
  if [ -f .loop-pause ] && [ "${IGNORE_GOV:-0}" = 1 ] && grep -q "usage governor" .loop-pause; then mv .loop-pause .loop-pause.gov-ignored; say "governor pause ignored: weekly reset is close (IGNORE_GOV)"; fi
  if [ -f .loop-pause ]; then [ "$WAITMSG" != pause ] && say "paused by .loop-pause"; WAITMSG=pause; sleep 300; continue; fi
  usedsec=$(used); weekleft=$(( WEEK_HOURS*3600 - usedsec ))
  if [ $weekleft -lt 900 ]; then [ "$WAITMSG" != week ] && say "weekly loop budget used ($WEEK_HOURS h), waiting for the Thursday 8 PM Guam time reset"; WAITMSG=week; daydone; sleep 900; continue; fi
  if [ $KICK -eq 1 ]; then limit=$(( KICKOFF_HOURS*3600 )); elif [ "${ALLDAY:-0}" = 1 ]; then limit=$(( ${RUN_MAX_HOURS:-6}*3600 )); elif in_window; then limit=$(window_left); else   # ALLDAY: no clock cutoff, a run lasts until usage or RUN_MAX_HOURS stops it
   
    [ "$WAITMSG" != window ] && say "outside the build window (from $START_HOUR:00 to $END_HOUR:00 Guam time), waiting. Used this week: $((usedsec/60)) of $((WEEK_HOURS*60)) min"; WAITMSG=window; daydone; sleep 600; continue; fi
  [ $limit -gt $weekleft ] && limit=$weekleft
  dayleft=$(( ${DAY_HOURS:-24}*3600 - $(usedday) ))
  if [ $KICK -eq 0 ] && [ $dayleft -lt 900 ]; then [ "$WAITMSG" != day ] && say "today's loop budget used ($DAY_HOURS h), waiting for tomorrow's window"; WAITMSG=day; daydone; sleep 900; continue; fi
  [ $limit -gt $dayleft ] && limit=$dayleft
  [ $limit -lt 900 ] && { sleep 600; continue; }
  if [ -f .usage-hold ] && [ "$(date +%s)" -ge "$(cat .usage-hold 2>/dev/null || echo 0)" ] 2>/dev/null; then mv .usage-hold .usage-hold.last; say "usage hold expired, checking live usage again"; fi   # G rule 11
  if [ -f .usage-hold ]; then hr=$(cat .usage-hold 2>/dev/null); if [ "$(date +%s)" -lt "${hr:-0}" ] 2>/dev/null; then [ "$WAITMSG" != uhold ] && hand "Claude hit its 5 hour window cap" && say "usage guard: holding until the 5 hour window resets at $(TZ=Pacific/Guam date -r ${hr} +%H:%M) (cap ${FIVE_STOP:-74}% so G never passes 83%)"; WAITMSG=uhold; sleep 120; continue; fi; mv .usage-hold .usage-hold.last; fi
  [ $(tap_age) -gt ${PROBE_EVERY:-300} ] && probe
  if ! tap_fresh; then [ "$WAITMSG" != stale ] && say "usage guard: no live usage reading (newest is $(( $(tap_age) / 60 )) min old), not starting a run until one arrives"; WAITMSG=stale; sleep 600; continue; fi   # G rule 5
  if tap_fresh; then hw=$(( $(week_allowed) - $(tapv week) ))   # Nov 22: a run needs room to do real work; starting at the edge just burns startup tokens
    if [ $hw -lt ${WEEK_START_GAP:-4} ]; then [ "$WAITMSG" != ugap ] && hand "Claude is near its weekly cap" && say "usage guard: ${hw}% of weekly room right now, waiting for ${WEEK_START_GAP:-4}% so a run can finish real work (85% by 4 hours before the reset, 15% kept for G)"; WAITMSG=ugap; sleep 1200; continue; fi
  fi
  why=$(over_limit); [ "$why" = five ] && hold_set; if [ "$why" = week ]; then [ "$WAITMSG" != uweek ] && hand "Claude hit its weekly cap" && say "usage guard: $(tapv week)% of the week used, pacing allows $(week_allowed)% by now (85% by 4 hours before the reset, 15% kept for G); Grok and Codex build meanwhile"; WAITMSG=uweek; sleep 1800; continue; fi
  if [ "$why" = five ]; then wr=$(tapv five_reset); [ "$WAITMSG" != ufive ] && hand "Claude hit its 5 hour window cap" && say "usage guard: $(tapv five)% of the 5 hour window used, waiting for its reset at $(TZ=Pacific/Guam date -r ${wr:-0} +%H:%M)"; WAITMSG=ufive; sleep 600; continue; fi
  REST=0   # Nov 22: no time of day rests; rule 5 above already refuses to start without a live usage reading
  sync_in || { sleep 600; continue; }
  WAITMSG=""; n=$((n+1)); RANTODAY=1
  say "run $n (up to $((limit/60)) min, used this week $((usedsec/60)) of $((WEEK_HOURS*60)) min, model $MODEL)"
  RUNLOG=$(mktemp); START=$(date +%s)
  if [ $n -eq 1 ] && ! grep -q "\[x\]" PLAN.md; then
    ( claude --model $MODEL --dangerously-skip-permissions ${=PLUG} --output-format stream-json --verbose -p "$(cat PROMPT.md)" 2>&1 | node .loop-tools/stream-tap.mjs .usage-tap ) > "$RUNLOG" 2>&1 &
  else
    ( claude --continue --model $MODEL --dangerously-skip-permissions ${=PLUG} --output-format stream-json --verbose -p "Continue as the orchestrator per PROMPT.md. Re-read PLAN.md and resume at the first unchecked item above the STOP line (if HEAD is a 'Handoff to cloud builder' work in progress commit, check that item's code against SPEC and finish it first). When everything above the STOP line is done, merged, pushed and live, print exactly ALL DONE." 2>&1 | node .loop-tools/stream-tap.mjs .usage-tap ) > "$RUNLOG" 2>&1 &
  fi
  pid=$!
  ( sleep $limit; echo "=== budget time is up, stopping this run $(date) ===" >> "$LOG"; pkill -TERM -P $pid 2>/dev/null; kill -TERM $pid 2>/dev/null; sleep 30; pkill -KILL -P $pid 2>/dev/null; kill -KILL $pid 2>/dev/null ) &
  wd=$!
  rm -f .usage-stop; ( usage_watch $pid ) &
  uw=$!
  W0=$(tapv week); ( run_check $pid $START "$W0" $n ) &   # G rule 9
  ck=$!
  wait $pid 2>/dev/null
  kill $wd $uw $ck 2>/dev/null; pkill -P $wd 2>/dev/null; pkill -P $uw 2>/dev/null; pkill -P $ck 2>/dev/null
  dur=$(( $(date +%s) - START ))
  echo "$(weekkey) $(tk +%F) $dur" >> $STATE
  KICK=0
  cat "$RUNLOG" >> "$LOG"
  sync_out
  if grep -qE "^[[:space:]]*ALL DONE[.]?[[:space:]]*$" "$RUNLOG"; then say "ALL DONE"; rm -f "$RUNLOG"; break; fi
  # Only a real stop: the run ended early (not by the budget timer) AND the limit message is at the very end of its output.
  # (Nov 15: a 5 hour limit hit hours earlier, then refilled by G's Fable reset, was still in the log and sent G a false push.)
  if [ $dur -lt $(( limit - 60 )) ] && tail -n 6 "$RUNLOG" | grep -qiE "usage limit|limit reached|rate limit|resets at|resets [0-9]|hit your"; then
    if tail -n 6 "$RUNLOG" | grep -qiE "fable.*limit|limit.*fable"; then wr=$(tapv week_reset); [ -z "$wr" ] || [ "$wr" -lt $(date +%s) ] && wr=$(( $(date +%s) + 86400 )); echo "$wr" > .fable-capped; ntfy daily "Fable is out of usage for the week" "Opus took over the work by itself until $(gtime $wr). Nothing for you to do."; say "Fable weekly limit hit, building on Opus until $(TZ=Pacific/Guam date -r $wr '+%a %H:%M')"; FAST=0; rm -f "$RUNLOG"; sleep 120; continue
    elif tail -n 6 "$RUNLOG" | grep -qiE "weekly limit|7-day limit|week.*limit" && [ "$(cat .weekly-ntfy 2>/dev/null)" != "$(tk +%F)" ]; then tk +%F > .weekly-ntfy; wr=$(tapv week_reset); ntfy pause "Claude is paused for its weekly limit" "It starts again $( [ -n "$wr" ] && gtime $wr || echo 'Thursday 8 PM' ). Codex keeps working in the meantime."; say "weekly all models limit hit, told G"; fi
    [ -f .five-override ] && { mv .five-override .five-override.used; hold_set; }
    FAST=0; say "run $n hit a usage limit, sleeping 30 min"; rm -f "$RUNLOG"; sleep 1800; continue
  fi
  rm -f "$RUNLOG"
  echo "$(date +%s) $dur" >> .run-durations; tail -n 20 .run-durations > .run-durations.t && mv .run-durations.t .run-durations
  # STALL WATCH (G, Nov 22 "you can't let this keep happening"): 3 short runs in a row means the guard is chopping runs before real work
  short_runs   # G rule 6
  if [ -f .usage-stop ] && [ -f .five-override ]; then mv .five-override .five-override.used; hold_set; fi
  if [ -f .usage-stop ]; then mv .usage-stop .usage-stop.last; say "run $n stopped by the usage guard, checking again in 10 min"; sleep 600; continue; fi
  if [ $dur -lt 60 ]; then FAST=$((FAST+1)); else FAST=0; fi
  if [ $FAST -ge 3 ]; then say "3 runs in a row failed in under a minute, stopping. Check the end of $LOG"; break; fi
  if [ -f .five-override ]; then mv .five-override .five-override.used; hold_set; say "one run exception done, holding again until the 5 hour window resets"; fi   # G: one run only, then pause
  /bin/bash "$HOME/bin/anygym-lane-stock.sh" >/dev/null 2>&1   # Dec 26: keep 3+ ready Codex jobs in .codex-lane (from grok-qa / jiffy-audit issues)
  say "run $n ended after $((dur/60)) min, next check in 2 min"; sleep 120
done
say "AnyGym loop finished"
