// A separator can be removed only from a complete group of three digits.
// Dropping arbitrary punctuation can turn a fractional allocation into a purchase.
function normalizeGroups(text: string): string {
  return text.trim().replace(/[\u00a0\u202f]/g, ' ');
}

export function parseBatchAmount(text: string): number | null {
  const value = normalizeGroups(text);
  if (!/^\d+$/.test(value) && !/^[1-9]\d{0,2}([, ])\d{3}(?:\1\d{3})*$/.test(value)) return null;
  const amount = Number(value.replace(/[, ]/g, ''));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function parsePrice(text: string): number | null {
  let value = normalizeGroups(text);
  // A phone keyboard can offer a comma in place of the decimal point.
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d{1,2})?$/.test(value)) value = value.replace(/,/g, '');
  else if (/^[1-9]\d{0,2}(\.\d{3})+,\d{1,2}$/.test(value)) value = value.replace(/\./g, '');
  else if (/^[1-9]\d{0,2}( \d{3})+([.,]\d{1,2})?$/.test(value)) value = value.replace(/ /g, '');
  if (!/^(?:\d+(?:[.,]\d{0,2})?|[.,]\d{1,2})$/.test(value)) return null;
  const price = Number(value.replace(',', '.'));
  return Number.isSafeInteger(Math.round(price * 100)) ? price : null;
}
