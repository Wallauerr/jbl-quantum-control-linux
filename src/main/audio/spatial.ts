import {
  type ChildProcess,
  execFile,
  spawn,
  spawnSync,
} from 'node:child_process'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  normalizeSpatialConfig,
  SPATIAL_DATA_FILES,
  SPATIAL_ROOM_FILES,
  type SpatialConfig,
  type SpatialSnapshot,
  type SpatialStatus,
} from '../../shared/spatial.ts'
import type { SettingsStore } from '../settings.ts'
import {
  type EqTarget,
  findNodeId,
  parseTargetOutput,
} from './filter-config.ts'
import { buildSpatialWav, buildSpeakerFilters, parseHx3d } from './hx3d.ts'
import {
  buildSpatialConfig,
  findDefaultSinkName,
  SPATIAL_NODE_NAME,
} from './spatial-config.ts'

const START_TIMEOUT_MS = 5000
const WATCH_INTERVAL_MS = 5000
const RETRY_DELAY_MS = 10000

interface CommandResult {
  code: number
  stdout: string
  stderr: string
}

class SpatialError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

function runCommand(
  command: string,
  args: readonly string[],
): Promise<CommandResult> {
  return new Promise(resolve => {
    execFile(
      command,
      [...args],
      { encoding: 'utf8', timeout: 4000, maxBuffer: 32 * 1024 * 1024 },
      (error, stdout, stderr) => {
        let code = 0
        if (error) {
          const errorCode = (error as NodeJS.ErrnoException).code
          code = typeof errorCode === 'number' ? errorCode : 1
        }
        resolve({
          code,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? ''),
        })
      },
    )
  })
}

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function defaultSpatialDataDir(
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
): string {
  const dataHome = env.XDG_DATA_HOME?.trim()
  const base = dataHome || join(home, '.local', 'share')
  return join(base, 'quantum-control', 'hx3d')
}

export function resolveSpatialDataDir(
  configured: string,
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
): { dir: string; found: boolean } {
  const explicit = configured.trim()
  const dir = explicit || defaultSpatialDataDir(env, home)
  const found = SPATIAL_DATA_FILES.every(name => existsSync(join(dir, name)))
  return { dir, found }
}

export class SpatialService {
  private snapshot: SpatialSnapshot
  private listeners = new Set<(snapshot: SpatialSnapshot) => void>()
  private child: ChildProcess | null = null
  private targetNodeName: string | null = null
  private graphKey: string | null = null
  private restoreSinkId: number | null = null
  private pendingDefault = false
  private queue: Promise<void> = Promise.resolve()
  private watcher: NodeJS.Timeout | null = null
  private watcherBusy = false
  private stopped = false
  private retryAt = 0
  private readonly runtimeDir: string
  private readonly configPath: string
  private readonly wavPath: string
  private readonly logPath: string

  constructor(
    private readonly settings: SettingsStore,
    runtimeDir = join(
      process.env.XDG_RUNTIME_DIR ?? tmpdir(),
      'quantum-control',
    ),
  ) {
    this.runtimeDir = runtimeDir
    this.configPath = join(runtimeDir, 'spatial.conf')
    this.wavPath = join(runtimeDir, 'spatial.wav')
    this.logPath = join(runtimeDir, 'spatial.log')
    const config = normalizeSpatialConfig(settings.get().spatial)
    const data = resolveSpatialDataDir(config.dataDir)
    this.snapshot = {
      config,
      status: 'off',
      error: null,
      dataFound: data.found,
      dataDir: data.found ? data.dir : null,
    }
    if (config.enabled) this.pendingDefault = true
  }

  getSnapshot(): SpatialSnapshot {
    return {
      config: { ...this.snapshot.config },
      status: this.snapshot.status,
      error: this.snapshot.error,
      dataFound: this.snapshot.dataFound,
      dataDir: this.snapshot.dataDir,
    }
  }

  subscribe(listener: (snapshot: SpatialSnapshot) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start(): void {
    if (this.watcher) return
    this.stopped = false
    this.watcher = setInterval(() => {
      void this.watch()
    }, WATCH_INTERVAL_MS)
    this.watcher.unref?.()
    void this.enqueue(async () => {
      await this.sync()
    })
  }

  stop(): void {
    this.stopped = true
    if (this.watcher) clearInterval(this.watcher)
    this.watcher = null
    this.stopChild()
    this.targetNodeName = null
    this.graphKey = null
    if (this.restoreSinkId !== null) {
      try {
        spawnSync('wpctl', ['set-default', String(this.restoreSinkId)], {
          timeout: 1500,
          stdio: 'ignore',
        })
      } catch {}
    }
    this.restoreSinkId = null
    this.pendingDefault = false
  }

  setEnabled(enabled: boolean): Promise<SpatialSnapshot> {
    return this.updateConfig({ enabled })
  }

  updateConfig(patch: Partial<SpatialConfig>): Promise<SpatialSnapshot> {
    return this.enqueue(async () => {
      const current = normalizeSpatialConfig(this.settings.get().spatial)
      const next = normalizeSpatialConfig({ ...current, ...patch })
      const enabling = next.enabled && !current.enabled
      this.settings.setSpatial(next)
      this.update({ config: next })
      this.refreshData()
      this.retryAt = 0
      if (enabling) this.pendingDefault = true
      await this.sync()
      return this.getSnapshot()
    })
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private watch(): void {
    if (this.stopped || this.watcherBusy) return
    const state = this.snapshot
    if (!state.config.enabled) {
      if (this.child || this.restoreSinkId !== null || state.status !== 'off') {
        this.scheduleWatchSync()
      }
      return
    }
    if (state.status === 'error') {
      if (Date.now() >= this.retryAt) this.scheduleWatchSync()
      return
    }
    if (state.status === 'starting') return
    this.scheduleWatchSync()
  }

  private scheduleWatchSync(): void {
    this.watcherBusy = true
    void this.enqueue(async () => {
      await this.sync()
    }).finally(() => {
      this.watcherBusy = false
    })
  }

  private refreshData(): void {
    const data = resolveSpatialDataDir(this.snapshot.config.dataDir)
    this.update({
      dataFound: data.found,
      dataDir: data.found ? data.dir : null,
    })
  }

  private async sync(): Promise<void> {
    if (this.stopped) return
    this.refreshData()
    const config = this.snapshot.config
    if (!config.enabled) {
      await this.stopGraph(true)
      this.pendingDefault = false
      this.graphKey = null
      this.setStatus('off', null)
      return
    }
    try {
      if (!this.snapshot.dataFound || !this.snapshot.dataDir) {
        throw new SpatialError('data-missing')
      }
      const dump = await this.dumpGraph()
      if (!dump) throw new SpatialError('pipewire-unavailable')
      const target = parseTargetOutput(dump)
      if (!target) throw new SpatialError('target-missing')
      const key = `${config.roomType}|${config.headSizeCm}|${this.snapshot.dataDir}`
      const nodeId = findNodeId(dump, SPATIAL_NODE_NAME)
      const running = Boolean(
        this.child &&
          this.child.exitCode === null &&
          nodeId !== null &&
          this.targetNodeName === target.nodeName &&
          this.graphKey === key,
      )
      if (!running) {
        const wasDefault = await this.isDefaultSink(SPATIAL_NODE_NAME)
        if (wasDefault || this.restoreSinkId !== null) {
          this.pendingDefault = true
        }
        await this.startGraph(target, config, key)
      }
      if (this.pendingDefault) {
        const current = await this.dumpGraph()
        const spatialId = current
          ? findNodeId(current, SPATIAL_NODE_NAME)
          : null
        if (spatialId === null) throw new SpatialError('start-failed')
        const ok = await this.setDefaultSink(spatialId)
        if (!ok) throw new SpatialError('set-default-failed')
        this.restoreSinkId = target.nodeId
        this.pendingDefault = false
      }
      this.markRunning()
    } catch (error) {
      await this.stopGraph(true)
      this.graphKey = null
      const code = error instanceof SpatialError ? error.code : 'filter-failed'
      this.setStatus('error', code)
      this.retryAt = Date.now() + RETRY_DELAY_MS
      if (this.snapshot.config.enabled) this.pendingDefault = true
    }
  }

  private markRunning(): void {
    this.retryAt = 0
    this.setStatus('running', null)
  }

  private async startGraph(
    target: EqTarget,
    config: SpatialConfig,
    key: string,
  ): Promise<void> {
    this.stopChild()
    this.graphKey = null
    const dataDir = this.snapshot.dataDir
    if (!dataDir) throw new SpatialError('data-missing')
    const source = join(dataDir, SPATIAL_ROOM_FILES[config.roomType])
    let wav: Uint8Array
    try {
      const buffer = readFileSync(source)
      const dataset = parseHx3d(buffer)
      const filters = buildSpeakerFilters(dataset, config.headSizeCm)
      wav = buildSpatialWav(filters)
    } catch {
      const exists = existsSync(source)
      throw new SpatialError(exists ? 'data-invalid' : 'data-missing')
    }
    mkdirSync(this.runtimeDir, { recursive: true, mode: 0o700 })
    writeFileSync(this.wavPath, wav)
    writeFileSync(
      this.configPath,
      buildSpatialConfig(SPATIAL_NODE_NAME, target.nodeName, this.wavPath),
      'utf8',
    )
    this.setStatus('starting', null)
    let logFd: number | null = null
    try {
      logFd = openSync(this.logPath, 'w')
    } catch {}
    let child: ChildProcess
    try {
      child = spawn('pipewire', ['-c', this.configPath], {
        stdio: ['ignore', 'ignore', logFd ?? 'ignore'],
        env: process.env,
      })
    } catch {
      if (logFd !== null) closeSync(logFd)
      throw new SpatialError('pipewire-missing')
    }
    if (logFd !== null) closeSync(logFd)
    this.child = child
    let spawnError: string | null = null
    let exited = false
    child.once('error', error => {
      const code = (error as NodeJS.ErrnoException).code
      spawnError = code === 'ENOENT' ? 'pipewire-missing' : 'start-failed'
      exited = true
    })
    child.once('exit', () => {
      exited = true
      if (this.child === child) {
        this.child = null
        this.graphKey = null
        this.targetNodeName = null
      }
    })
    const deadline = Date.now() + START_TIMEOUT_MS
    while (Date.now() < deadline) {
      if (spawnError) {
        this.stopChild()
        throw new SpatialError(spawnError)
      }
      if (exited || child.exitCode !== null) {
        this.stopChild()
        throw new SpatialError('filter-failed')
      }
      const dump = await this.dumpGraph()
      if (dump && findNodeId(dump, SPATIAL_NODE_NAME) !== null) {
        this.targetNodeName = target.nodeName
        this.graphKey = key
        return
      }
      await wait(100)
    }
    this.stopChild()
    throw new SpatialError('start-timeout')
  }

  private async stopGraph(restoreDefault: boolean): Promise<void> {
    const wasDefault = restoreDefault
      ? await this.isDefaultSink(SPATIAL_NODE_NAME)
      : false
    this.stopChild()
    this.targetNodeName = null
    if (restoreDefault) {
      if (wasDefault) {
        const dump = await this.dumpGraph()
        const target = dump ? parseTargetOutput(dump) : null
        if (target) await this.setDefaultSink(target.nodeId)
      }
      this.restoreSinkId = null
    }
  }

  private async isDefaultSink(name: string): Promise<boolean> {
    const dump = await this.dumpGraph()
    if (!dump) return false
    return findDefaultSinkName(dump) === name
  }

  private async setDefaultSink(nodeId: number): Promise<boolean> {
    const result = await runCommand('wpctl', ['set-default', String(nodeId)])
    return result.code === 0
  }

  private async dumpGraph(): Promise<unknown[] | null> {
    const result = await runCommand('pw-dump', [])
    if (result.code !== 0) return null
    try {
      const parsed: unknown = JSON.parse(result.stdout)
      return Array.isArray(parsed) ? parsed : null
    } catch {
      return null
    }
  }

  private stopChild(): void {
    const child = this.child
    this.child = null
    this.graphKey = null
    if (!child) return
    try {
      child.kill('SIGTERM')
    } catch {}
    const timer = setTimeout(() => {
      try {
        if (child.exitCode === null) child.kill('SIGKILL')
      } catch {}
    }, 1000)
    timer.unref?.()
  }

  private setStatus(status: SpatialStatus, error: string | null): void {
    this.update({ status, error })
  }

  private update(patch: {
    config?: SpatialConfig
    status?: SpatialStatus
    error?: string | null
    dataFound?: boolean
    dataDir?: string | null
  }): void {
    const next: SpatialSnapshot = {
      config: patch.config ? { ...patch.config } : { ...this.snapshot.config },
      status: patch.status ?? this.snapshot.status,
      error: patch.error === undefined ? this.snapshot.error : patch.error,
      dataFound: patch.dataFound ?? this.snapshot.dataFound,
      dataDir:
        patch.dataDir === undefined ? this.snapshot.dataDir : patch.dataDir,
    }
    if (JSON.stringify(next) === JSON.stringify(this.snapshot)) return
    this.snapshot = next
    for (const listener of this.listeners) listener(this.getSnapshot())
  }
}
