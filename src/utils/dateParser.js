const MONTH_NAMES = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8,
  oct: 9, nov: 10, dec: 11,
};

function parseDate(value) {
  if (value == null) return null;

  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'number') {
    const ms = value > 1e12 ? value : value * 1000;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }

  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (trimmed === '') return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?)?/);
  if (isoMatch) {
    const d = new Date(
      +isoMatch[1], +isoMatch[2] - 1, +isoMatch[3],
      +(isoMatch[4] || 0), +(isoMatch[5] || 0), +(isoMatch[6] || 0),
      +(isoMatch[7] || 0)
    );
    return isNaN(d.getTime()) ? null : d;
  }

  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slashMatch) {
    const a = +slashMatch[1];
    const b = +slashMatch[2];
    let year = +slashMatch[3];
    if (year < 100) year += year < 50 ? 2000 : 1900;
    if (a > 12) {
      const d = new Date(year, b - 1, a);
      return isNaN(d.getTime()) ? null : d;
    }
    if (b > 12) {
      const d = new Date(year, a - 1, b);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(year, b - 1, a);
    return isNaN(d.getTime()) ? null : d;
  }

  const namedMatch = trimmed.match(/^([a-zA-Z]+)\s+(\d{1,2}),?\s+(\d{2,4})$/);
  if (namedMatch) {
    const month = MONTH_NAMES[namedMatch[1].toLowerCase()];
    if (month !== undefined) {
      let year = +namedMatch[3];
      if (year < 100) year += year < 50 ? 2000 : 1900;
      const d = new Date(year, month, +namedMatch[2]);
      return isNaN(d.getTime()) ? null : d;
    }
  }

  const dayFirstMatch = trimmed.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{2,4})$/);
  if (dayFirstMatch) {
    const month = MONTH_NAMES[dayFirstMatch[2].toLowerCase()];
    if (month !== undefined) {
      let year = +dayFirstMatch[3];
      if (year < 100) year += year < 50 ? 2000 : 1900;
      const d = new Date(year, month, +dayFirstMatch[1]);
      return isNaN(d.getTime()) ? null : d;
    }
  }

  const unixNum = Number(trimmed);
  if (!isNaN(unixNum)) {
    const ms = unixNum > 1e12 ? unixNum : unixNum * 1000;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }

  const fallback = new Date(trimmed);
  return isNaN(fallback.getTime()) ? null : fallback;
}

module.exports = { parseDate };
