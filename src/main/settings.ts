import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import {
  CUSTOM_PROFILE_ID,
  DEFAULT_EQ_CONFIG,
  EQ_CORRECTIONS,
  EQ_MAX_GAIN,
  EQ_MIN_GAIN,
  EQ_PROFILE_FREQS,
  type EqConfig,
  findEqProfile,
} from '../shared/eq.ts'
import {
  type AppSettingsView,
  LIGHTING_EFFECTS,
  type LightingConfig,
  type Locale,
  MAX_COLOURS,
} from '../shared/types.ts'

export const eqConfigSchema = z.object({
  enabled: z.boolean(),
  profileId: z.string().min(1),
  correction: z.enum(EQ_CORRECTIONS),
  customGains: z
    .array(z.number().min(EQ_MIN_GAIN).max(EQ_MAX_GAIN))
    .length(EQ_PROFILE_FREQS.length),
})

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
  eq: eqConfigSchema.default({
    ...DEFAULT_EQ_CONFIG,
    customGains: [...DEFAULT_EQ_CONFIG.customGains],
  }),
})

const DEFAULT_SETTINGS: AppSettingsView = {
  locale: 'pt-BR',
  lighting: null,
  eq: { ...DEFAULT_EQ_CONFIG, customGains: [...DEFAULT_EQ_CONFIG.customGains] },
}

function normalizeLighting(config: LightingConfig): LightingConfig {
  return {
    ...config,
    colours: config.colours.map(colour => colour.toLowerCase()),
  }
}

function normalizeEq(config: EqConfig): EqConfig {
  const known =
    config.profileId === CUSTOM_PROFILE_ID ||
    Boolean(findEqProfile(config.profileId))
  return {
    enabled: config.enabled,
    profileId: known ? config.profileId : 'flat',
    correction: config.correction,
    customGains: [...config.customGains],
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
      eq: {
        ...this.state.eq,
        customGains: [...this.state.eq.customGains],
      },
    }
  }

  setEq(config: EqConfig): void {
    const normalized = normalizeEq(config)
    this.state = {
      ...this.state,
      eq: normalized,
    }
    this.save()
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
        eq: normalizeEq(parsed.eq),
      }
    } catch {
      return {
        ...DEFAULT_SETTINGS,
        eq: {
          ...DEFAULT_SETTINGS.eq,
          customGains: [...DEFAULT_SETTINGS.eq.customGains],
        },
      }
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
