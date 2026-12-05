#!/bin/bash
# cleanup.sh [--dry-run]: daily at 4:00 (launchd). Removes only: (1) /tmp/anygym-logs past the rotation
# rule (each job keeps its newest 20 logs and anything under 7 days; the folder is capped at 500 MB);
# (2) /tmp/*.log older than 7 days with a known AnyGym test-log name; (3) Playwright test-results/ and
# playwright-report/ folders older than 3 days in the repo and its ~/projects/anygym-* worktrees; (4) (G, Nov 30)
# AnyGym worktrees untouched for 48 h whose HEAD is on a branch and that have no tracked changes, with plain
# `git worktree remove` (never --force: git refuses one with untracked files, and it is kept), then a prune.
# Never removes the main repo, the Grok, Codex and ship worktrees, anything on a RUNgeo branch, or a worktree
# a process is using; never deletes a branch. Never touches src, .git, node_modules, .loop-tools or
# ~/anygym-handoff.md. Logs what it frees to ~/.config/anygym/cleanup.log; alerts under 50 GB free.
# Always try --dry-run first. npm: npm run tools:cleanup
set -euo pipefail
. "$(dirname "$0")/lib/common.sh"
for a in "$@"; do [ "$a" = "--dry-run" ] || { echo "cleanup.sh: unknown option $a" >&2; exit 2; }; done
[ -n "$DRY" ] || lock_take cleanup 600
T0=$(date +%s); n=0; kb=0
[ -n "$DRY" ] && LOG=/dev/null || LOG=$(logfile cleanup)
gone() { # PATH: remove one allowed path (or say it would), refusing anything protected
  case "$1" in */src|*/src/*|*/.git|*/.git/*|*/node_modules*|*/.loop-tools*|"$HOME/anygym-handoff.md"|""|/) echo "refused (protected): $1" | tee -a "$LOG"; return 0;; esac
  local s; s=$(du -sk "$1" 2>/dev/null | awk '{print $1}'); n=$((n+1)); kb=$((kb + ${s:-0}))
  if [ -n "$DRY" ]; then echo "dry-run: would remove $1 (${s:-0} KB)"; else rm -rf -- "$1" && echo "removed $1 (${s:-0} KB)" >> "$LOG"; fi; }
# 1) rotation inside /tmp/anygym-logs
if [ -d "$LOGROOT" ]; then
  for d in "$LOGROOT"/*/; do [ -d "$d" ] || continue
    ls -1t "$d" 2>/dev/null | grep -E '^[0-9]{8}-[0-9]{6}\.log$' | tail -n +21 | while read -r f; do
      [ -n "$(find "$d$f" -mtime +7 2>/dev/null)" ] && echo "$d$f"; done
  done > "${TMPDIR:-/tmp}/anygym-cleanup.$$" || true
  while read -r f; do gone "$f"; done < "${TMPDIR:-/tmp}/anygym-cleanup.$$"; rm -f "${TMPDIR:-/tmp}/anygym-cleanup.$$"
  cap=$(( ${CLEANUP_CAP_MB:-500} * 1024 )); tot=$(du -sk "$LOGROOT" | awk '{print $1}')
  if [ "$tot" -gt "$cap" ]; then # oldest first until under the cap, never the newest log of a job
    find "$LOGROOT" -type f -name '[0-9]*-[0-9]*.log' -print0 | xargs -0 ls -1tr 2>/dev/null | while read -r f; do
      [ "$tot" -le "$cap" ] && break; [ "$(ls -1t "$(dirname "$f")" | head -1)" = "$(basename "$f")" ] && continue
      s=$(du -sk "$f" | awk '{print $1}'); tot=$((tot - s)); echo "$f"; done > "${TMPDIR:-/tmp}/anygym-cap.$$" || true
    while read -r f; do gone "$f"; done < "${TMPDIR:-/tmp}/anygym-cap.$$"; rm -f "${TMPDIR:-/tmp}/anygym-cap.$$"
  fi
fi
# 2) old AnyGym test logs in /tmp (our own files only)
for f in /tmp/anygym-*.log /tmp/ship-*.log /tmp/q[0-9]*-*.log /tmp/pw-*.log /tmp/vitest-*.log /tmp/codex-*.log; do
  [ -f "$f" ] && [ -O "$f" ] && [ -n "$(find "$f" -mtime +7 2>/dev/null)" ] && gone "$f"; done
# 3) old Playwright output folders
for w in "$REPO" "$HOME"/projects/anygym-*; do for p in test-results playwright-report; do
  [ -d "$w/$p" ] || continue; git -C "$w" ls-files --error-unmatch "$p" >/dev/null 2>&1 && continue
  [ -n "$(find "$w/$p" -maxdepth 0 -mtime +3 2>/dev/null)" ] && gone "$w/$p"; done; done
# 4) old AnyGym worktrees (G, Nov 30): plain git worktree remove, only when all of the rules hold
KEEPWT="$REPO $HOME/projects/anygym-grok $HOME/projects/anygym-codex $HOME/projects/anygym-codex-build $HOME/projects/anygym-codex-build2 $HOME/projects/anygym-ship-base $HOME/projects/anygym-ship-mw ${CLEANUP_KEEP:-}"   # CLEANUP_KEEP in local.env: more paths G keeps
OPEN=$(tmo 60 lsof -n -F n 2>/dev/null | sed -n 's/^n//p' | sort -u || true); wt=0
for w in $(git -C "$REPO" worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p'); do
  case " $KEEPWT " in *" $w "*) continue;; esac
  case "$w" in "$HOME"/projects/anygym-*|/private/tmp/w*|/tmp/w*) ;; *) continue;; esac
  [ -d "$w" ] || continue; why=""
  br=$(git -C "$w" branch --show-current 2>/dev/null || true); head=$(git -C "$w" rev-parse HEAD 2>/dev/null || true)
  case "$br$w" in *RUNgeo*) why="RUNgeo";; esac
  [ -z "$why" ] && git -C "$REPO" for-each-ref --format='%(objectname)' 'refs/heads/*RUNgeo*' 2>/dev/null | grep -qx "$head" && why="at a RUNgeo branch tip"
  [ -z "$why" ] && [ -n "$(find "$w" -path "$w/node_modules" -prune -o -mmin -2880 -print 2>/dev/null | head -1)" ] && why="changed in the last 48 h"
  [ -z "$why" ] && [ -z "$(git -C "$REPO" branch -a --contains "$head" 2>/dev/null)" ] && why="HEAD is on no branch"
  [ -z "$why" ] && [ -n "$(git -C "$w" status --porcelain --untracked-files=no 2>/dev/null)" ] && why="tracked changes"
  [ -z "$why" ] && printf '%s\n' "$OPEN" | grep -q "^$w\(/\|$\)" && why="in use"
  if [ -n "$why" ]; then echo "kept worktree $w ($why)" >> "$LOG"; [ -n "$DRY" ] && echo "dry-run: keep $w ($why)"; continue; fi
  s=$(du -sk "$w" 2>/dev/null | awk '{print $1}')
  if [ -n "$DRY" ]; then echo "dry-run: would git worktree remove $w ($((${s:-0} / 1048576)) GB)"; n=$((n+1)); kb=$((kb + ${s:-0})); wt=$((wt+1)); continue; fi
  if tmo 300 git -C "$REPO" worktree remove "$w" >> "$LOG" 2>&1; then echo "removed worktree $w (${s:-0} KB)" >> "$LOG"; n=$((n+1)); kb=$((kb + ${s:-0})); wt=$((wt+1))
  else echo "kept worktree $w (git refused: untracked files)" >> "$LOG"; fi
done
[ -n "$DRY" ] || tmo 60 git -C "$REPO" worktree prune >> "$LOG" 2>&1 || true
msg="$( [ -n "$DRY" ] && echo 'would remove' || echo removed) $n item(s) ($wt worktrees), $((kb / 1024)) MB"
if [ -n "$DRY" ]; then echo "dry-run: cleanup $msg; would write heartbeats/cleanup.json"; exit 0; fi
free=$(df -g / | awk 'NR==2{print $4}'); echo "$(date '+%F %T') $msg; $free GB free" >> "$ANYGYM_CONF/cleanup.log"
[ "${free:-0}" -lt 50 ] && bash "$SCRIPTS/lib/alert.sh" disk-under-50 pause "Mac mini disk under 50 GB" "Only $free GB free after the nightly cleanup. Old AnyGym worktrees with uncommitted edits may need a look (list in ~/.config/anygym/cleanup.log)." >/dev/null 2>&1 || true
heartbeat cleanup ok "$T0" "$msg, $free GB free"
echo "cleanup: $msg in $(( $(date +%s) - T0 )) s"; tail -n 8 "$LOG" | sed 's/^/  /'
echo "LOG $LOG"
