import { Loader2Icon, PlusIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { errorKey } from '@/lib/errors'
import { type MessageKey, useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { configFromPreset, LIGHTING_PRESETS } from '../../../shared/presets'
import {
  type DeviceSnapshot,
  LIGHTING_EFFECTS,
  type LightingConfig,
  type LightingEffect,
  type LightingPreset,
  MAX_COLOURS,
} from '../../../shared/types'
import { PanelCard } from './panel-card'
import { SegmentedControl } from './segmented-control'
import { Button } from './ui/button'
import { Slider } from './ui/slider'
import { Switch } from './ui/switch'

export interface LightsPanelProps {
  snapshot: DeviceSnapshot
  draft: LightingConfig
  onDraftChange: (config: LightingConfig) => void
}

const EXTRA_COLOURS = ['#a46bff', '#00ffff', '#ff0080', '#33ffcc', '#ff7f00']

function colourKey(colours: readonly string[], index: number): string {
  const colour = colours[index]
  const occurrence = colours
    .slice(0, index)
    .filter(item => item === colour).length
  return `${colour}-${occurrence}`
}

export function LightsPanel({
  snapshot,
  draft,
  onDraftChange,
}: LightsPanelProps) {
  const { t } = useI18n()
  const [powerPending, setPowerPending] = useState(false)
  const [applying, setApplying] = useState(false)
  const ready = snapshot.connection === 'ready'
  const lightsOn = snapshot.status.lightsOn === true

  const effectOptions = LIGHTING_EFFECTS.map(effect => ({
    value: effect,
    label: t(`lights.editor.effect.${effect}`),
  }))

  async function handlePower(checked: boolean): Promise<void> {
    if (powerPending || !window.api) return
    setPowerPending(true)
    try {
      await window.api.setLights(checked)
    } catch (error) {
      toast.error(t(errorKey(error)))
    } finally {
      setPowerPending(false)
    }
  }

  function update(patch: Partial<LightingConfig>): void {
    onDraftChange({ ...draft, ...patch, presetId: null })
  }

  function updateColour(index: number, colour: string): void {
    const colours = draft.colours.map((item, itemIndex) =>
      itemIndex === index ? colour.toLowerCase() : item,
    )
    update({ colours })
  }

  function addColour(): void {
    if (draft.colours.length >= MAX_COLOURS) return
    const next =
      EXTRA_COLOURS.find(colour => !draft.colours.includes(colour)) ?? '#ffffff'
    update({ colours: [...draft.colours, next] })
  }

  function removeColour(index: number): void {
    if (draft.colours.length <= 1) return
    update({
      colours: draft.colours.filter((_, itemIndex) => itemIndex !== index),
    })
  }

  function selectPreset(preset: LightingPreset): void {
    onDraftChange(configFromPreset(preset))
  }

  async function handleApply(): Promise<void> {
    if (applying || !window.api) return
    setApplying(true)
    try {
      await window.api.applyLighting(draft)
      toast.success(t('lights.editor.applied'))
    } catch (error) {
      toast.error(t(errorKey(error)))
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {!ready ? (
        <p className="text-xs text-muted-foreground">
          {t('common.requiresHeadset')}
        </p>
      ) : null}

      <PanelCard
        title={t('lights.power.title')}
        hint={t('lights.power.hint')}
        aside={
          <Switch
            aria-label={t('lights.power.title')}
            checked={lightsOn}
            disabled={!ready || powerPending}
            onCheckedChange={checked => void handlePower(checked)}
          />
        }
      />

      <PanelCard title={t('lights.presets.title')}>
        <div className="grid grid-cols-2 gap-2">
          {LIGHTING_PRESETS.map(preset => {
            const active = draft.presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                disabled={!ready}
                onClick={() => selectPreset(preset)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-45',
                  active
                    ? 'border-violet/60 bg-violet-soft'
                    : 'border-border bg-background/30 hover:border-line-strong hover:bg-secondary',
                )}>
                <span className="text-[13px] font-medium">
                  {t(preset.nameKey as MessageKey)}
                </span>
                <span className="flex items-center gap-1">
                  {preset.colours.slice(0, 3).map((colour, index) => (
                    <span
                      key={`${preset.id}-${colourKey(preset.colours, index)}`}
                      className="size-3 rounded-full border border-black/20"
                      style={{ backgroundColor: colour }}
                    />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </PanelCard>

      <PanelCard title={t('lights.editor.title')}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">
              {t('lights.editor.effect')}
            </span>
            <SegmentedControl
              ariaLabel={t('lights.editor.effect')}
              value={draft.effect}
              options={effectOptions}
              disabled={!ready}
              onChange={(effect: LightingEffect) => update({ effect })}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">
              {t('lights.editor.colours')}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {draft.colours.map((colour, index) => (
                <div
                  key={colourKey(draft.colours, index)}
                  className="group relative">
                  <input
                    type="color"
                    value={colour}
                    disabled={!ready}
                    aria-label={t('lights.editor.colour', { index: index + 1 })}
                    onChange={event => updateColour(index, event.target.value)}
                    className="size-8 cursor-pointer appearance-none rounded-full border border-line-strong bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-45 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
                  />
                  {draft.colours.length > 1 ? (
                    <button
                      type="button"
                      disabled={!ready}
                      aria-label={t('lights.editor.removeColour', {
                        index: index + 1,
                      })}
                      onClick={() => removeColour(index)}
                      className="absolute -top-1 -right-1 grid size-4 cursor-pointer place-items-center rounded-full border border-border bg-popover text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 disabled:cursor-default group-hover:opacity-100">
                      <XIcon className="size-2.5" />
                    </button>
                  ) : null}
                </div>
              ))}
              {draft.colours.length < MAX_COLOURS ? (
                <button
                  type="button"
                  disabled={!ready}
                  aria-label={t('lights.editor.addColour')}
                  onClick={addColour}
                  className="grid size-8 cursor-pointer place-items-center rounded-full border border-dashed border-line-strong text-muted-foreground transition-colors outline-none hover:border-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-45">
                  <PlusIcon className="size-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {t('lights.editor.speed')}
              </span>
              <span className="num text-xs text-muted-foreground">
                {draft.speed}
              </span>
            </div>
            <Slider
              aria-label={t('lights.editor.speed')}
              min={25}
              max={100}
              step={25}
              value={[draft.speed]}
              disabled={!ready}
              onValueChange={values => update({ speed: values[0] ?? 50 })}
            />
          </div>

          {draft.effect === 'solid' ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {t('lights.editor.brightness')}
                </span>
                <span className="num text-xs text-muted-foreground">
                  {draft.brightness}%
                </span>
              </div>
              <Slider
                aria-label={t('lights.editor.brightness')}
                min={0}
                max={100}
                step={5}
                value={[draft.brightness]}
                disabled={!ready}
                onValueChange={values =>
                  update({ brightness: values[0] ?? 100 })
                }
              />
            </div>
          ) : null}

          <Button
            type="button"
            className="w-full"
            disabled={!ready || applying}
            onClick={() => void handleApply()}>
            {applying ? <Loader2Icon className="size-4 animate-spin" /> : null}
            {applying ? t('lights.editor.applying') : t('lights.editor.apply')}
          </Button>
        </div>
      </PanelCard>

      <p className="px-1 text-xs text-pretty text-muted-foreground">
        {t('lights.editor.note')}
      </p>
    </div>
  )
}
