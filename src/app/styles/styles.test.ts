import { describe, expect, it } from 'vitest'

/** Every stylesheet under src/, as text. */
const files = import.meta.glob('/src/**/*.css', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('stylesheets', () => {
  // An unclosed block swallows every rule after it once the files are bundled into one.
  it.each(Object.entries(files))('%s closes every block it opens', (_, text) => {
    const css = text.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css.split('{').length).toBe(css.split('}').length)
  })

  it('finds the stylesheets', () => {
    expect(Object.keys(files).length).toBeGreaterThan(5)
  })
})
