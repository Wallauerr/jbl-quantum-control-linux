import { describe, expect, it } from 'vitest'

import { lookupModel, QUANTUM_610_ID, VENDOR_ID } from '../src/shared/models.ts'

describe('model registry', () => {
  it('marks the Quantum 610 as verified with logo lighting and no noise control', () => {
    const model = lookupModel(QUANTUM_610_ID)
    expect(model?.name).toBe('Quantum 610 Wireless')
    expect(model?.verified).toBe(true)
    expect(model?.zones).toEqual(['logo'])
    expect(model?.features).toMatchObject({
      battery: true,
      microphone: true,
      dial: true,
      lights: true,
      lighting: true,
      sidetone: true,
      noiseControl: false,
    })
  })

  it('keeps other known models listed as unverified and unsupported yet', () => {
    const model = lookupModel(0x2069)
    expect(model?.name).toBe('Quantum 810 Wireless')
    expect(model?.verified).toBe(false)
    expect(model?.features).toBeNull()
    expect(lookupModel(0xffff)).toBeUndefined()
    expect(VENDOR_ID).toBe(0x0ecb)
  })
})
