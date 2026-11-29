# Review of 39 Codex builds marked NEW (Claude, Nov 30)

Code reading only. Approved 11 (merged into s4-run, tests only), fix first 5, rejected 22, full review needed 1 (RUNgeoS0). Each report's first line carries its verdict.

Pattern for whoever tunes the job generator: 22 of 39 were near duplicates. Twelve cover jobs wrote the same three unit test files, eight week jobs wrote the same "worked lately" spec, four repeated the paused run location flow that was already on s4-run, three more re-tested Quick history titles. A job should be given the list of spec files that already exist for its flow, and the generator should not hand the same flow to two jobs in one day.

Open point on RUNgeoS0: it removes the denied permission test without a replacement.
