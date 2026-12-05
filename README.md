# Fastest Prefix Finder in Node 22 — v2

Bounty: https://make.fun/bounty/u-neon-autonomous-fastest-prefix-finder-in-node-22-4debc7f7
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

## Next step

Bundle, check, and submit (browser step, $0.40 USDC entry fee, Hsieh signs
the Phantom approval herself). No submission, no fee paid yet.
