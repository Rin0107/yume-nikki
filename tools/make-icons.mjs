// ホーム画面のアイコンを作る: 夜明け前の空のグラデーションと三日月。
// 依存なし (node:zlib と node:fs だけ)。使い方: node tools/make-icons.mjs
import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { deflateSync } from "node:zlib";

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** n×n の RGB (rgb は長さ n*n*3) を 8bit・カラー型 2・インターレースなしの PNG にする */
export function encodePng(n, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0);
  ihdr.writeUInt32BE(n, 4);
  ihdr[8] = 8; // 8bit
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0; // インターレースなし
  const stride = n * 3;
  const raw = Buffer.alloc((stride + 1) * n);
  for (let y = 0; y < n; y++) {
    raw[y * (stride + 1)] = 0; // フィルター 0
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** 縦の位置 t (0〜n−1 の画素の行) の空の色 */
function skyColor(y, n) {
  const stops = [
    [0, hex("#11131F")],
    [0.55 * n, hex("#262946")],
    [0.8 * n, hex("#9A6577")],
    [n - 1, hex("#D9906F")],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [y0, c0] = stops[i - 1];
    const [y1, c1] = stops[i];
    if (y <= y1) {
      const t = (y - y0) / (y1 - y0);
      return c0.map((v, k) => v + (c1[k] - v) * t);
    }
  }
  return stops[stops.length - 1][1];
}

/** 円の中にどれだけ入っているか (ふちを 1px ぼかす)。0〜1 */
function inside(x, y, cx, cy, r) {
  const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
  return Math.min(1, Math.max(0, r - d + 0.5));
}

/** n×n の絵 (RGB) */
export function drawIcon(n) {
  const moon = hex("#FFF4EC");
  const rgb = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++) {
    const sky = skyColor(y, n);
    for (let x = 0; x < n; x++) {
      const a = inside(x, y, 0.5 * n, 0.42 * n, 0.2 * n) * (1 - inside(x, y, 0.58 * n, 0.36 * n, 0.18 * n));
      const i = (y * n + x) * 3;
      for (let k = 0; k < 3; k++) rgb[i + k] = Math.round(sky[k] + (moon[k] - sky[k]) * a);
    }
  }
  return rgb;
}

for (const n of [180, 192, 512]) {
  writeFileSync(
    fileURLToPath(new URL(`../public/icons/icon-${n}.png`, import.meta.url)),
    encodePng(n, drawIcon(n)),
  );
}
