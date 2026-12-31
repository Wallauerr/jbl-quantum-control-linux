import { join } from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { EqualizerService } from './audio/equalizer.ts'
import { SpatialService } from './audio/spatial.ts'
import { HeadsetService } from './hardware/service.ts'
import { registerIpc } from './ipc.ts'
import { SettingsStore } from './settings.ts'
import { createTray, type TrayController } from './tray.ts'

app.disableHardwareAcceleration()

const userDataOverride = process.env.QC_USER_DATA
if (userDataOverride) app.setPath('userData', userDataOverride)

let mainWindow: BrowserWindow | null = null
let service: HeadsetService | null = null
let equalizer: EqualizerService | null = null
let spatial: SpatialService | null = null
let trayController: TrayController | null = null
let quitting = false

function resourcePath(file: string): string {
  return app.isPackaged
    ? join(process.resourcesPath, file)
    : join(__dirname, '../../resources', file)
}

function showWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1040,
    height: 760,
    minWidth: 760,
    minHeight: 560,
    title: 'Quantum Control',
    backgroundColor: '#00000000',
    transparent: true,
    frame: false,
    icon: resourcePath('icon.png'),
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  mainWindow = win
  win.setMenuBarVisibility(false)

  const reveal = () => {
    if (!win.isDestroyed() && !win.isVisible()) win.show()
  }
  win.once('ready-to-show', reveal)
  win.webContents.once('did-finish-load', reveal)

  win.on('close', event => {
    if (!quitting) {
      event.preventDefault()
      win.hide()
    }
  })

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  win.on('maximize', () => {
    win.webContents.send('win:maximized', true)
  })

  win.on('unmaximize', () => {
    win.webContents.send('win:maximized', false)
  })

  ipcMain.handle('win:minimize', () => win.minimize())
  ipcMain.handle('win:toggle-maximize', () => {
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.handle('win:close', () => win.close())
  ipcMain.handle('win:get-bounds', () => win.getBounds())
  ipcMain.on('win:set-bounds', (_event, bounds) => {
    if (win.isDestroyed() || win.isMaximized()) return
    const current = win.getBounds()
    const x = Math.round(bounds?.x ?? current.x)
    const y = Math.round(bounds?.y ?? current.y)
    const width = Math.max(760, Math.round(bounds?.width ?? current.width))
    const height = Math.max(560, Math.round(bounds?.height ?? current.height))
    win.setBounds({ x, y, width, height })
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.webContents.on('console-message', (_event, _level, message) => {
      console.log('[renderer]', message)
    })
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()
if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showWindow()
  })

  app.whenReady().then(() => {
    const settings = new SettingsStore(
      join(app.getPath('userData'), 'settings.json'),
    )
    const headsetService = new HeadsetService(settings)
    service = headsetService
    const eqService = new EqualizerService(settings)
    equalizer = eqService
    const spatialService = new SpatialService(settings)
    spatial = spatialService

    registerIpc({
      service: headsetService,
      equalizer: eqService,
      spatial: spatialService,
      settings,
      onLocaleChanged: () => trayController?.refreshLocale(),
    })

    headsetService.subscribe(snapshot => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('device:state', snapshot)
      }
    })

    eqService.subscribe(snapshot => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('eq:state', snapshot)
      }
    })

    spatialService.subscribe(snapshot => {
      eqService.setCorrectionSuppressed(
        snapshot.status === 'running' || snapshot.status === 'starting',
      )
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('spatial:state', snapshot)
      }
    })

    createWindow()
    trayController = createTray({
      service: headsetService,
      settings,
      iconPath: resourcePath('tray.png'),
      onOpen: showWindow,
      onQuit: () => {
        quitting = true
        app.quit()
      },
    })
    headsetService.start()
    eqService.start()
    spatialService.start()
  })

  app.on('before-quit', () => {
    quitting = true
    service?.stop()
    equalizer?.stop()
    spatial?.stop()
    trayController?.destroy()
  })
}
