import { describe, expect, it } from 'vitest'

import {
  buildSpatialWav,
  buildSpeakerFilters,
  directionVector,
  earDelaysSeconds,
  findVbapGains,
  fractionalDelayKernel,
  HX3D_FILTER_PAD,
  HX3D_SAMPLE_RATE,
  parseHx3d,
  readHx3dFilter,
  type SpatialSpeakerFilter,
} from '../src/main/audio/hx3d.ts'

interface FixtureOptions {
  tag?: string
  azimuths?: number[]
  elevations?: number[]
  filters?: { left: Float32Array; right: Float32Array }[]
  triangles?: { directions: [number, number, number]; inverse: number[] }[]
  sampleRate?: number
  irLength?: number
  tail?: string
  magic?: string
}

function makeHx3d(options: FixtureOptions = {}): Uint8Array {
  const azimuths = options.azimuths ?? [0, 90, 0]
  const elevations = options.elevations ?? [0, 0, 90]
  const count = azimuths.length
  const irLength = options.irLength ?? 16
  const filters =
    options.filters ??
    Array.from({ length: count }, (_, index) => {
      const left = new Float32Array(irLength)
      const right = new Float32Array(irLength)
      left[4] = (index + 1) * 0.1
      right[6] = -(index + 1) * 0.1
      return { left, right }
    })
  const triangles = options.triangles ?? [
    {
      directions: [0, 1, 2] as [number, number, number],
      inverse: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    },
  ]
  const tag = options.tag ?? 'TEST'
  const sampleRate = options.sampleRate ?? HX3D_SAMPLE_RATE
  const tail = options.tail ?? 'fixture'
  const parts: Uint8Array[] = []
  const push = (bytes: Uint8Array): void => {
    parts.push(bytes)
  }
  const u8 = (value: number): Uint8Array => new Uint8Array([value])
  const i32 = (value: number): Uint8Array => {
    const buffer = new ArrayBuffer(4)
    new DataView(buffer).setInt32(0, value, true)
    return new Uint8Array(buffer)
  }
  const f32 = (value: number): Uint8Array => {
    const buffer = new ArrayBuffer(4)
    new DataView(buffer).setFloat32(0, value, true)
    return new Uint8Array(buffer)
  }
  const ascii = (text: string): Uint8Array =>
    Uint8Array.from(text, char => char.charCodeAt(0))
  push(ascii(options.magic ?? 'HX3D'))
  push(u8(tag.length))
  push(ascii(tag))
  push(i32(count))
  for (const value of azimuths) push(f32(value))
  for (const value of elevations) push(f32(value))
  push(i32(sampleRate))
  push(i32(irLength))
  for (const pair of filters) {
    for (const value of pair.left) push(f32(value))
    for (const value of pair.right) push(f32(value))
  }
  push(i32(triangles.length))
  for (const triangle of triangles) {
    for (const direction of triangle.directions) push(i32(direction + 1))
    for (const value of triangle.inverse) push(f32(value))
  }
  push(i32(tail.length))
  push(ascii(tail))
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const output = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.length
  }
  return output
}

describe('HX3D dataset parser', () => {
  it('reads the metadata, filters, VBAP triangles and tail', () => {
    const buffer = makeHx3d({ tag: 'KEMAR_TEST' })
    const file = parseHx3d(buffer)
    expect(file.tag).toBe('KEMAR_TEST')
    expect(file.sampleRate).toBe(48000)
    expect(file.irLength).toBe(16)
    expect(Array.from(file.azimuths)).toEqual([0, 90, 0])
    expect(Array.from(file.elevations)).toEqual([0, 0, 90])
    expect(file.triangles).toHaveLength(1)
    expect(file.triangles[0]?.directions).toEqual([0, 1, 2])
    expect(file.triangles[0]?.inverse).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1])
    const pair = readHx3dFilter(file, 1)
    expect(pair.left[4]).toBeCloseTo(0.2)
    expect(pair.right[6]).toBeCloseTo(-0.2)
    expect(readHx3dFilter(file, 0).left[4]).toBeCloseTo(0.1)
  })

  it('rejects bad magic, truncated data and unsupported formats', () => {
    expect(() => parseHx3d(makeHx3d({ magic: 'NOPE' }))).toThrow('invalid-hx3d')
    const buffer = makeHx3d()
    expect(() => parseHx3d(buffer.slice(0, buffer.length - 20))).toThrow(
      'invalid-hx3d',
    )
    expect(() => parseHx3d(makeHx3d({ sampleRate: 44100 }))).toThrow(
      'invalid-hx3d',
    )
    const file = parseHx3d(makeHx3d())
    expect(() => readHx3dFilter(file, 3)).toThrow('invalid-hx3d-index')
  })
})

describe('HX3D VBAP panning', () => {
  it('routes a virtual speaker to itself and splits edge directions', () => {
    const file = parseHx3d(makeHx3d())
    const exact = findVbapGains(file, 0, 0)
    expect(exact.directions).toEqual([0])
    expect(exact.gains[0]).toBeCloseTo(1)
    const middle = findVbapGains(file, 45, 0)
    expect(middle.directions).toEqual([0, 1])
    expect(middle.gains[0]).toBeCloseTo(0.5)
    expect(middle.gains[1]).toBeCloseTo(0.5)
  })

  it('falls back to the nearest direction when no triangle produces gains', () => {
    const file = parseHx3d(
      makeHx3d({
        triangles: [
          {
            directions: [0, 1, 2],
            inverse: [0, 0, 0, 0, 0, 0, 0, 0, 0],
          },
        ],
      }),
    )
    const gains = findVbapGains(file, 280, 0)
    expect(gains.directions).toEqual([0])
    expect(gains.gains).toEqual([1])
  })
})

describe('HX3D ITD model', () => {
  it('keeps both ears aligned at the front and above', () => {
    const front = earDelaysSeconds(0, 0, 0.2)
    expect(front.left).toBeCloseTo(front.right, 12)
    const above = earDelaysSeconds(0, 90, 0.2)
    expect(above.left).toBeCloseTo(above.right, 12)
  })

  it('arrives earlier at the near ear and scales with head diameter', () => {
    const left = earDelaysSeconds(90, 0, 0.2)
    const radius = 0.1
    const expectedItd = (radius * (Math.PI / 2 + 1)) / 343
    expect(left.right - left.left).toBeCloseTo(expectedItd, 12)
    const right = earDelaysSeconds(270, 0, 0.2)
    expect(right.left - right.right).toBeCloseTo(expectedItd, 12)
    const larger = earDelaysSeconds(90, 0, 0.25)
    expect(larger.right - larger.left).toBeCloseTo(expectedItd * 1.25, 12)
  })
})

describe('HX3D filter builder and WAV serializer', () => {
  it('builds eight finite binaural filters with padding', () => {
    const file = parseHx3d(makeHx3d())
    const filters = buildSpeakerFilters(file, 20)
    expect(filters).toHaveLength(8)
    for (const filter of filters) {
      expect(filter.left).toHaveLength(16 + HX3D_FILTER_PAD)
      expect(filter.right).toHaveLength(16 + HX3D_FILTER_PAD)
      expect(
        filter.left.every(value => Number.isFinite(value)) &&
          filter.right.every(value => Number.isFinite(value)),
      ).toBe(true)
      expect(
        filter.left.some(value => Math.abs(value) > 1e-6) &&
          filter.right.some(value => Math.abs(value) > 1e-6),
      ).toBe(true)
    }
  })

  it('serializes sixteen float channels in speaker/ear order', () => {
    const filters: SpatialSpeakerFilter[] = Array.from(
      { length: 8 },
      (_, index) => {
        const left = new Float32Array(4)
        const right = new Float32Array(4)
        left[0] = index + 1
        right[0] = -(index + 1)
        return { left, right }
      },
    )
    const wav = buildSpatialWav(filters)
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    expect(wav).toHaveLength(56 + 4 * 16 * 4)
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE')
    expect(view.getUint16(20, true)).toBe(3)
    expect(view.getUint16(22, true)).toBe(16)
    expect(view.getUint32(24, true)).toBe(48000)
    expect(view.getUint16(34, true)).toBe(32)
    expect(view.getUint32(44, true)).toBe(4)
    expect(view.getUint32(52, true)).toBe(4 * 16 * 4)
    const samples = Array.from({ length: 16 }, (_, channel) =>
      view.getFloat32(56 + channel * 4, true),
    )
    expect(samples[0]).toBe(1)
    expect(samples[1]).toBe(-1)
    expect(samples[14]).toBe(8)
    expect(samples[15]).toBe(-8)
  })

  it('rejects mismatched filter lengths and keeps a unit fractional kernel', () => {
    expect(() =>
      buildSpatialWav([
        { left: new Float32Array(2), right: new Float32Array(3) },
      ]),
    ).toThrow('invalid-spatial-filters')
    const integer = fractionalDelayKernel(0)
    expect(Array.from(integer).reduce((sum, value) => sum + value, 0)).toBe(1)
    const half = fractionalDelayKernel(0.5)
    expect(Array.from(half).reduce((sum, value) => sum + value, 0)).toBeCloseTo(
      1,
      5,
    )
  })

  it('uses directions on the unit sphere', () => {
    const [x, y, z] = directionVector(90, 0)
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 12)
    expect(x).toBeCloseTo(0, 12)
    expect(y).toBeCloseTo(1, 12)
    expect(z).toBeCloseTo(0, 12)
  })
})
