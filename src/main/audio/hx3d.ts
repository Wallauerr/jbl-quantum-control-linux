export const HX3D_SAMPLE_RATE = 48000
export const HX3D_SPEED_OF_SOUND = 343
export const HX3D_REFERENCE_SAMPLES = 140
export const HX3D_DISTANCE_METERS = 1
export const HX3D_FILTER_PAD = 256
export const HX3D_BASE_DELAY_SAMPLES = 16
const DELAY_KERNEL_RADIUS = 16

/**
 * Speaker layout used by the Dolby 7.1 profile in QuantumENGINE's
 * SpeakerConfig.xml. Azimuth 0 is front, positive angles turn left; the
 * channel order matches PipeWire's FL FR FC LFE RL RR SL SR.
 */
export const SPATIAL_SPEAKERS: readonly {
  channel: string
  azimuth: number
  elevation: number
}[] = [
  { channel: 'FL', azimuth: 30, elevation: 0 },
  { channel: 'FR', azimuth: 330, elevation: 0 },
  { channel: 'FC', azimuth: 0, elevation: 0 },
  { channel: 'LFE', azimuth: 20, elevation: 0 },
  { channel: 'RL', azimuth: 150, elevation: 0 },
  { channel: 'RR', azimuth: 210, elevation: 0 },
  { channel: 'SL', azimuth: 90, elevation: 0 },
  { channel: 'SR', azimuth: 270, elevation: 0 },
]

export interface Hx3dTriangle {
  directions: [number, number, number]
  inverse: readonly number[]
}

export interface Hx3dFile {
  tag: string
  sampleRate: number
  irLength: number
  azimuths: Float32Array
  elevations: Float32Array
  triangles: readonly Hx3dTriangle[]
  buffer: Uint8Array
  filtersOffset: number
}

export interface Hx3dFilterPair {
  left: Float32Array
  right: Float32Array
}

export interface SpatialSpeakerFilter {
  left: Float32Array
  right: Float32Array
}

export interface VbapGains {
  directions: number[]
  gains: number[]
}

function readFloats(
  view: DataView,
  offset: number,
  count: number,
): Float32Array {
  const values = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    values[i] = view.getFloat32(offset + i * 4, true)
  }
  return values
}

export function parseHx3d(buffer: Uint8Array): Hx3dFile {
  if (buffer.byteLength < 32) throw new Error('invalid-hx3d')
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  const magic = String.fromCharCode(
    buffer[0] ?? 0,
    buffer[1] ?? 0,
    buffer[2] ?? 0,
    buffer[3] ?? 0,
  )
  if (magic !== 'HX3D') throw new Error('invalid-hx3d')
  const tagLength = view.getUint8(4)
  let offset = 5
  if (tagLength < 1 || tagLength > 128) throw new Error('invalid-hx3d')
  if (offset + tagLength + 8 > buffer.byteLength) {
    throw new Error('invalid-hx3d')
  }
  let tag = ''
  for (let i = 0; i < tagLength; i++) {
    tag += String.fromCharCode(buffer[offset + i] ?? 0)
  }
  offset += tagLength
  const count = view.getInt32(offset, true)
  offset += 4
  if (count < 3 || count > 4096) throw new Error('invalid-hx3d')
  if (offset + count * 8 + 8 > buffer.byteLength) {
    throw new Error('invalid-hx3d')
  }
  const azimuths = readFloats(view, offset, count)
  offset += count * 4
  const elevations = readFloats(view, offset, count)
  offset += count * 4
  const sampleRate = view.getInt32(offset, true)
  offset += 4
  const irLength = view.getInt32(offset, true)
  offset += 4
  if (sampleRate !== HX3D_SAMPLE_RATE || irLength < 16 || irLength > 32768) {
    throw new Error('invalid-hx3d')
  }
  const filtersOffset = offset
  const filterBytes = count * 2 * irLength * 4
  if (filtersOffset + filterBytes + 4 > buffer.byteLength) {
    throw new Error('invalid-hx3d')
  }
  offset += filterBytes
  const triangleCount = view.getInt32(offset, true)
  offset += 4
  if (triangleCount < 1 || triangleCount > count * 4) {
    throw new Error('invalid-hx3d')
  }
  if (offset + triangleCount * 48 > buffer.byteLength) {
    throw new Error('invalid-hx3d')
  }
  const triangles: Hx3dTriangle[] = []
  for (let i = 0; i < triangleCount; i++) {
    const a = view.getInt32(offset, true) - 1
    const b = view.getInt32(offset + 4, true) - 1
    const c = view.getInt32(offset + 8, true) - 1
    offset += 12
    if (a < 0 || b < 0 || c < 0 || a >= count || b >= count || c >= count) {
      throw new Error('invalid-hx3d')
    }
    const inverse: number[] = []
    for (let k = 0; k < 9; k++) {
      inverse.push(view.getFloat32(offset + k * 4, true))
    }
    offset += 36
    triangles.push({ directions: [a, b, c], inverse })
  }
  return {
    tag,
    sampleRate,
    irLength,
    azimuths,
    elevations,
    triangles,
    buffer,
    filtersOffset,
  }
}

export function readHx3dFilter(file: Hx3dFile, index: number): Hx3dFilterPair {
  if (index < 0 || index >= file.azimuths.length) {
    throw new Error('invalid-hx3d-index')
  }
  const view = new DataView(
    file.buffer.buffer,
    file.buffer.byteOffset,
    file.buffer.byteLength,
  )
  const start = file.filtersOffset + index * 2 * file.irLength * 4
  const left = readFloats(view, start, file.irLength)
  const right = readFloats(view, start + file.irLength * 4, file.irLength)
  return { left, right }
}

export function directionVector(
  azimuthDegrees: number,
  elevationDegrees: number,
): [number, number, number] {
  const azimuth = (azimuthDegrees * Math.PI) / 180
  const elevation = (elevationDegrees * Math.PI) / 180
  const horizontal = Math.cos(elevation)
  return [
    horizontal * Math.cos(azimuth),
    horizontal * Math.sin(azimuth),
    Math.sin(elevation),
  ]
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * VBAP gains for a loudspeaker direction using the precomputed inverse
 * matrices shipped in the HX3D datasets.
 */
export function findVbapGains(
  file: Hx3dFile,
  azimuthDegrees: number,
  elevationDegrees: number,
): VbapGains {
  const [x, y, z] = directionVector(azimuthDegrees, elevationDegrees)
  let chosen: Hx3dTriangle | null = null
  let chosenGains: [number, number, number] | null = null
  let fallback: Hx3dTriangle | null = null
  let fallbackGains: [number, number, number] | null = null
  let fallbackMin = Number.NEGATIVE_INFINITY
  for (const triangle of file.triangles) {
    const m = triangle.inverse
    const gains: [number, number, number] = [
      (m[0] ?? 0) * x + (m[1] ?? 0) * y + (m[2] ?? 0) * z,
      (m[3] ?? 0) * x + (m[4] ?? 0) * y + (m[5] ?? 0) * z,
      (m[6] ?? 0) * x + (m[7] ?? 0) * y + (m[8] ?? 0) * z,
    ]
    const minimum = Math.min(...gains)
    if (minimum > fallbackMin) {
      fallbackMin = minimum
      fallback = triangle
      fallbackGains = gains
    }
    if (minimum >= -1e-5) {
      chosen = triangle
      chosenGains = gains
      break
    }
  }
  const triangle = chosen ?? fallback
  const raw = chosenGains ?? fallbackGains
  if (!triangle || !raw) throw new Error('invalid-hx3d-vbap')
  const positive = raw.map(gain => Math.max(0, gain))
  const total = positive.reduce((sum, gain) => sum + gain, 0)
  if (total > 0) {
    return {
      directions: triangle.directions.filter(
        (_, index) => (positive[index] ?? 0) > 1e-6,
      ),
      gains: positive.map(gain => gain / total).filter(gain => gain > 1e-6),
    }
  }
  const nearest = nearestDirection(file, azimuthDegrees, elevationDegrees)
  return { directions: [nearest], gains: [1] }
}

function nearestDirection(
  file: Hx3dFile,
  azimuthDegrees: number,
  elevationDegrees: number,
): number {
  const [x, y, z] = directionVector(azimuthDegrees, elevationDegrees)
  let best = 0
  let bestDot = Number.NEGATIVE_INFINITY
  for (let i = 0; i < file.azimuths.length; i++) {
    const [vx, vy, vz] = directionVector(
      file.azimuths[i] ?? 0,
      file.elevations[i] ?? 0,
    )
    const dot = vx * x + vy * y + vz * z
    if (dot > bestDot) {
      bestDot = dot
      best = i
    }
  }
  return best
}

/**
 * Per-ear propagation delay of the HX3D ITD model for a unit vector to the
 * virtual loudspeaker. The model starts with the source one metre away and
 * subtracts the fixed 140-sample reference used by HX3D.
 */
export function earDelaysSeconds(
  azimuthDegrees: number,
  elevationDegrees: number,
  headDiameterMeters: number,
): { left: number; right: number } {
  const radius = headDiameterMeters / 2
  const [, y] = directionVector(azimuthDegrees, elevationDegrees)
  const delayFor = (dot: number): number => {
    const clamped = clamp(dot, -1, 1)
    const theta = Math.acos(clamped)
    const extra =
      theta <= Math.PI / 2
        ? radius * (1 - clamped)
        : radius * (theta + 1 - Math.PI / 2)
    return (
      (HX3D_DISTANCE_METERS + extra) / HX3D_SPEED_OF_SOUND -
      HX3D_REFERENCE_SAMPLES / HX3D_SAMPLE_RATE
    )
  }
  return { left: delayFor(y), right: delayFor(-y) }
}

export function fractionalDelayKernel(fraction: number): Float32Array {
  const length = DELAY_KERNEL_RADIUS * 2
  const kernel = new Float32Array(length)
  if (fraction < 1e-7 || fraction > 1 - 1e-7) {
    kernel[DELAY_KERNEL_RADIUS - 1] = 1
    return kernel
  }
  let total = 0
  for (let i = 0; i < length; i++) {
    const k = i - (DELAY_KERNEL_RADIUS - 1)
    const x = k - fraction
    const sinc = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)
    const window =
      Math.abs(x) < DELAY_KERNEL_RADIUS
        ? 0.5 * (1 + Math.cos((Math.PI * x) / DELAY_KERNEL_RADIUS))
        : 0
    kernel[i] = sinc * window
    total += kernel[i]
  }
  if (Math.abs(total) > 1e-9) {
    for (let i = 0; i < length; i++) kernel[i] = (kernel[i] ?? 0) / total
  }
  return kernel
}

function addDelayed(
  output: Float32Array,
  ir: Float32Array,
  gain: number,
  delaySamples: number,
  outputLength: number,
): void {
  const whole = Math.floor(delaySamples + 1e-9)
  const fraction = delaySamples - whole
  if (fraction < 1e-7) {
    const limit = Math.min(ir.length, outputLength - whole)
    for (let n = 0; n < limit; n++) {
      output[whole + n] = (output[whole + n] ?? 0) + (ir[n] ?? 0) * gain
    }
    return
  }
  const kernel = fractionalDelayKernel(fraction)
  const first = -(DELAY_KERNEL_RADIUS - 1)
  for (let i = 0; i < kernel.length; i++) {
    const weight = (kernel[i] ?? 0) * gain
    if (weight === 0) continue
    const shift = whole + first + i
    const start = Math.max(0, -shift)
    const end = Math.min(ir.length, outputLength - shift)
    for (let n = start; n < end; n++) {
      output[shift + n] = (output[shift + n] ?? 0) + (ir[n] ?? 0) * weight
    }
  }
}

/**
 * Builds the eight stereo (left/right ear) filters for the static 7.1
 * loudspeaker layout. Each speaker feed is VBAP-panned to the HX3D virtual
 * loudspeaker grid and every virtual loudspeaker is convolved with its
 * time-aligned HRTF/BRIR after applying the head-size dependent ITD delay.
 */
export function buildSpeakerFilters(
  file: Hx3dFile,
  headSizeCm: number,
): SpatialSpeakerFilter[] {
  const headDiameter = headSizeCm / 100
  const outputLength = file.irLength + HX3D_FILTER_PAD
  const filters: SpatialSpeakerFilter[] = []
  for (const speaker of SPATIAL_SPEAKERS) {
    const left = new Float32Array(outputLength)
    const right = new Float32Array(outputLength)
    const pan = findVbapGains(file, speaker.azimuth, speaker.elevation)
    pan.directions.forEach((direction, index) => {
      const gain = pan.gains[index] ?? 0
      if (gain <= 0) return
      const pair = readHx3dFilter(file, direction)
      const azimuth = file.azimuths[direction] ?? 0
      const elevation = file.elevations[direction] ?? 0
      const delays = earDelaysSeconds(azimuth, elevation, headDiameter)
      addDelayed(
        left,
        pair.left,
        gain,
        delays.left * HX3D_SAMPLE_RATE + HX3D_BASE_DELAY_SAMPLES,
        outputLength,
      )
      addDelayed(
        right,
        pair.right,
        gain,
        delays.right * HX3D_SAMPLE_RATE + HX3D_BASE_DELAY_SAMPLES,
        outputLength,
      )
    })
    filters.push({ left, right })
  }
  return filters
}

/**
 * Serializes the sixteen mono filters as a 32-bit float WAV. Channel order is
 * speaker * 2 + ear (L = 0, R = 1), matching spatial-config.ts.
 */
export function buildSpatialWav(
  filters: readonly SpatialSpeakerFilter[],
  sampleRate = HX3D_SAMPLE_RATE,
): Uint8Array {
  const channels = filters.length * 2
  const frames = filters[0]?.left.length ?? 0
  if (filters.length === 0) throw new Error('invalid-spatial-filters')
  for (const filter of filters) {
    if (filter.left.length !== frames || filter.right.length !== frames) {
      throw new Error('invalid-spatial-filters')
    }
  }
  const dataSize = frames * channels * 4
  const buffer = new Uint8Array(56 + dataSize)
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  const writeAscii = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i++) {
      buffer[offset + i] = text.charCodeAt(i)
    }
  }
  writeAscii(0, 'RIFF')
  view.setUint32(4, 48 + dataSize, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 3, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * channels * 4, true)
  view.setUint16(32, channels * 4, true)
  view.setUint16(34, 32, true)
  writeAscii(36, 'fact')
  view.setUint32(40, 4, true)
  view.setUint32(44, frames, true)
  writeAscii(48, 'data')
  view.setUint32(52, dataSize, true)
  let offset = 56
  for (let frame = 0; frame < frames; frame++) {
    for (const filter of filters) {
      view.setFloat32(offset, filter.left[frame] ?? 0, true)
      offset += 4
      view.setFloat32(offset, filter.right[frame] ?? 0, true)
      offset += 4
    }
  }
  return buffer
}
