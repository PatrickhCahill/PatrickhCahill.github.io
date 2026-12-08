import { describe, expect, it } from 'vitest'
import { profileHandle, stripLeadingEmoji } from './text'

describe('stripLeadingEmoji', () => {
  it('removes a leading pictograph and its trailing space', () => {
    expect(stripLeadingEmoji('🏆 Won an award')).toBe('Won an award')
  })

  it('removes compound emoji with variation selectors and joiners', () => {
    expect(stripLeadingEmoji('😮‍💨 Shipped it')).toBe('Shipped it')
  })

  it('keeps plain text untouched', () => {
    expect(stripLeadingEmoji('No emoji here')).toBe('No emoji here')
  })
})

describe('profileHandle', () => {
  it('prefixes social handles with @', () => {
    expect(profileHandle('GitHub', 'PatrickhCahill')).toBe('@PatrickhCahill')
  })

  it('leaves account IDs bare', () => {
    expect(profileHandle('ORCID', '0009-0002-6095-0473')).toBe('0009-0002-6095-0473')
    expect(profileHandle('Google Scholar', '7ok84DEAAAAJ')).toBe('7ok84DEAAAAJ')
  })
})
