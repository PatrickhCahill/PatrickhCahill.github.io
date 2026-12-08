interface NameKey {
  surname: string
  initial: string
}

/** Lower-cased, accent-free surname and first initial; accepts "Given Surname" and "Surname, Given". */
function nameKey(name: string): NameKey | undefined {
  const clean = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\./g, ' ').trim()
  const [surname, given] = clean.includes(',')
    ? clean.split(',', 2).map(part => part.trim())
    : [
        clean.split(/\s+/).at(-1) ?? '',
        clean.split(/\s+/).slice(0, -1).join(' '),
      ]
  if (!surname || !given)
    return undefined
  return { surname, initial: given[0]! }
}

/**
 * True when an author credit names the same person as `name`: same surname and
 * first initial, so "P. H. Cahill", "Patrick Cahill" and "Cahill, P." all match
 * "Patrick H. Cahill".
 */
export function isSameAuthor(author: string, name: string): boolean {
  const a = nameKey(author)
  const b = nameKey(name)
  return Boolean(a && b && a.surname === b.surname && a.initial === b.initial)
}
