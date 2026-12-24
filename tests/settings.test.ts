import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { SettingsStore } from '../src/main/settings.ts'

const dirs: string[] = []

function tempFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qc-settings-'))
  dirs.push(dir)
  return join(dir, 'settings.json')
}

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true })
})

describe('settings store', () => {
  it('starts with pt-BR and no remembered lighting', () => {
    const store = new SettingsStore(tempFile())
    expect(store.get()).toEqual({ locale: 'pt-BR', lighting: null })
  })

  it('persists locale and lighting and reloads them', () => {
    const file = tempFile()
    const store = new SettingsStore(file)
    store.setLocale('en-US')
    store.setLighting({
      presetId: 'glitch',
      effect: 'glitch',
      speed: 100,
      brightness: 100,
      colours: ['#8000FF', '#00FFFF', '#FF0080'],
    })
    const reloaded = new SettingsStore(file)
    expect(reloaded.get()).toEqual({
      locale: 'en-US',
      lighting: {
        presetId: 'glitch',
        effect: 'glitch',
        speed: 100,
        brightness: 100,
        colours: ['#8000ff', '#00ffff', '#ff0080'],
      },
    })
  })

  it('falls back to defaults when the file is missing or invalid', () => {
    const file = tempFile()
    writeFileSync(file, '{not-json', 'utf8')
    expect(new SettingsStore(file).get()).toEqual({
      locale: 'pt-BR',
      lighting: null,
    })
    writeFileSync(
      file,
      JSON.stringify({
        locale: 'xx-XX',
        lighting: {
          presetId: null,
          effect: 'spin',
          speed: 100,
          brightness: 100,
          colours: ['#fff'],
        },
      }),
      'utf8',
    )
    expect(new SettingsStore(file).get()).toEqual({
      locale: 'pt-BR',
      lighting: null,
    })
  })
})
