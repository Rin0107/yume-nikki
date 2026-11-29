// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: アイコンは夜明け前の空の色の上に、小さな月か朝日。ホーム画面で文字なしでも分かる形。
// public/icons/icon-180.png・icon-192.png・icon-512.png を読んで、大きさと色を確かめる。
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { expect, test } from "vitest";

interface Image {
  width: number;
  height: number;
  px: (x: number, y: number) => [number, number, number];
}

/** 8bit・RGB か RGBA・インターレースなしの PNG を読む (それ以外は止まる)。 */
function readPng(path: string): Image {
  const b = readFileSync(path);
  expect(b.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  let off = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Buffer[] = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    const type = b.toString("ascii", off + 4, off + 8);
    const data = b.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      expect(data[8], "8bit").toBe(8);
      expect([2, 6], "RGB か RGBA").toContain(data[9]);
      expect(data[12], "インターレースなし").toBe(0);
      channels = data[9] === 6 ? 4 : 3;
    }
    if (type === "IDAT") idat.push(data);
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)] as number;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x] as number;
      const a = x >= channels ? (out[y * stride + x - channels] as number) : 0;
      const up = y > 0 ? (out[(y - 1) * stride + x] as number) : 0;
      const c = x >= channels && y > 0 ? (out[(y - 1) * stride + x - channels] as number) : 0;
      const p = a + up - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - up);
      const pc = Math.abs(p - c);
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      const pred = [0, a, up, (a + up) >> 1, paeth][f] as number;
      out[y * stride + x] = (v + pred) & 0xff;
    }
  }
  return {
    width,
    height,
    px: (x, y) => {
      const i = y * stride + x * channels;
      return [out[i] as number, out[i + 1] as number, out[i + 2] as number];
    },
  };
}

const light = ([r, g, b]: [number, number, number]) => (r + g + b) / 3;

for (const [file, size] of [
  ["icon-180.png", 180],
  ["icon-192.png", 192],
  ["icon-512.png", 512],
] as const) {
  test(`AC-1: ${file} は ${size}×${size}。上は夜の暗い藍、下 (地平) は夜明けの暖かい色`, () => {
    const img = readPng(`public/icons/${file}`);
    expect([img.width, img.height]).toEqual([size, size]);
    const e = size - 1;
    for (const [x, y] of [
      [0, 0],
      [e, 0],
    ] as const) {
      const [r, g, b] = img.px(x, y);
      expect(b, `${x},${y} は青みがある`).toBeGreaterThan(r);
      expect(light([r, g, b]), `${x},${y} は暗い`).toBeLessThan(60);
    }
    for (const [x, y] of [
      [0, e],
      [e, e],
    ] as const)
      expect(light(img.px(x, y)), `${x},${y} は明るすぎない`).toBeLessThan(200);
    const top = img.px(size >> 1, 2);
    const bottom = img.px(size >> 1, e - 2);
    expect(top).not.toEqual(bottom);
    expect(light(top), "上は暗い").toBeLessThan(60);
    expect(top[2], "上は青み").toBeGreaterThan(top[0]);
    expect(bottom[0], "下は赤み (夜明け)").toBeGreaterThan(bottom[2]);
  });

  test(`AC-2: ${file} の中ほどに、明るい月か朝日 (まわりより 80 以上明るい点) がある`, () => {
    const img = readPng(`public/icons/${file}`);
    const corner = light(img.px(0, 0));
    let brightest = 0;
    for (let y = Math.floor(size * 0.2); y < size * 0.8; y += 2)
      for (let x = Math.floor(size * 0.2); x < size * 0.8; x += 2)
        brightest = Math.max(brightest, light(img.px(x, y)));
    expect(brightest - corner).toBeGreaterThanOrEqual(80);
  });
}
