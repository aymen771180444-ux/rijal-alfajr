// Colours from the apps' design tokens (packages/ui/src/tokens.css): night blue to dawn gold.
export const C = {
  night: '#0b1d3a',
  night2: '#112a52',
  night3: '#1d3a66',
  gold: '#f2c14e',
  gold2: '#f6d27a',
  flame: '#f29a2e',
  sky: '#9db8ee',
  green: '#30d158',
  white: '#ffffff',
  label2: 'rgba(235, 240, 255, 0.72)',
  card: 'rgba(255, 255, 255, 0.08)',
  hairline: 'rgba(255, 255, 255, 0.14)',
  skin: '#e2b48c',
  thobe: '#f4f6fb',
};

export const FONT = "'Inter Latin', 'Plex Arabic'";
export const ARABIC_FAMILY = 'Plex Arabic';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
