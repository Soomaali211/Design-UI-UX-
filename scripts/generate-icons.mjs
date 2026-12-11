import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderLogoRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const r = size * 0.22;

  function insideRoundedRect(x, y, x0, y0, w, h, rad) {
    if (x < x0 || x > x0 + w || y < y0 || y > y0 + h) return false;
    const cx = x < x0 + rad ? x0 + rad : x > x0 + w - rad ? x0 + w - rad : x;
    const cy = y < y0 + rad ? y0 + rad : y > y0 + h - rad ? y0 + h - rad : y;
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= rad * rad;
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const inBg = insideRoundedRect(x, y, 0, 0, size - 1, size - 1, r);
      if (!inBg) {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
        continue;
      }

      // Deep slate-blue gradient backdrop
      const t = (x + y) / (2 * size);
      let R = Math.round(15 + t * 14);
      let G = Math.round(23 + t * 28);
      let B = Math.round(42 + t * 62);
      const A = 255;

      // Geometric "F" frame + canvas node glyph
      const nx = x / size;
      const ny = y / size;

      const isOuterFrame =
        ((nx >= 0.22 && nx <= 0.78 && (Math.abs(ny - 0.22) < 0.04 || Math.abs(ny - 0.78) < 0.04)) ||
          (ny >= 0.22 && ny <= 0.78 && (Math.abs(nx - 0.22) < 0.04 || Math.abs(nx - 0.78) < 0.04))) &&
        !(nx > 0.56 && ny > 0.56);

      const isBar1 = nx >= 0.34 && nx <= 0.68 && ny >= 0.34 && ny <= 0.43;
      const isBar2 = nx >= 0.34 && nx <= 0.58 && ny >= 0.49 && ny <= 0.57;
      const isStem = nx >= 0.34 && nx <= 0.43 && ny >= 0.34 && ny <= 0.68;

      const dxAccent = nx - 0.68;
      const dyAccent = ny - 0.68;
      const isAccentNode = dxAccent * dxAccent + dyAccent * dyAccent <= 0.075 * 0.075;

      if (isBar1 || isBar2 || isStem) {
        R = 248;
        G = 250;
        B = 252;
      } else if (isAccentNode) {
        R = 37;
        G = 99;
        B = 235;
      } else if (isOuterFrame) {
        R = 96;
        G = 165;
        B = 250;
      }

      buf[idx] = R;
      buf[idx + 1] = G;
      buf[idx + 2] = B;
      buf[idx + 3] = A;
    }
  }
  return buf;
}

function encodePng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildIcoFromPngs(entries) {
  // Windows ICO container wrapping PNG payloads (supported on Vista+ and electron-builder)
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(entries.length, 4);

  const dirs = [];
  const payloads = [];
  let offset = 6 + entries.length * 16;
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirs.push(dir);
    payloads.push(png);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirs, ...payloads]);
}

const buildAssetsDir = path.join(ROOT, 'build-assets');
fs.mkdirSync(buildAssetsDir, { recursive: true });

const svgLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1d3557"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <path d="M124 124H388V244M124 124V388H244" fill="none" stroke="#60a5fa" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="176" y="176" width="164" height="42" rx="10" fill="#f8fafc"/>
  <rect x="176" y="250" width="118" height="40" rx="10" fill="#f8fafc"/>
  <rect x="176" y="176" width="44" height="168" rx="10" fill="#f8fafc"/>
  <circle cx="348" cy="348" r="38" fill="#2563eb"/>
</svg>\n`;

fs.writeFileSync(path.join(buildAssetsDir, 'icon.svg'), svgLogo, 'utf8');

const png16 = encodePng(16, renderLogoRgba(16));
const png32 = encodePng(32, renderLogoRgba(32));
const png48 = encodePng(48, renderLogoRgba(48));
const png64 = encodePng(64, renderLogoRgba(64));
const png128 = encodePng(128, renderLogoRgba(128));
const png256 = encodePng(256, renderLogoRgba(256));
const png512 = encodePng(512, renderLogoRgba(512));

fs.writeFileSync(path.join(buildAssetsDir, 'icon.png'), png512);
fs.writeFileSync(path.join(buildAssetsDir, 'icon-256.png'), png256);
fs.writeFileSync(
  path.join(buildAssetsDir, 'icon.ico'),
  buildIcoFromPngs([
    { size: 16, png: png16 },
    { size: 32, png: png32 },
    { size: 48, png: png48 },
    { size: 64, png: png64 },
    { size: 128, png: png128 },
    { size: 256, png: png256 },
  ])
);

const publicDir = path.join(ROOT, 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'icon.png'), png256);
fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgLogo, 'utf8');

// Populate Android mipmap icons if android/res exists
const androidRes = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidRes)) {
  const densities = [
    ['mipmap-mdpi', 48],
    ['mipmap-hdpi', 72],
    ['mipmap-xhdpi', 96],
    ['mipmap-xxhdpi', 144],
    ['mipmap-xxxhdpi', 192],
  ];
  for (const [folder, px] of densities) {
    const dir = path.join(androidRes, folder);
    fs.mkdirSync(dir, { recursive: true });
    const img = encodePng(px, renderLogoRgba(px));
    fs.writeFileSync(path.join(dir, 'ic_launcher.png'), img);
    fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), img);
    fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), img);
  }
}

console.log('Generated cross-platform icons in build-assets/ and public/');
