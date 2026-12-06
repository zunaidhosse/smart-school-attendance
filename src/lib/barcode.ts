// Real Code-39 barcode encoder for crisp SVG & Canvas rendering
const CODE39_TABLE: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  '*': 'nwnnwnwnn',
};

export interface BarcodeLayout {
  bars: Array<{ x: number; w: number }>;
  totalWidth: number;
}

export function buildCode39Bars(rawValue: string): BarcodeLayout {
  const safe = rawValue
    .toUpperCase()
    .replace(/[^0-9A-Z\-. ]/g, '')
    .slice(0, 16) || '000000';
  const encoded = `*${safe}*`;

  const narrow = 1;
  const wide = 2.6;
  const gap = 1;
  let cursor = 0;
  const bars: Array<{ x: number; w: number }> = [];

  for (let c = 0; c < encoded.length; c++) {
    const pattern = CODE39_TABLE[encoded[c]] || CODE39_TABLE['0'];
    for (let i = 0; i < pattern.length; i++) {
      const unitWidth = pattern[i] === 'w' ? wide : narrow;
      if (i % 2 === 0) {
        bars.push({ x: cursor, w: unitWidth });
      }
      cursor += unitWidth;
    }
    cursor += gap;
  }

  return { bars, totalWidth: cursor - gap };
}
