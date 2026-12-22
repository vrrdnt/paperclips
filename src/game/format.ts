// Number formatting utilities (faithful port from original)

const SUFFIXES = [
  '', 'thousand', 'million', 'billion', 'trillion', 'quadrillion',
  'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion',
  'decillion', 'undecillion', 'duodecillion', 'tredecillion',
  'quattuordecillion', 'quindecillion', 'sexdecillion', 'septendecillion',
  'octodecillion', 'novemdecillion', 'vigintillion',
];
const UNITS = SUFFIXES.map((suffix, index) => ({ suffix, scale: Math.pow(10, 3 * index) }));

export function formatWithCommas(n: number, decimals = 0): string {
  if (!isFinite(n)) return '0';
  const text = decimals > 0 ? n.toFixed(decimals) : Math.floor(n).toString();
  // JS switches to exponential notation at 1e21. Group only the integer
  // part of the rounded decimal, leaving its sign and trailing zeros intact.
  if (text.length <= 3 || Math.abs(n) >= 1e21) return text;
  const dot = text.indexOf('.');
  let end = dot < 0 ? text.length : dot;
  const first = text[0] === '-' ? 1 : 0;
  if (end - first <= 3) return text;
  let tail = text.slice(end);
  while (end - first > 3) {
    tail = ',' + text.slice(end - 3, end) + tail;
    end -= 3;
  }
  return text.slice(0, end) + tail;
}

export function spellf(n: number): string {
  if (!isFinite(n) || n === 0) return '0';
  const abs = Math.abs(n);
  if (abs < 1000) return formatWithCommas(Math.round(n));

  const group = Math.floor(Math.log10(abs) / 3);
  const unit = UNITS[group];
  if (unit) {
    const shown = (n / unit.scale).toFixed(1);
    if (shown !== '1000.0' && shown !== '-1000.0') return shown + ' ' + unit.suffix;
    // Carry after rounding, including when the next unit is scientific.
    const next = UNITS[group + 1];
    if (next) return (n < 0 ? '-1.0 ' : '1.0 ') + next.suffix;
  }

  // Scientific notation fallback
  return n.toExponential(3);
}

export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} seconds`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minutes`;
  const h = Math.floor(m / 60);
  return `${h} hours`;
}
