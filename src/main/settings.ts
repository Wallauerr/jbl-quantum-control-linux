import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import {
  type AppSettingsView,
  LIGHTING_EFFECTS,
  type LightingConfig,
  type Locale,
  MAX_COLOURS,
} from '../shared/types.ts'

export const lightingConfigSchema = z.object({
  presetId: z.string().nullable(),
  effect: z.enum(LIGHTING_EFFECTS),
  speed: z.number().int().min(25).max(100),
  brightness: z.number().int().min(0).max(100),
  colours: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .min(1)
    .max(MAX_COLOURS),
})

const settingsSchema = z.object({
  locale: z.enum(['pt-BR', 'en-US']).default('pt-BR'),
  lighting: lightingConfigSchema.nullable().default(null),
})

const DEFAULT_SETTINGS: AppSettingsView = {
  locale: 'pt-BR',
  lighting: null,
}

function normalizeLighting(config: LightingConfig): LightingConfig {
  return {
    ...config,
    colours: config.colours.map(colour => colour.toLowerCase()),
  }
}

export class SettingsStore {
  private state: AppSettingsView

  constructor(private readonly filePath: string) {
    this.state = this.load()
  }

  get(): AppSettingsView {
    return {
      locale: this.state.locale,
      lighting: this.state.lighting
        ? {
            ...this.state.lighting,
            colours: [...this.state.lighting.colours],
          }
        : null,
    }
  }

  setLighting(config: LightingConfig | null): void {
    this.state = {
      ...this.state,
      lighting: config ? normalizeLighting(config) : null,
    }
    this.save()
  }

  setLocale(locale: Locale): void {
    this.state = { ...this.state, locale }
    this.save()
  }

  private load(): AppSettingsView {
    try {
      const raw = JSON.parse(readFileSync(this.filePath, 'utf8'))
      const parsed = settingsSchema.parse(raw)
      return {
        locale: parsed.locale,
        lighting: parsed.lighting ? normalizeLighting(parsed.lighting) : null,
      }
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true })
      const tmp = `${this.filePath}.tmp`
      writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8')
      renameSync(tmp, this.filePath)
    } catch {}
  }
}
