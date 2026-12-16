// Turns the face photo into an N x N grid of brightness levels.
// Background cells come back as -1 (drawn as empty squares).
//
// Background detection (tuned for the current photo: magenta light in front of
// a violet perforated metal wall):
//   score = mean(B - R) + textureWeight * stddev((R + B) / 2)
// The wall is bluer than skin and hair, and its holes make it busy, so a high
// score means background. Cells under `threshold` are kept, then the mask is
// cleaned: open (erode + dilate), keep the largest piece, fill enclosed holes.
// Brightness is (R + G + B) / 3, binned by quantiles inside the mask so all
// shades get used even though the skin is close to clipping.
import sharp from 'sharp';

const SUB = 10; // sample pixels per cell edge

export async function avatarGrid(file, { grid = 40, shades = 7, background = {} } = {}) {
  const N = grid;
  const S = N * SUB;
  const { data } = await sharp(file).resize(S, S, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const threshold = background.threshold ?? 60;
  const tw = background.textureWeight ?? 0.5;

  const bright = new Float64Array(N * N);
  const score = new Float64Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let sum = 0;
      let sq = 0;
      let br = 0;
      let lum = 0;
      for (let yy = y * SUB; yy < (y + 1) * SUB; yy++) {
        for (let xx = x * SUB; xx < (x + 1) * SUB; xx++) {
          const i = (yy * S + xx) * 3;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const v = (r + b) / 2;
          sum += v;
          sq += v * v;
          br += b - r;
          lum += (r + g + b) / 3;
        }
      }
      const n = SUB * SUB;
      const m = sum / n;
      const sd = Math.sqrt(Math.max(0, sq / n - m * m));
      const k = y * N + x;
      bright[k] = lum / n;
      score[k] = br / n + tw * sd;
    }
  }

  const nb = (k) => {
    const x = k % N;
    const y = (k / N) | 0;
    const out = [];
    if (x > 0) out.push(k - 1);
    if (x < N - 1) out.push(k + 1);
    if (y > 0) out.push(k - N);
    if (y < N - 1) out.push(k + N);
    return out;
  };

  let mask = Array.from(score, (v) => v < threshold);
  const erode = (m) => m.map((v, k) => v && nb(k).every((n) => m[n]));
  const dilate = (m) => m.map((v, k) => v || nb(k).some((n) => m[n]));
  mask = dilate(erode(mask));

  // Largest 4-connected piece.
  const comp = new Int32Array(N * N).fill(-1);
  let best = -1;
  let bestSize = 0;
  let id = 0;
  for (let k = 0; k < N * N; k++) {
    if (!mask[k] || comp[k] >= 0) continue;
    const stack = [k];
    comp[k] = id;
    let size = 0;
    while (stack.length) {
      const c = stack.pop();
      size++;
      for (const n of nb(c)) {
        if (mask[n] && comp[n] < 0) {
          comp[n] = id;
          stack.push(n);
        }
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = id;
    }
    id++;
  }
  mask = mask.map((_, k) => comp[k] === best);

  // Fill holes: background is whatever the border can reach.
  const outside = new Array(N * N).fill(false);
  const stack = [];
  for (let k = 0; k < N * N; k++) {
    const x = k % N;
    const y = (k / N) | 0;
    if ((x === 0 || y === 0 || x === N - 1 || y === N - 1) && !mask[k]) {
      outside[k] = true;
      stack.push(k);
    }
  }
  while (stack.length) {
    const c = stack.pop();
    for (const n of nb(c)) {
      if (!mask[n] && !outside[n]) {
        outside[n] = true;
        stack.push(n);
      }
    }
  }
  mask = outside.map((o) => !o);

  // Quantile bins inside the mask: 0 = darkest ... shades-1 = brightest.
  const values = [];
  for (let k = 0; k < N * N; k++) if (mask[k]) values.push(bright[k]);
  values.sort((a, b) => a - b);
  const cuts = Array.from({ length: shades - 1 }, (_, i) => values[Math.floor(((i + 1) / shades) * values.length)] ?? 255);

  const levels = new Int8Array(N * N);
  for (let k = 0; k < N * N; k++) {
    if (!mask[k]) {
      levels[k] = -1;
      continue;
    }
    let lv = 0;
    while (lv < shades - 1 && bright[k] > cuts[lv]) lv++;
    levels[k] = lv;
  }
  return { N, levels, foreground: values.length };
}
