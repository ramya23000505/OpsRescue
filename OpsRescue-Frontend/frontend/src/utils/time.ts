const IST_TIME_ZONE = 'Asia/Kolkata';

/** Treat MySQL DATETIME strings from the UTC backend as UTC when no offset is present. */
export function normalizeUtcTimestamp(value: string | Date | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/\b(?:AM|PM)\b/i.test(trimmed) && !/\d{4}[-/]/.test(trimmed)) return trimmed;
  const iso = trimmed.includes(' ') && /^\d{4}-\d{2}-\d{2} /.test(trimmed)
    ? trimmed.replace(' ', 'T')
    : trimmed;
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`;
}

function parsedDate(value: string | Date | null | undefined): Date | null {
  const normalized = normalizeUtcTimestamp(value);
  if (!normalized || /\b(?:AM|PM)\b/i.test(normalized)) return null;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatIstTime(value: string | Date | null | undefined): string {
  const date = parsedDate(value);
  if (!date) return typeof value === 'string' && value.trim() ? value : '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatIstDateTime(value: string | Date | null | undefined): string {
  const date = parsedDate(value);
  if (!date) return typeof value === 'string' && value.trim() ? value : '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}
