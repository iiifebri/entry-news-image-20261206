// Sunday 6 December 2026 — The Day in World News (make.fun news-image-20261206).
// Node 22, standard library only. No clock, no randomness, no network: this
// program copies the rendered entry.png beside it into the grader's output
// folder and reports whether the picture passes the gate (at most 1 MiB,
// at most 1024x1024 px, a genuine PNG or JPEG). The gate refuses a bad
// picture; this program never does — it always copies, then tells the truth.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

const root = dirname(fileURLToPath(import.meta.url));
const from = join(root, 'entry.png');
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const to = join(outDir, 'entry.png');

mkdirSync(outDir, { recursive: true });
copyFileSync(from, to);

const verdict = gateCheck(from);
if (verdict.length > 0) {
  console.error(`main.ts: ${to} copied, but the picture breaks the gate:`);
  for (const line of verdict) console.error(`  ${line}`);
} else {
  const size = statSync(from).size;
  console.log(`main.ts: entry.png (${size} bytes) copied to ${to}`);
}

// One line per broken gate limit, empty when the picture passes.
function gateCheck(path: string): string[] {
  const data = readFileSync(path);
  const faults: string[] = [];
  if (data.length > MAX_BYTES) faults.push(`size ${data.length.toLocaleString('en-US')} bytes exceeds the ${MAX_BYTES.toLocaleString('en-US')} byte limit`);
  const dims = inspectImage(data);
  if (dims === null) {
    faults.push('not a PNG or JPEG (first bytes match neither format)');
  } else if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    faults.push(`dimensions ${dims.width}x${dims.height} exceed ${MAX_SIDE}x${MAX_SIDE}`);
  }
  return faults;
}

// Width and height from the header: PNG IHDR, or the first JPEG frame header.
function inspectImage(data: Buffer): { width: number; height: number } | null {
  if (data.length >= 24 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && data.toString('ascii', 12, 16) === 'IHDR') {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  }
  if (data.length < 2 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  return jpegDimensions(data);
}

// Walk JPEG markers to the first frame (SOF) segment, which carries the size.
function jpegDimensions(data: Buffer): { width: number; height: number } | null {
  let at = 2;
  while (at + 9 <= data.length && data[at] === 0xff) {
    const marker = data[at + 1]!;
    if (marker === 0xff) { at += 1; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue; }
    if (marker === 0xd8) { at += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) };
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    at += 2 + data.readUInt16BE(at + 2);
  }
  return null;
}
