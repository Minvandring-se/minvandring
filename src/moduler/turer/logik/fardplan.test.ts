import { describe, expect, it } from 'vitest'
import { larmdag } from './fardplan'

describe('larmdag', () => {
  it('är dagen efter hemkomsten, även över ett månadsskifte', () => {
    expect(larmdag('2027-08-09')).toBe('tisdag 10 augusti 2027')
    expect(larmdag('2027-08-31')).toBe('onsdag 1 september 2027')
  })

  it('saknas när hemkomsten inte är bestämd', () => {
    expect(larmdag(null)).toBeNull()
    expect(larmdag('')).toBeNull()
    expect(larmdag('9 aug')).toBeNull()
  })
})
