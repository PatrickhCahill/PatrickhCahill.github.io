/**
 * Work and project highlights are authored with a leading emoji. The print
 * design uses geometric markers instead, so remove the pictograph but keep the
 * sentence untouched.
 */
export function stripLeadingEmoji(value: string): string {
  return value.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim()
}

/** Networks whose username is an account ID rather than an @-handle. */
const idNetworks = new Set([
  'orcid',
  'google scholar',
  'scopus',
  'researchgate',
  'web of science',
])

/** A profile's username as shown on the page: `@name` for handles, bare for IDs. */
export function profileHandle(network: string, username: string): string {
  return idNetworks.has(network.trim().toLowerCase())
    ? username
    : `@${username}`
}
