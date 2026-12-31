import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import {
  defaultSpatialDataDir,
  resolveSpatialDataDir,
} from '../src/main/audio/spatial.ts'
import {
  DEFAULT_SPATIAL_CONFIG,
  normalizeSpatialConfig,
  SPATIAL_DATA_FILES,
} from '../src/shared/spatial.ts'

const dirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qc-spatial-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('Quantum Spatial data folder', () => {
  it('uses XDG_DATA_HOME or the home data directory by default', () => {
    expect(defaultSpatialDataDir({}, '/home/user')).toBe(
      '/home/user/.local/share/quantum-control/hx3d',
    )
    expect(
      defaultSpatialDataDir({ XDG_DATA_HOME: '/data' }, '/home/user'),
    ).toBe('/data/quantum-control/hx3d')
  })

  it('requires all three HX3D banks in the selected folder', () => {
    const home = tempDir()
    const auto = join(home, '.local/share/quantum-control/hx3d')
    mkdirSync(auto, { recursive: true })
    expect(resolveSpatialDataDir('', {}, home)).toEqual({
      dir: auto,
      found: false,
    })
    for (const name of SPATIAL_DATA_FILES) writeFileSync(join(auto, name), '')
    expect(resolveSpatialDataDir('', {}, home)).toEqual({
      dir: auto,
      found: true,
    })
  })

  it('uses an explicit folder without falling back to the default', () => {
    const home = tempDir()
    const explicit = join(home, 'custom')
    expect(resolveSpatialDataDir(explicit, {}, home)).toEqual({
      dir: explicit,
      found: false,
    })
  })
})

describe('Quantum Spatial config', () => {
  it('clamps the head diameter and falls back to the default room', () => {
    expect(
      normalizeSpatialConfig({
        ...DEFAULT_SPATIAL_CONFIG,
        roomType: 2,
        headSizeCm: 40,
        dataDir: '/data',
      }),
    ).toEqual({
      enabled: false,
      roomType: 2,
      headSizeCm: 25,
      dataDir: '/data',
    })
    expect(
      normalizeSpatialConfig({
        ...DEFAULT_SPATIAL_CONFIG,
        roomType: 9 as never,
        headSizeCm: Number.NaN,
      }),
    ).toEqual(DEFAULT_SPATIAL_CONFIG)
  })
})
