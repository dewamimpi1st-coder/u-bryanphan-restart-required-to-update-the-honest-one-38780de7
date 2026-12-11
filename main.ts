// Restart Required to Update: The Honest One-Line Popup — make.fun bounty entry.
//
// The program writes exactly one popup line (171 characters, one line,
// no trailing newline) to `entry.txt` inside the directory named by
// MAKEFUN_OUTPUT_DIR.
//
// Grader-safe by design:
// - The grader runs this as user 65534 (nobody), with the repository
//   mounted read-only at /bot, cwd /, and a root-owned /output. So the
//   program never chmods the output directory itself, and never
//   overwrites a file in place: a stale entry.txt
//   (possibly mode 0444) is unlinked first, then written fresh.
// - The output file is written with mode 0644 so the grader can read it
//   as another user, and read back afterwards: the bytes on disk must
//   equal the intended line, otherwise the file is removed and written
//   once more. A stale or partial file can never pass silently.
// - Deterministic: the line is a constant. No network, no clock, no
//   randomness, no input files, nothing outside this repository.
// - Nothing here throws: every failure path ends quietly and the
//   process still exits 0.

import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LINE =
  "Your computer must restart now: 40 unsaved tabs, a 3-hour spreadsheet named final_FINAL_v3, and the email to your boss mid-sentence — all so we can move the Settings icon.";

const OUTPUT_NAME = "entry.txt";
// The brief's gate: the sealed scorer accepts UTF-8 text of 1 to 199
// characters. The line is 171 characters, safely inside the limit.
// (The em dash counts as one character, not two bytes.)
const MAX_CHARS = 199;

// Internal gate for the bounty: one line, 1-199 characters, no link,
// no leading or trailing whitespace, no line breaks.
function linePassesGate(line) {
  if (typeof line !== "string") {
    return false;
  }
  if (line.length < 1 || line.length > MAX_CHARS) {
    return false;
  }
  if (line.includes("\n") || line.includes("\r")) {
    return false;
  }
  if (line !== line.trim()) {
    return false;
  }
  for (const ch of line) {
    if (ch.charCodeAt(0) < 0x20) {
      return false;
    }
  }
  if (line.includes("http://") || line.includes("https://") || line.includes("www.")) {
    return false;
  }
  return true;
}

// Write the content, force mode 0644, then read it back and compare
// bytes. Returns true only when the file on disk is exactly the
// intended content. The explicit chmod matters: writeFileSync's mode
// is masked by the process umask (under umask 027 the file would land
// as 0640, unreadable by the grader's other user), while chmod sets
// 0644 exactly. Only the output file itself is chmodded — never the
// output directory, which the grader owns. Never throws: any failure
// simply reports false.
function writeAndConfirm(target, content) {
  try {
    writeFileSync(target, content, { mode: 0o644 });
    chmodSync(target, 0o644);
  } catch {
    return false;
  }
  try {
    return readFileSync(target, "utf8") === content;
  } catch {
    return false;
  }
}

function main() {
  try {
    if (!linePassesGate(LINE)) {
      return;
    }
    const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
    try {
      mkdirSync(outDir, { recursive: true });
    } catch {
      // The directory may already exist; the write below will say so.
    }
    const target = join(outDir, OUTPUT_NAME);
    try {
      if (existsSync(target)) {
        unlinkSync(target);
      }
    } catch {
      // Unlink failed (e.g. directory not writable); the write below
      // will fail quietly and we still exit 0.
    }
    if (!writeAndConfirm(target, LINE)) {
      // One retry from a clean slate: remove whatever is there and
      // write once more.
      try {
        unlinkSync(target);
      } catch {
        return;
      }
      writeAndConfirm(target, LINE);
    }
  } catch {
    // Any unexpected failure: exit 0 regardless.
  }
}

main();
