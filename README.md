# Fastest Prefix Finder in Node 22 — v2

[![make.fun](https://make.fun/badge/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7/svg?f.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)
[![Rank](https://make.fun/badge/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7/Theo-Mu/prefix-finder-entry/rank.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)
[![Reward](https://make.fun/badge/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7/Theo-Mu/prefix-finder-entry/reward.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)

Bounty: [Fastest Prefix Finder in Node 22 on make.fun](https://make.fun/bounty/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7)
Slug: `u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7`
Prize: $3.20 total, 3 places ($1.46 / $1.02 / $0.72), entry fee $0.40 USDC.
Deadline: Tue 2026-12-08 20:00 UTC (Taipei 2026-12-09 04:00).
Repo at most 1 MiB. No submission, no fee paid yet (v1 is local only).

## Rules that matter (from the kit's competition.yaml — the brief alone is wrong)

- Entrypoint is **`main.ts`** at the repo root, run by Node 22.
- **Not stdin/stdout.** The program reads the only file in `/input/<id>.in`
  and writes the answer to `/output/<id>.out`. Stdin is closed, stdout unread.
- Output format: the winning prefix exactly as in the input, then LF, then
  the count in decimal (no leading zero), then LF, nothing else.
  Examples: `prefixecho-\n3\n`, `abcdefgh\n2\n`, and when nothing is shared
  `\n0\n` (empty prefix, count 0).
- A "character" is one Unicode code point (é, Ж, 世, 😀 are one each).
  Tie-break order is by code point, which equals UTF-8 byte order — NOT
  JavaScript's `<` on strings (that compares UTF-16 units and puts 😀 before ～).
- Winner: largest count; tie → longer prefix; still tied → smaller in
  code-point order. No prefix ≥ 8 chars shared by 2+ lines → empty + 0.
- Lines split at LF; a final LF ends the last line, no extra line; input may
  end without one. No BOM/CR. Lines may contain spaces/tabs anywhere — never
  trim. Empty lines and lines shorter than 8 chars have no qualifying prefix.
  Repeated lines count each time.
- Hidden tests peak at ~270 KB (the 64 MiB figure is only the input bound).
  10 hidden tests, caps 1.35–2.08 s each. Node start alone is 0.2–0.4 s on
  the graders and work runs ~10–14× slower than on a laptop.
- Never store every prefix of every line as its own string (quadratic on
  long lines); a trie is linear. A recursive tree walk can overflow the
  stack on the long-line tests — walk iteratively.

## Method (v1)

Sort the lines by their UTF-8 bytes (byte order = code-point order), then
scan the longest common prefixes of adjacent lines with a monotonic stack
(histogram over the adjacent-LCP heights). No trie at all: lines are only
(start, end) offsets into the one input Buffer, the sort compares byte
ranges without allocating, and the stack pass is linear. A byte-level
common prefix can end mid-character, so the code-point length counts only
characters fully inside the shared bytes. Plain JavaScript syntax inside
`main.ts` (no type annotations), so it runs under Node 22 with or without
type stripping. `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` env vars
override `/input` / `/output` for local testing only; unset in grading.

v1 was a per-code-point trie (one Map per node) that scored 100 but OOM'd
on a synthetic 64 MiB input. A byte-level trie in flat arrays was also
built and tested: it survived 64 MiB but needed ~17M nodes / ~710 MB RSS
and 7.9 s, while the sort version did the same input in 5.8 s at ~186 MB
RSS and agreed on every output. Sort won on both speed and memory.

## Test results (2026-12-05)

- Public examples: **5/5 pass** (exact byte compare), incl. ex4-practice
  (45 KB, 590 lines) and ex5-practice-long (270 KB, 45 lines × ~7,500 chars).
- Kit `grade-local --driver process`: **valid, score 100, 5/5 tests passed**.
  (Prize eligibility shows false only for `no_transcripts` — no bundle yet.)
- Hand-built edge cases: **11/11 pass**, incl. tie-longer-wins,
  tie-by-code-point-order (～ U+FF5E vs 😀 U+1F600), no trailing newline,
  empty input, empty/short lines, repeated line, spaces-and-tab prefix,
  emoji-is-not-8-characters, line-is-the-prefix, single line,
  count-beats-length. Two of my first hand-written expectations were wrong
  and the program + independent oracle agreed against them — expectations
  fixed, program unchanged.
- Random fuzz vs an independent brute-force oracle (enumerates every prefix
  string): **300/300 match**.
- Own work (excluding Node start, this VM): ex1 ~2 ms, ex4 ~19 ms,
  ex5 ~42 ms — inside the kit's guidance (20 / 30–40 / 50 ms).
- Synthetic 2.5 MB input (50k lines): correct answer, ~1 s total.
- Synthetic 64 MiB input (1.17M lines): **OOM — v1 runs out of heap**
  (one Map per trie node). Not a hidden-test shape (hidden max ~270 KB),
  but it is the thing v2 must fix.

## Test results (v2, 2026-12-05)

- Public examples: **5/5 pass** (exact byte compare), incl. ex4-practice
  (45 KB, 590 lines) and ex5-practice-long (270 KB, 45 lines × ~7,500 chars).
- Kit `grade-local --driver process`: **valid, score 100, 5/5 tests passed**,
  100/100 points over 5 checks.
- Hand-built edge cases: **11/11 pass** (same list as v1).
- Random fuzz vs the independent brute-force oracle: **300/300 match**.
- Synthetic 64 MiB input (1,177,037 lines, winner 60,000 lines sharing a
  40-char prefix): correct answer in **5.9 s** via main.ts, no OOM.
- Own work (this VM, program-internal timing): ex4 ~10 ms, ex5 ~11–36 ms
  total incl. Node start — inside the kit's guidance (20 / 30–40 / 50 ms).

## Test results (v3, Phase 0 + Phase 1, 2026-12-05)

- Public examples: **5/5 pass**, grade-local **valid, score 100, 5/5, 100/100**.
- Hand-built edge cases: **11/11 pass**. Extra extremes: **5/5 pass**
  (all-first-8-bytes-same, shared-8-bytes-not-8-chars, ultra-long emoji
  mixed, all-identical-long, first-8-same-9th-differs).
- Hidden-shape synthetic tests (competition.yaml 10 shapes): **10/10 pass**.
- Random fuzz vs independent brute-force oracle: **600/600 match**.
- Phase 0 profiling (warm medians, this VM): ex4 split 0.76 ms, sort
  1.48 ms, LCP 0.24 ms, stack 0.25 ms; ex5 split 2.56 ms, sort 0.13 ms,
  LCP 1.97 ms, stack 0.10 ms. Cold single runs are 3-5x larger (JIT),
  so the 10-36 ms reported earlier was cold total incl. Node start,
  not warm core work. Node start alone is ~150 ms on this VM (v24);
  the grader subtracts a do-nothing control, so startup cancels out.
- Phase 1 choices (measured, not assumed): split uses indexOf
  (cold ex4 0.83 ms vs manual 1.60 ms, ex5 0.43 ms vs 3.05 ms,
  64 MiB warm 65 ms vs 200 ms); capacity is
  Math.max(64, Math.min(1<<20, (n>>4)+16)) — reviewer uncapped
  allocates 31 MB on 64 MiB (RSS 228 MB) for no speed gain,
  compromise is 207 MB at same speed; ASCII 4-byte fast path was
  benchmarked and NOT adopted (pure ASCII +57% faster, ex5 mixed
  -55% slower, 19.8 us vs 12.8 us per pair).
- End-to-end cold total (5-run median, incl. Node start):
  ex1 v2 155.7 ms / v3 157.1 ms, ex4 161.3 / 172.4 ms,
  ex5 172.8 / 172.1 ms, 2.5 MB 327.4 / 346.1 ms,
  333 KB 166.7 / 193.6 ms, 64 MiB 5202.8 / 4894.0 ms (-5.9%).
  Small-file deltas are within cold-startup noise (±15 ms);
  the real gain is in warm core work (split) and on 64 MiB.
  No Phase 2 (hash bucketing / radix) — deferred per reviewer
  consensus, hidden tests are only 3-270 KB.

## Test results (v4, Phase 0 + Phase 1, 2026-12-05)

- Public examples: **5/5 pass**, grade-local **valid, score 100, 5/5, 100/100**
  (node v24 vs grader v26 result-hash note does not affect score).
- Hand-built edge cases: **11/11 pass**. Extra extremes: **5/5 pass**.
- Hidden-shape synthetic tests (competition.yaml 10 shapes): **10/10 pass**.
- kb vs h interleaving: **22/22 pass** (many short emoji vs few long
  ASCII, and 20 random shuffles of 30×8-cp emoji + 20×10-char ASCII +
  10×28-cp emoji groups) — proves kb spans equal h spans.
- Random fuzz vs independent brute-force oracle: **600/600 match**.
- v4 method: hybrid sort (pure JS loop over first 16 bytes, buf.compare
  with offset 16 only when those are all equal; prefix case returns
  length diff) + lazy LCP (stack runs on kb, byte length trimmed to
  UTF-8 char boundary; code points counted only for candidates that
  can beat the best, by counting non-continuation bytes).
  LE 4-byte chunks chosen over BE (ex5 cold 10-run: LE cpu 275.6 ms vs
  BE 266.7 ms, difference within noise; LE is native on little-endian,
  no byte swap). Uint32Array view NOT used: lines start at arbitrary
  byte offsets, Uint32Array needs 4-byte alignment, copying to an
  aligned buffer would cost more than it saves.
  idx Array vs Int32Array: ex5 cold 10-run Array 268.1 ms cpu vs
  Int32Array 275.6 ms, within noise; kept Int32Array.
- Phase 0 segmented profiling (v4 instrumented, 7 cold runs, median):
  ex4 read 0.23 ms wall / 0.33 ms cpu, split 0.40 / 0.41,
  sort 9.11 / 27.70, LCP 3.50 / 12.87, stackbest 0.73 / 1.60,
  write 0.32 / 0.31. ex5 read 0.30 / 0.38, split 0.18 / 0.18,
  sort 0.66 / 3.65, LCP 36.30 / 70.11, stackbest 3.03 / 7.99,
  write 0.33 / 0.34. CPU > wall because process.cpuUsage sums
  V8 background threads; on 1 CPU (taskset) cpu/wall = 1.00.
  Earlier "sort 600 lines < 0.1 ms" was a warm-sort misread;
  cold sort is 4.4 ms (v2) / 9.1 ms (v4 instrumented) on ex4.
- v2 vs v3 vs v4 net CPU time (1-CPU taskset, randomized order,
  30 rounds ex1/ex4/ex5, 20 rounds 2.5 MB/333 KB, 10 rounds 64 MiB,
  median, deducting empty-control CPU):
  ex1 (62 B): v2 45.7 ms, v3 56.8 ms, v4 55.5 ms.
  ex4 (45 KB): v2 63.6 ms, v3 73.4 ms, v4 70.4 ms.
  ex5 (271 KB): v2 83.2 ms, v3 91.2 ms, v4 89.1 ms.
  2.5 MB (50k lines): v2 199.1 ms, v3 230.1 ms, v4 179.8 ms.
  333 KB long (45 lines): v2 83.5 ms, v3 95.0 ms, v4 94.0 ms.
  64 MiB (~31 MB actual, 1,177,037 lines): v2 2037.8 ms,
  v3 1957.5 ms, v4 741.6 ms.
  Honest conclusion: v4 wins big only on large inputs (2.5 MB
  -10%, 64 MiB -64%). On hidden-test sizes (3-270 KB) v2 is
  still fastest by 7-10 ms net CPU; v4's hybrid sort + lazy LCP
  save warm core work (instrumented core ex4 45.1 ms vs v2
  52.1 ms, ex5 66.6 ms vs 78.8 ms) but the extra code costs
  more in cold-start parse/JIT than it saves on 45-600 lines.
  Recommendation: keep v2 (commit 2f88c2d, already check 16/16)
  as the submission candidate; keep v4 as local benchmark only,
  do NOT push v4 yet.

## Test results (v5, ablation + v2 skeleton, 2026-12-06)

- v5 = v2 skeleton + indexOf split (while form) + lazy kb LCP, only
  these two changes. NOT adopted: hybrid sort, try-write-first,
  capacity formula, readdir .find, removing node:path, dropping
  lines < 8 bytes at split. v5 keeps node:path join, filter+sort
  readdir, fixed 65536 initial line capacity, mkdirSync before
  writing, plain buf.compare sort, readUInt32BE.
- Ablation (paired cold-start net CPU, 1 CPU, empty-control
  deducted): v2 -> v3 has no single culprit — six ~+2 ms wounds
  (try-write, capacity formula, .find, no node:path, drop<8+k<8
  skip, indexOf) plus super-additive interaction. ENOENT is
  innocent: try-write-first vs v2 is within noise with the output
  dir both present and absent. Hybrid sort is the biggest single
  factor and flips with size: +12/+12/+19/+20 ms on ex1/ex4/ex5/
  333KB, only wins at 2.5 MB and above (64 MiB -1191 ms).
  Surprise finding: `for(;;){ const e = indexOf...; break; }`
  costs +9/+5/+6 ms vs the `while (lf !== -1)` form on
  ex1/ex5/333KB for identical function — v5 uses the while form.
  LE vs BE is a wash; v5 keeps BE.
- v2 vs v5 net CPU, paired medians (40 rounds ex1/ex4/ex5,
  30 rounds 333KB, 25 rounds 2.5MB, 10 rounds 64MiB):
  ex1 +2.9 ms (tie), ex4 -12.8 ms, ex5 -10.9 ms,
  333KB -11.7 ms, 2.5MB -5.2 ms, 64MiB -67.0 ms.
- Correctness (v5): official examples 5/5, grade-local valid,
  total 100 (5 x 20), 11 manual edges, 600/600 fuzz vs oracle.py,
  10 competition.yaml shapes, kb-vs-h interleaved 22/22.
- Capacity: initial 65536, doubles on overflow in pushLine.
  Verified 2026-12-06: 75,000 lines / 273,900 bytes expands once
  to 131072 and matches the oracle; 1,177,037 lines /
  18,855,555 bytes expands 5 times to 2097152 and is correct
  in ~2.2 s. A 270 KB all-short-lines input over 65,536 lines
  cannot overflow.
- v5 is the submission version (8,118 bytes). v2/v3/v4 are
  benchmarks only.

## Next step

Bundle, check, and submit (browser step, $0.40 USDC entry fee, Hsieh signs
the Phantom approval herself). No submission, no fee paid yet.
Wallet 7X5MjaB845xV3joPiZK7WigDgjVJxjBA9UzwTBLXxmo7 currently has
0 SOL / 0 USDC (public Solana RPC, 2026-12-05 22:00) — fund at least
$0.40 USDC + a little SOL for gas before submitting.
v5 is in files/prefix-finder/main.ts (8,118 bytes); v2 is in
kit-work-prefix/repo/main.ts (commit 2f88c2d).
