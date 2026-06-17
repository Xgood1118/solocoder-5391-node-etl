function parseNumber(value) {
  if (value == null) return null;

  if (typeof value === 'number') {
    return isNaN(value) ? null : value;
  }

  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (trimmed === '') return null;

  const cleaned = trimmed.replace(/,/g, '');
  const num = Number(cleaned);
  return isNaN(num) ? null : num;
}

module.exports = { parseNumber };
