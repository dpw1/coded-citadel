import { describe, expect, it } from 'vitest'
import { parseSteamAppId, parseWishlistInput } from './urls'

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

describe('parseWishlistInput', () => {
  it('parses share links', () => {
    expect(
      parseWishlistInput(
        'https://store.steampowered.com/wishlist/profiles/76561198058790702/?st=8961469577474427296',
      ),
    ).toEqual({ steamid: '76561198058790702', shareToken: '8961469577474427296' })
  })

  it('parses a SteamID64', () => {
    expect(parseWishlistInput('76561198058790702')).toEqual({
      steamid: '76561198058790702',
      shareToken: null,
    })
  })
})
