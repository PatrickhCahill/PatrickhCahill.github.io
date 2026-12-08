export function getYear(date: string | null | undefined): string | null {
  if (!date)
    return null

  const year = date.slice(0, 4)
  return /^\d{4}$/.test(year)
    ? year
    : null
}

export function formatDateRange(
  start: string,
  end?: string | null,
  ongoing = 'Present',
): string {
  return `${getYear(start) ?? start} - ${getYear(end) ?? ongoing}`
}

/** A key that sorts in time order: "2024-3" becomes "2024-03", so it falls before "2024-10". */
export function dateKey(date: string): string {
  return date.split('-').map((part, index) => index === 0
    ? part
    : part.padStart(2, '0')).join('-')
}

/** "2026-05", "2026-5" or "2026-05-14" → "2026.05"; a bare year stays as it is. */
export function formatMonth(date: string): string {
  const [year, month] = dateKey(date).split('-')
  return month
    ? `${year}.${month}`
    : year!
}

export function formatPeriod(
  start: string,
  end?: string | null,
  ongoing = 'NOW',
): string {
  const startLabel = formatMonth(start)
  const endLabel = end
    ? formatMonth(end)
    : ongoing
  return `${startLabel} → ${endLabel}`
}
