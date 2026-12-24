import { devices, HID } from 'node-hid'
import { VENDOR_ID } from '../../shared/models.ts'

export interface DongleInfo {
  path: string
  vendorId: number
  productId: number
  product: string
  manufacturer: string
  serialNumber: string
}

export interface FeatureTransport {
  readonly path: string
  getFeature(reportId: number, length: number): number[]
  setFeature(data: number[]): void
  close(): void
}

export class AccessDeniedError extends Error {
  constructor() {
    super('ACCESS_DENIED')
    this.name = 'AccessDeniedError'
  }
}

export function discoverDongles(): DongleInfo[] {
  const found = new Map<string, DongleInfo>()
  for (const entry of devices()) {
    if (entry.vendorId !== VENDOR_ID || !entry.path) continue
    if (found.has(entry.path)) continue
    found.set(entry.path, {
      path: entry.path,
      vendorId: entry.vendorId,
      productId: entry.productId,
      product: entry.product ?? '',
      manufacturer: entry.manufacturer ?? '',
      serialNumber: entry.serialNumber ?? '',
    })
  }
  return [...found.values()]
}

export class NodeHidTransport implements FeatureTransport {
  readonly path: string
  private device: HID | null

  constructor(path: string) {
    this.path = path
    try {
      this.device = new HID(path)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (/permission|EACCES|access denied/i.test(message)) {
        throw new AccessDeniedError()
      }
      throw error
    }
  }

  getFeature(reportId: number, length: number): number[] {
    if (!this.device) throw new Error('DEVICE_CLOSED')
    return this.device.getFeatureReport(reportId, length)
  }

  setFeature(data: number[]): void {
    if (!this.device) throw new Error('DEVICE_CLOSED')
    this.device.sendFeatureReport(data)
  }

  close(): void {
    try {
      this.device?.close()
    } catch {}
    this.device = null
  }
}
