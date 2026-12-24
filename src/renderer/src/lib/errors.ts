import type { MessageKey } from './i18n.tsx'

const KNOWN_CODES = [
  'no-dongle',
  'no-access',
  'unverified',
  'headset-off',
  'protocol',
  'io',
] as const

export function errorKey(error: unknown): MessageKey {
  const message = error instanceof Error ? error.message : String(error)
  const normalized = message
    .replace(/^Error invoking remote method '[^']+':\s*/i, '')
    .replace(/^Error:\s*/i, '')
    .trim()
  const code = KNOWN_CODES.find(item => normalized.includes(item))
  return code ? `errors.${code}` : 'errors.unknown'
}
