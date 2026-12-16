// One-off helper: crops a photo to the face and writes profile/avatar.jpg.
// The output is re-encoded by sharp, so no EXIF, GPS, XMP, IPTC or ICC data
// from the source survives (sharp strips all metadata unless asked to keep it).
//
// Usage: node profile/make-avatar.mjs <source.jpg> <left> <top> <size> [outputSize]
//   left/top/size: square crop box in source pixels (hair to chin).
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const [src, left, top, size, outSize = '480'] = process.argv.slice(2);

if (!src || [left, top, size].some((v) => v === undefined || Number.isNaN(Number(v)))) {
  console.error('Usage: node profile/make-avatar.mjs <source.jpg> <left> <top> <size> [outputSize]');
  process.exit(1);
}

const out = path.join(here, 'avatar.jpg');
const info = await sharp(src)
  .rotate() // apply EXIF orientation before cropping, then drop it
  .extract({ left: Number(left), top: Number(top), width: Number(size), height: Number(size) })
  .resize(Number(outSize), Number(outSize), { kernel: 'lanczos3' })
  .toColourspace('srgb')
  .jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' })
  .toFile(out);

console.log(`wrote ${path.relative(process.cwd(), out)} ${info.width}x${info.height} ${info.size} bytes`);
