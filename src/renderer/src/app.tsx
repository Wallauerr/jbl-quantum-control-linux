import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { DevicePanel } from '@/components/device-panel'
import { EqPanel } from '@/components/eq-panel'
import { HeadsetFigure } from '@/components/headset-figure'
import { LightsPanel } from '@/components/lights-panel'
import { SoundPanel } from '@/components/sound-panel'
import { StatusHeader } from '@/components/status-header'
import { TitleBar } from '@/components/title-bar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { errorKey } from '@/lib/errors'
import { I18nProvider, useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { EqConfig, EqSnapshot } from '../../shared/eq'
import { DEFAULT_FACTORY_CONFIG } from '../../shared/presets'
import type { SpatialConfig, SpatialSnapshot } from '../../shared/spatial'
import type { DeviceSnapshot, LightingConfig, Locale } from '../../shared/types'

type TabId = 'sound' | 'lights' | 'eq' | 'device'

export function App() {
  const [snapshot, setSnapshot] = useState<DeviceSnapshot | null>(null)
  const [eq, setEq] = useState<EqSnapshot | null>(null)
  const [eqDraft, setEqDraft] = useState<EqConfig | null>(null)
  const [spatial, setSpatial] = useState<SpatialSnapshot | null>(null)
  const [locale, setLocale] = useState<Locale>('pt-BR')
  const [ready, setReady] = useState(false)
  const [maximized, setMaximized] = useState(false)
  const [draft, setDraft] = useState<LightingConfig>(DEFAULT_FACTORY_CONFIG)

  useEffect(() => {
    const api = window.api
    if (!api) {
      setReady(true)
      return
    }
    let cancelled = false
    Promise.all([
      api.getState(),
      api.getSettings(),
      api.getEqState(),
      api.getSpatialState(),
    ])
      .then(([state, settings, eqState, spatialState]) => {
        if (cancelled) return
        setSnapshot(state)
        setLocale(settings.locale)
        setDraft(state.lighting ?? DEFAULT_FACTORY_CONFIG)
        setEq(eqState)
        setEqDraft(eqState.config)
        setSpatial(spatialState)
      })
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    const offState = api.onState(state => setSnapshot(state))
    const offEq = api.onEqState(state => {
      setEq(state)
      setEqDraft(current =>
        current && JSON.stringify(current) === JSON.stringify(state.config)
          ? current
          : state.config,
      )
    })
    const offSpatial = api.onSpatialState(state => setSpatial(state))
    const offMax = api.onMaximized(setMaximized)
    return () => {
      cancelled = true
      offState()
      offEq()
      offSpatial()
      offMax()
    }
  }, [])

  useEffect(() => {
    if (snapshot?.lighting) setDraft(snapshot.lighting)
  }, [snapshot?.lighting])

  const handleLocaleChange = useCallback((next: Locale) => {
    setLocale(next)
    void window.api?.setLocale(next).catch(() => undefined)
  }, [])

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center rounded-[10px] border border-border bg-background text-[13px] text-muted-foreground">
        Carregando…
      </div>
    )
  }

  if (!snapshot || !eq || !eqDraft || !spatial || !window.api) {
    return (
      <div className="flex h-full items-center justify-center rounded-[10px] border border-border bg-background p-8 text-center text-[13px] text-muted-foreground">
        A API do Electron não está disponível.
      </div>
    )
  }

  return (
    <I18nProvider locale={locale} onLocaleChange={handleLocaleChange}>
      <AppShell
        snapshot={snapshot}
        draft={draft}
        onDraftChange={setDraft}
        eq={eq}
        eqDraft={eqDraft}
        onEqChange={setEq}
        onEqDraftChange={setEqDraft}
        spatial={spatial}
        onSpatialChange={setSpatial}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        maximized={maximized}
      />
    </I18nProvider>
  )
}

interface AppShellProps {
  snapshot: DeviceSnapshot
  draft: LightingConfig
  onDraftChange: (config: LightingConfig) => void
  eq: EqSnapshot
  eqDraft: EqConfig
  onEqChange: (snapshot: EqSnapshot) => void
  onEqDraftChange: (config: EqConfig) => void
  spatial: SpatialSnapshot
  onSpatialChange: (snapshot: SpatialSnapshot) => void
  locale: Locale
  onLocaleChange: (locale: Locale) => void
  maximized: boolean
}

function AppShell({
  snapshot,
  draft,
  onDraftChange,
  eq,
  eqDraft,
  onEqChange,
  onEqDraftChange,
  spatial,
  onSpatialChange,
  locale,
  onLocaleChange,
  maximized,
}: AppShellProps) {
  const { t } = useI18n()
  const [tab, setTab] = useState<TabId>('sound')

  async function applyEq(next: EqConfig): Promise<void> {
    onEqDraftChange(next)
    if (!window.api) return
    try {
      const result = await window.api.setEq(next)
      onEqChange(result)
      onEqDraftChange(result.config)
    } catch (error) {
      toast.error(t(errorKey(error)))
    }
  }

  async function applySpatial(patch: Partial<SpatialConfig>): Promise<void> {
    if (!window.api) return
    try {
      const result = await window.api.updateSpatialConfig(patch)
      onSpatialChange(result)
    } catch (error) {
      toast.error(t(errorKey(error)))
    }
  }

  async function chooseSpatialDataDir(): Promise<void> {
    if (!window.api) return
    try {
      const dir = await window.api.chooseSpatialDataDir()
      if (dir) await applySpatial({ dataDir: dir })
    } catch (error) {
      toast.error(t(errorKey(error)))
    }
  }

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden bg-background text-foreground',
        maximized
          ? 'rounded-none border-0'
          : 'rounded-[10px] border border-border/60 shadow-2xl',
      )}>
      <TitleBar locale={locale} onLocaleChange={onLocaleChange} />

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-[1060px] gap-6 px-5 pt-4 pb-8 min-[860px]:grid-cols-[minmax(320px,0.86fr)_minmax(420px,1.14fr)] min-[860px]:gap-10 min-[860px]:px-7 min-[860px]:pt-6">
          <aside className="flex min-w-0 flex-col gap-4 min-[860px]:sticky min-[860px]:top-4 min-[860px]:self-start">
            <StatusHeader snapshot={snapshot} />
            <HeadsetFigure lighting={draft} />
          </aside>

          <section className="min-w-0">
            <Tabs value={tab} onValueChange={value => setTab(value as TabId)}>
              <TabsList>
                <TabsTrigger value="sound">{t('tabs.sound')}</TabsTrigger>
                <TabsTrigger value="lights">{t('tabs.lights')}</TabsTrigger>
                <TabsTrigger value="eq">{t('tabs.eq')}</TabsTrigger>
                <TabsTrigger value="device">{t('tabs.device')}</TabsTrigger>
              </TabsList>

              <TabsContent value="sound" className="panel-in">
                <SoundPanel
                  snapshot={snapshot}
                  spatial={spatial}
                  onSpatialChange={patch => {
                    void applySpatial(patch)
                  }}
                  onChooseSpatialDataDir={() => {
                    void chooseSpatialDataDir()
                  }}
                />
              </TabsContent>
              <TabsContent value="lights" className="panel-in">
                <LightsPanel
                  snapshot={snapshot}
                  draft={draft}
                  onDraftChange={onDraftChange}
                />
              </TabsContent>
              <TabsContent value="eq" className="panel-in">
                <EqPanel
                  device={snapshot}
                  eq={eq}
                  draft={eqDraft}
                  onDraftChange={onEqDraftChange}
                  onApply={next => void applyEq(next)}
                />
              </TabsContent>
              <TabsContent value="device" className="panel-in">
                <DevicePanel snapshot={snapshot} />
              </TabsContent>
            </Tabs>
          </section>
        </div>
      </main>
    </div>
  )
}
