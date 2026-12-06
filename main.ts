// Fastest Prefix Finder in Node 22 — v5.
//
// Idea: sort the lines by UTF-8 bytes, then look at the longest common
// prefix of each adjacent pair in that order. UTF-8 byte order is
// code-point order, so all lines sharing a prefix sit in one block,
// and every shared prefix is a prefix of some adjacent pair's common
// prefix. A monotonic stack gives, for each adjacent pair, the widest
// block whose pairs all share at least that much, and the best block
// wins by line count, then prefix length in code points, then the
// smaller prefix.
//
// What v5 keeps from v2 (the ablation showed every other Phase-1
// change costs a few ms on graded-size inputs, and the costs add up):
// the node:path join, filter+sort readdir, fixed 65536 line capacity,
// mkdirSync before writing, no line dropping at split time, and the
// plain buf.compare sort comparator. The hybrid sort comparator is
// deliberately NOT used: paired cold-start runs show it costs
// +12/+12/+19/+20 ms on ex1/ex4/ex5/333KB and only pays off at
// 2.5MB and above, while the graded inputs are 3-270KB.
// readUInt32BE is kept too: LE vs BE measured as a wash on every case.
//
// What v5 takes over v2, both with a proven paired win on ex1/ex4/ex5:
// - Split with buf.indexOf(10, s) instead of a manual byte loop
//   (paired -15 ms on ex5, -12 ms on 333KB). The loop MUST stay in
//   the while form with the indexOf result carried in one variable:
//   rewriting it as for(;;) with a const inside the body and two
//   breaks cost +9/+5/+6 ms on ex1/ex5/333KB in a single-factor
//   swap test, for no functional difference. Do not "clean it up".
// - Lazy code-point handling: the stack runs on kb, the shared byte
//   count trimmed to a complete UTF-8 character boundary, and code
//   points are counted only for the few candidates that can actually
//   beat the current best (paired -7 ms on ex5, -4 ms on ex4/333KB).
//   A shared prefix needs 8 code points, hence at least 8 bytes, so
//   k < 8 can never qualify and is skipped outright.
//
// Measured, paired cold-start medians vs v2 (40 rounds ex1/ex4/ex5,
// 30 rounds 333KB, 25 rounds 2.5MB, 10 rounds 64MiB, 1 CPU, net of
// the empty-control): ex1 +2.9 (tie), ex4 -12.8, ex5 -10.9,
// 333KB -11.7, 2.5MB -5.2, 64MiB -67.0. v5 is the submission version;
// v4 is faster only at 2.5MB+ (hybrid sort), where it loses on every
// graded-size input instead.
//
// Contract (competition.yaml): entrypoint is main.ts at the repo root,
// run by Node 22. The program reads the only file in /input/<id>.in
// and writes its answer to /output/<id>.out. Stdin is closed, stdout
// is not read. MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR override the
// directories for local testing only. The answer is the winning prefix
// exactly as it appears, then LF, then the count in decimal, then LF,
// and nothing else; when nothing is shared it is an empty line and 0.
// A character is one Unicode code point; order is by code point,
// which is UTF-8 byte order.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const inFiles = readdirSync(INPUT_DIR).filter((f) => f.endsWith('.in')).sort();
if (inFiles.length === 0) throw new Error(`no .in file in ${INPUT_DIR}`);
const id = inFiles[0].slice(0, -3);
const buf = readFileSync(join(INPUT_DIR, inFiles[0]));
const n = buf.length;

// Split into lines at LF (byte 10) with indexOf. A final LF ends the
// last line and starts no other; the input may end without one. Lines
// are kept as [start, end) offsets into buf, never copied.
let capL = 1 << 16;
let starts = new Int32Array(capL);
let ends = new Int32Array(capL);
let nl = 0;
function pushLine(a, b) {
  if (nl >= capL) {
    const nc = capL * 2;
    const ns = new Int32Array(nc); ns.set(starts); starts = ns;
    const ne = new Int32Array(nc); ne.set(ends); ends = ne;
    capL = nc;
  }
  starts[nl] = a; ends[nl] = b; nl++;
}
let s = 0;
let lf = buf.indexOf(10, s);
while (lf !== -1) { pushLine(s, lf); s = lf + 1; lf = buf.indexOf(10, s); }
if (s < n) pushLine(s, n);

let answer;
if (nl < 2) {
  answer = Buffer.from('\n0\n');
} else {
  // Sort the line indices by their bytes. Buffer.compare on ranges
  // allocates nothing, and UTF-8 byte order is code-point order.
  const idx = new Int32Array(nl);
  for (let i = 0; i < nl; i++) idx[i] = i;
  idx.sort((a, b) => buf.compare(buf, starts[b], ends[b], starts[a], ends[a]));

  // For each adjacent pair in sorted order, kb[i]: the shared byte
  // count trimmed back to a complete UTF-8 character boundary. A
  // byte-level common prefix can end mid-character (two lines sharing
  // only a lead byte share no character there), so kb counts only
  // bytes up to the last complete character. k < 8 can never hold 8
  // code points, so it is skipped before any UTF-8 work.
  const m = nl - 1;
  const kb = new Int32Array(m);
  for (let i = 0; i < m; i++) {
    const a = idx[i], b = idx[i + 1];
    const aS = starts[a], aE = ends[a], bS = starts[b], bE = ends[b];
    const max = Math.min(aE - aS, bE - bS);
    let k = 0;
    while (k + 4 <= max) {
      if (buf.readUInt32BE(aS + k) !== buf.readUInt32BE(bS + k)) break;
      k += 4;
    }
    while (k < max && buf[aS + k] === buf[bS + k]) k++;
    if (k < 8) continue;
    if (k < aE - aS && (buf[aS + k] & 0xC0) === 0x80) {
      let j = k - 1;
      while (j >= 0 && (buf[aS + j] & 0xC0) === 0x80) j--;
      k = j;
    }
    kb[i] = k;
  }

  // Monotonic stack on kb: for each bar i, the maximal span of
  // adjacent pairs whose shared prefix is at least kb[i] bytes long.
  // That span holds right[i] - left[i] lines, all sharing the first
  // kb[i] bytes. kb and the code-point heights give the same spans,
  // because in one block a shorter prefix is always a prefix of a
  // longer one. A winning prefix shorter than every adjacent LCP in
  // its block is still covered: the block's minimum adjacent LCP is
  // at least that long, and the bar attaining that minimum spans the
  // whole block (or a wider one sharing an even longer prefix, which
  // would beat it).
  const left = new Int32Array(m);
  const right = new Int32Array(m);
  const st = new Int32Array(m);
  let top = 0;
  for (let i = 0; i < m; i++) {
    while (top > 0 && kb[st[top - 1]] >= kb[i]) top--;
    left[i] = top > 0 ? st[top - 1] : -1;
    st[top++] = i;
  }
  top = 0;
  for (let i = m - 1; i >= 0; i--) {
    while (top > 0 && kb[st[top - 1]] >= kb[i]) top--;
    right[i] = top > 0 ? st[top - 1] : m;
    st[top++] = i;
  }

  // Best candidate: most lines; tie, longer prefix in code points;
  // tie, smaller prefix in code-point order (byte order). bestLen
  // stores code points, not bytes: cp <= kb, so a candidate whose
  // kb is below bestLen can never beat it on length at equal count.
  // Code points are counted only for candidates that can actually
  // win, by counting bytes that are not UTF-8 continuation bytes.
  let bestCount = 0, bestLen = 0, bestS = -1, bestE = -1;
  for (let i = 0; i < m; i++) {
    const kbi = kb[i];
    if (kbi < 8) continue;
    const count = right[i] - left[i];
    if (count < 2) continue;
    if (count < bestCount) continue;
    if (count === bestCount && kbi < bestLen) continue;
    const ps = starts[idx[i]], pe = ps + kbi;
    let cp = 0;
    for (let j = ps; j < pe; j++) {
      if ((buf[j] & 0xC0) !== 0x80) cp++;
    }
    if (cp < 8) continue;
    if (count > bestCount || (count === bestCount && cp > bestLen)) {
      bestCount = count; bestLen = cp; bestS = ps; bestE = pe;
    } else if (count === bestCount && cp === bestLen && bestS !== -1) {
      if (Buffer.compare(buf.subarray(bestS, bestE), buf.subarray(ps, pe)) > 0) {
        bestS = ps; bestE = pe;
      }
    }
  }

  answer = bestCount === 0
    ? Buffer.from('\n0\n')
    : Buffer.concat([buf.subarray(bestS, bestE), Buffer.from(`\n${bestCount}\n`)]);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, `${id}.out`), answer);
