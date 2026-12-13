import { describe, expect, it } from 'vitest'
import { parseSteamAppId } from './urls'

describe('parseSteamAppId', () => {
  it('parses store URLs', () => {
    expect(parseSteamAppId('https://store.steampowered.com/app/489830/Skyrim/')).toBe(489830)
    expect(parseSteamAppId('https://store.steampowered.com/app/440')).toBe(440)
  })

  it('parses SteamDB URLs', () => {
    expect(parseSteamAppId('https://steamdb.info/app/489830/')).toBe(489830)
    expect(parseSteamAppId('https://steamdb.info/app/570/info/')).toBe(570)
  })

  it('parses raw appids', () => {
    expect(parseSteamAppId('1091500')).toBe(1091500)
  })

  it('returns null for names', () => {
    expect(parseSteamAppId('Cyberpunk 2077')).toBeNull()
  })
})
