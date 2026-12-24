export type ModelFamily =
  | 'flagship'
  | 'mid-range'
  | 'wired'
  | 'earbuds'
  | 'microphone'

export type LightZone = 'logo' | 'ring' | 'notch'

export interface ModelFeatures {
  readonly battery: boolean
  readonly microphone: boolean
  readonly dial: boolean
  readonly lights: boolean
  readonly lighting: boolean
  readonly sidetone: boolean
  readonly noiseControl: boolean
}

export interface QuantumModel {
  readonly name: string
  readonly family: ModelFamily
  readonly usbIds: readonly number[]
  readonly zones: readonly LightZone[]
  readonly verified: boolean
  readonly features: ModelFeatures | null
}

export const VENDOR_ID = 0x0ecb

export const QUANTUM_610_ID = 0x205c

const QUANTUM_610_FEATURES: ModelFeatures = {
  battery: true,
  microphone: true,
  dial: true,
  lights: true,
  lighting: true,
  sidetone: true,
  noiseControl: false,
}

export const MODELS: readonly QuantumModel[] = [
  {
    name: 'Quantum 810 Wireless',
    family: 'flagship',
    usbIds: [0x2069],
    zones: ['logo', 'ring'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 800',
    family: 'flagship',
    usbIds: [0x1f47, 0x203e],
    zones: ['logo', 'ring'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 850 Wireless',
    family: 'flagship',
    usbIds: [0x219a, 0x219b, 0x219c],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 910 Wireless',
    family: 'flagship',
    usbIds: [0x2088, 0x209c],
    zones: ['logo', 'ring', 'notch'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 910P Console Wireless',
    family: 'flagship',
    usbIds: [0x20a2, 0x20a4],
    zones: ['logo', 'ring', 'notch'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 910X Wireless for Xbox',
    family: 'flagship',
    usbIds: [0x209d, 0x209f, 0x2147, 0x214a],
    zones: ['logo', 'ring', 'notch'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 950 Wireless',
    family: 'flagship',
    usbIds: [0x2127, 0x2128, 0x2129],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 950X Wireless',
    family: 'flagship',
    usbIds: [0x2141],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 950X Wireless for Xbox',
    family: 'flagship',
    usbIds: [0x213e, 0x2140],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum One',
    family: 'flagship',
    usbIds: [0x1f48, 0x203a, 0x20c2],
    zones: ['logo', 'ring', 'notch'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 350 Wireless',
    family: 'mid-range',
    usbIds: [0x2047, 0x206b, 0x20b2],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 360 Wireless',
    family: 'mid-range',
    usbIds: [0x2115],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 360P Console Wireless',
    family: 'mid-range',
    usbIds: [0x20ab],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 360X Wireless for Xbox',
    family: 'mid-range',
    usbIds: [0x20a5, 0x2142],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 520 Wireless',
    family: 'mid-range',
    usbIds: [0x218d, 0x218e],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 520X Wireless for Xbox',
    family: 'mid-range',
    usbIds: [0x21a7, 0x21a9],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 600',
    family: 'mid-range',
    usbIds: [0x1f46, 0x203c],
    zones: ['logo'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 610 Wireless',
    family: 'mid-range',
    usbIds: [QUANTUM_610_ID],
    zones: ['logo'],
    verified: true,
    features: QUANTUM_610_FEATURES,
  },
  {
    name: 'Quantum 650 Wireless',
    family: 'mid-range',
    usbIds: [0x2125, 0x2126],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 650X Wireless for Xbox',
    family: 'mid-range',
    usbIds: [0x213b, 0x213d],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 50C',
    family: 'wired',
    usbIds: [0x2112],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 300',
    family: 'wired',
    usbIds: [0x1f52],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum 400',
    family: 'wired',
    usbIds: [0x1f4c, 0x2039, 0x20ee],
    zones: ['logo'],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum TWS',
    family: 'earbuds',
    usbIds: [0x208a, 0x209b],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum TWS Air',
    family: 'earbuds',
    usbIds: [0x20be],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum Stream',
    family: 'microphone',
    usbIds: [0x205f],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum Stream Studio',
    family: 'microphone',
    usbIds: [0x20b0],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum Stream Talk',
    family: 'microphone',
    usbIds: [0x20af],
    zones: [],
    verified: false,
    features: null,
  },
  {
    name: 'Quantum Stream Wireless',
    family: 'microphone',
    usbIds: [0x20ed],
    zones: [],
    verified: false,
    features: null,
  },
]

export function lookupModel(productId: number): QuantumModel | undefined {
  return MODELS.find(model => model.usbIds.includes(productId))
}
