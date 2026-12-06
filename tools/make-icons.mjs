// 홈 화면 설치 아이콘 PNG를 만든다 (패키지 없이). 파란 바탕에 김이 나는 흰 밥그릇.
// 사용: node tools/make-icons.mjs → docs/icons/*.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x21, 0x40, 0x9a];
const WHITE = [0xff, 0xff, 0xff];
const STEAM = [0xc9, 0xd6, 0xff];

/** u, v: 안전 영역 안의 0~1 좌표. 칠할 색 또는 null(바탕) */
function paint(u, v) {
  // 밥그릇: 윗변이 평평한 반원 + 받침
  const dx = u - 0.5, dy = v - 0.5;
  if (v >= 0.5 && dx * dx + dy * dy <= 0.36 * 0.36) return WHITE;
  if (v >= 0.84 && v <= 0.9 && Math.abs(dx) <= 0.13) return WHITE;
  // 밥: 그릇 위로 솟은 낮은 반원
  const ry = (v - 0.5) / 0.1, rx = dx / 0.3;
  if (v < 0.5 && rx * rx + ry * ry <= 1) return WHITE;
  // 김 세 줄: 물결
  for (const x0 of [0.36, 0.5, 0.64]) {
    const x = x0 + 0.025 * Math.sin((v - 0.1) * 22);
    if (v >= 0.1 && v <= 0.34 && Math.abs(u - x) <= 0.022) return STEAM;
  }
  return null;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

/** round: 모서리 둥글게(일반 아이콘), safe: 그림이 들어갈 가운데 비율(마스크 아이콘은 가운데 80%만 보임) */
function icon(size, { round, safe }) {
  const SS = 4; // 4×4 표본으로 가장자리를 부드럽게
  const px = Buffer.alloc(size * (size * 4 + 1));
  const r = round ? size * 0.2 : 0;
  const o = (size - size * safe) / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let sy = 0; sy < SS; sy += 1) for (let sx = 0; sx < SS; sx += 1) {
        const fx = x + (sx + 0.5) / SS, fy = y + (sy + 0.5) / SS;
        const cx = Math.max(r - fx, 0, fx - (size - r)), cy = Math.max(r - fy, 0, fy - (size - r));
        if (cx * cx + cy * cy > r * r) continue;
        const c = paint((fx - o) / (size * safe), (fy - o) / (size * safe)) ?? BG;
        R += c[0]; G += c[1]; B += c[2]; A += 255;
      }
      const n = SS * SS, at = y * (size * 4 + 1) + 1 + x * 4;
      px.set(A ? [Math.round(R * 255 / A), Math.round(G * 255 / A), Math.round(B * 255 / A), Math.round(A / n)] : [0, 0, 0, 0], at);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8); // 8비트 RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(px)), chunk('IEND', Buffer.alloc(0))]);
}

const dir = new URL('../docs/icons/', import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('icon-192.png', dir), icon(192, { round: true, safe: 0.8 }));
writeFileSync(new URL('icon-512.png', dir), icon(512, { round: true, safe: 0.8 }));
writeFileSync(new URL('maskable-512.png', dir), icon(512, { round: false, safe: 0.62 }));
writeFileSync(new URL('apple-touch-icon.png', dir), icon(180, { round: false, safe: 0.72 })); // iOS가 모서리를 깎는다
console.log('docs/icons: icon-192, icon-512, maskable-512, apple-touch-icon');
