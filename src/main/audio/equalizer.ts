import { type ChildProcess, execFile, spawn } from 'node:child_process'
import { closeSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  EQ_SAMPLE_RATE,
  EQ_SLOTS,
  type EqConfig,
  type EqSnapshot,
  type EqStatus,
  eqChainCoefficients,
} from '../../shared/eq.ts'
import type { SettingsStore } from '../settings.ts'
import {
  buildFilterConfig,
  buildSetProps,
  EQ_NODE_NAME,
  type EqTarget,
  findNodeId,
  parseTargetOutput,
} from './filter-config.ts'

const START_TIMEOUT_MS = 5000
const WATCH_INTERVAL_MS = 5000
const RETRY_DELAY_MS = 10000

interface CommandResult {
  code: number
  stdout: string
  stderr: string
}

class EqualizerError extends Error {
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

function cloneConfig(config: EqConfig): EqConfig {
  return { ...config, customGains: [...config.customGains] }
}

export class EqualizerService {
  private snapshot: EqSnapshot
  private listeners = new Set<(snapshot: EqSnapshot) => void>()
  private child: ChildProcess | null = null
  private childTarget: string | null = null
  private queue: Promise<void> = Promise.resolve()
  private watcher: NodeJS.Timeout | null = null
  private watcherBusy = false
  private stopped = false
  private correctionSuppressed = false
  private retryAt = 0
  private readonly runtimeDir: string
  private readonly configPath: string
  private readonly logPath: string

  constructor(
    private readonly settings: SettingsStore,
    runtimeDir = join(
      process.env.XDG_RUNTIME_DIR ?? tmpdir(),
      'quantum-control',
    ),
  ) {
    this.runtimeDir = runtimeDir
    this.configPath = join(runtimeDir, 'eq.conf')
    this.logPath = join(runtimeDir, 'eq.log')
    this.snapshot = {
      config: cloneConfig(settings.get().eq),
      status: 'off',
      error: null,
    }
  }

  getSnapshot(): EqSnapshot {
    return {
      config: cloneConfig(this.snapshot.config),
      status: this.snapshot.status,
      error: this.snapshot.error,
    }
  }

  subscribe(listener: (snapshot: EqSnapshot) => void): () => void {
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
  }

  setConfig(config: EqConfig): Promise<EqSnapshot> {
    return this.enqueue(async () => {
      this.settings.setEq(config)
      const stored = this.settings.get().eq
      this.update({ config: cloneConfig(stored) })
      await this.sync()
      return this.getSnapshot()
    })
  }

  setCorrectionSuppressed(suppressed: boolean): void {
    if (this.correctionSuppressed === suppressed) return
    this.correctionSuppressed = suppressed
    void this.enqueue(async () => {
      await this.sync()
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

  private async watch(): Promise<void> {
    if (this.stopped || this.watcherBusy) return
    const state = this.snapshot
    if (!state.config.enabled) {
      if (this.child) this.scheduleWatchSync()
      return
    }
    if (state.status === 'error') {
      if (Date.now() >= this.retryAt) this.scheduleWatchSync()
      return
    }
    if (state.status === 'starting') return
    if (!this.child || this.child.exitCode !== null) {
      this.scheduleWatchSync()
    }
  }

  private scheduleWatchSync(): void {
    this.watcherBusy = true
    void this.enqueue(async () => {
      await this.sync()
    }).finally(() => {
      this.watcherBusy = false
    })
  }

  private async sync(): Promise<void> {
    if (this.stopped) return
    const config = this.snapshot.config
    if (!config.enabled) {
      this.stopChild()
      this.setStatus('off', null)
      return
    }
    try {
      const dump = await this.dumpGraph()
      if (!dump) throw new EqualizerError('pipewire-unavailable')
      const target = parseTargetOutput(dump)
      if (!target) throw new EqualizerError('target-missing')
      const chain = eqChainCoefficients(
        config,
        EQ_SLOTS,
        EQ_SAMPLE_RATE,
        this.correctionSuppressed,
      )
      const targetKey = `${target.card}|${target.profile}`
      if (
        this.child &&
        this.child.exitCode === null &&
        this.childTarget === targetKey
      ) {
        const nodeId = findNodeId(dump, EQ_NODE_NAME)
        if (nodeId !== null && (await this.setProps(nodeId, chain))) {
          this.markRunning()
          return
        }
      }
      await this.startFilter(target, chain)
      this.markRunning()
    } catch (error) {
      this.stopChild()
      const code =
        error instanceof EqualizerError ? error.code : 'filter-failed'
      this.setStatus('error', code)
      this.retryAt = Date.now() + RETRY_DELAY_MS
    }
  }

  private markRunning(): void {
    this.retryAt = 0
    this.setStatus('running', null)
  }

  private async startFilter(
    target: EqTarget,
    chain: ReturnType<typeof eqChainCoefficients>,
  ): Promise<void> {
    this.stopChild()
    mkdirSync(this.runtimeDir, { recursive: true, mode: 0o700 })
    writeFileSync(
      this.configPath,
      buildFilterConfig(EQ_NODE_NAME, target, chain),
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
      throw new EqualizerError('pipewire-missing')
    }
    if (logFd !== null) closeSync(logFd)
    this.child = child
    this.childTarget = `${target.card}|${target.profile}`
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
        this.childTarget = null
      }
    })
    const deadline = Date.now() + START_TIMEOUT_MS
    while (Date.now() < deadline) {
      if (spawnError) {
        this.stopChild()
        throw new EqualizerError(spawnError)
      }
      if (exited || child.exitCode !== null) {
        this.stopChild()
        throw new EqualizerError('filter-failed')
      }
      const dump = await this.dumpGraph()
      if (dump && findNodeId(dump, EQ_NODE_NAME) !== null) return
      await wait(100)
    }
    this.stopChild()
    throw new EqualizerError('start-timeout')
  }

  private async setProps(
    nodeId: number,
    chain: ReturnType<typeof eqChainCoefficients>,
  ): Promise<boolean> {
    const result = await runCommand('pw-cli', [
      'set-param',
      String(nodeId),
      'Props',
      buildSetProps(chain),
    ])
    if (result.code !== 0) return false
    return !/\berror\b/i.test(`${result.stdout}${result.stderr}`)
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
    this.childTarget = null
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

  private setStatus(status: EqStatus, error: string | null): void {
    this.update({ status, error })
  }

  private update(patch: {
    config?: EqConfig
    status?: EqStatus
    error?: string | null
  }): void {
    const next: EqSnapshot = {
      config: patch.config ? cloneConfig(patch.config) : this.snapshot.config,
      status: patch.status ?? this.snapshot.status,
      error: patch.error === undefined ? this.snapshot.error : patch.error,
    }
    if (JSON.stringify(next) === JSON.stringify(this.snapshot)) return
    this.snapshot = next
    for (const listener of this.listeners) listener(this.getSnapshot())
  }
}
