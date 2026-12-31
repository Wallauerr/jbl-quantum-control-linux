import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { SettingsStore } from '../src/main/settings.ts'
import { DEFAULT_EQ_CONFIG } from '../src/shared/eq.ts'
import { DEFAULT_SPATIAL_CONFIG } from '../src/shared/spatial.ts'

const dirs: string[] = []

function tempFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qc-settings-'))
  dirs.push(dir)
  return join(dir, 'settings.json')
}

const defaultEq = {
  ...DEFAULT_EQ_CONFIG,
  customGains: [...DEFAULT_EQ_CONFIG.customGains],
}

const defaultSpatial = { ...DEFAULT_SPATIAL_CONFIG }

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true })
})

describe('settings store', () => {
  it('starts with pt-BR, no remembered lighting and default EQ', () => {
    const store = new SettingsStore(tempFile())
    expect(store.get()).toEqual({
      locale: 'pt-BR',
      lighting: null,
      eq: defaultEq,
      spatial: defaultSpatial,
    })
  })

  it('persists locale, lighting and EQ and reloads them', () => {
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
    const eq = {
      enabled: true,
      profileId: 'custom',
      correction: 'jbl610' as const,
      customGains: [1, 0, -2, 0, 0, 0, 0, 0, 0, 2],
    }
    store.setEq(eq)
    store.setSpatial({
      enabled: true,
      roomType: 2,
      headSizeCm: 25,
      dataDir: '/data/hx3d',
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
      eq,
      spatial: {
        enabled: true,
        roomType: 2,
        headSizeCm: 25,
        dataDir: '/data/hx3d',
      },
    })
  })

  it('keeps old settings files without EQ using defaults', () => {
    const file = tempFile()
    writeFileSync(
      file,
      JSON.stringify({ locale: 'pt-BR', lighting: null }),
      'utf8',
    )
    expect(new SettingsStore(file).get()).toEqual({
      locale: 'pt-BR',
      lighting: null,
      eq: defaultEq,
      spatial: defaultSpatial,
    })
  })

  it('falls back to defaults when the file is missing or invalid', () => {
    const file = tempFile()
    writeFileSync(file, '{not-json', 'utf8')
    expect(new SettingsStore(file).get()).toEqual({
      locale: 'pt-BR',
      lighting: null,
      eq: defaultEq,
      spatial: defaultSpatial,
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
        eq: { enabled: 'yes' },
        spatial: { enabled: 'yes', roomType: 7, headSizeCm: 99, dataDir: 3 },
      }),
      'utf8',
    )
    expect(new SettingsStore(file).get()).toEqual({
      locale: 'pt-BR',
      lighting: null,
      eq: defaultEq,
      spatial: defaultSpatial,
    })
  })
})
