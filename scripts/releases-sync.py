#!/usr/bin/env python3
"""Keep RELEASES.md in step with the checkpoints on master (G, Dec 15).

Every "Checkpoint ..." merge on origin/master since Nov 28 2026 must be named in RELEASES.md.
- A line that cites a session-branch commit contained in exactly that checkpoint gets
  ", live in checkpoint <hash>" added inside its brackets.
- A checkpoint with no line at all gets a new line built from its commit subject.
Run: python3 scripts/releases-sync.py          (prints what it would change)
     python3 scripts/releases-sync.py --write  (changes RELEASES.md)
Exit code 1 when something is missing and --write was not given (usable as a check).
"""
import re, subprocess, sys

def git(*a):
    return subprocess.run(['git', *a], capture_output=True, text=True).stdout.strip()

def inside(h, c):
    return subprocess.run(['git', 'merge-base', '--is-ancestor', h, c]).returncode == 0

def main():
    write = '--write' in sys.argv
    lines = open('RELEASES.md').read().split('\n')
    log = git('log', 'origin/master', '--first-parent', '--since=2026-11-28', '--format=%h|%ad|%s', '--date=short').split('\n')
    cps = [l.split('|', 2) for l in log if l.split('|', 2)[2].startswith('Checkpoint')]
    cps.reverse()  # oldest first
    text = '\n'.join(lines)
    changed = 0
    prev = None
    for h, day, subj in cps:
        if h[:7] in text:
            prev = h
            continue
        hit = None
        for i, l in enumerate(lines):
            m = re.match(r'^\d{4}-\d\d-\d\d: .*\((?:checkpoint of )?([0-9a-f]{7,8})\)\s*$', l)
            if not m:
                continue
            c = m.group(1)
            if git('cat-file', '-t', c) == 'commit' and inside(c, h) and not (prev and inside(c, prev)):
                hit = i
                lines[i] = re.sub(r'\(((?:checkpoint of )?[0-9a-f]{7,8})\)\s*$', r'(\1, live in checkpoint %s)' % h, l)
        if hit is None:
            new = '%s: %s (%s)' % (day, subj.replace('Checkpoint ', '', 1), h)
            at = next((i for i, l in enumerate(lines) if re.match(r'^\d{4}-\d\d-\d\d: ', l) and l[:10] <= day), len(lines))
            lines.insert(at, new)
        print(('annotated' if hit is not None else 'added') + ': ' + h + ' ' + subj[:80])
        changed += 1
        text = '\n'.join(lines)
        prev = h
    if changed and write:
        open('RELEASES.md', 'w').write('\n'.join(lines))
    print('%d checkpoint(s) %s' % (changed, 'written' if write else 'missing' if changed else 'missing: none'))
    return 1 if changed and not write else 0

if __name__ == '__main__':
    sys.exit(main())
