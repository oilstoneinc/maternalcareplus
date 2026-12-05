const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const DEFAULT_SERVER_URL =
  process.env.MATERNALCARE_SERVER_URL || 'https://maternalcareplus.vercel.app'
const HOSPITAL_ENTRY_PATH = '/dashboard/hospital'

let mainWindow = null
let settingsWindow = null
let tray = null
let isQuitting = false

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'hospital-data')
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return dir
}

function getConfigPath() {
  return path.join(getDataDir(), 'config.json')
}

function getSnapshotPath() {
  return path.join(getDataDir(), 'offline-snapshot.json')
}

function getQueuePath() {
  return path.join(getDataDir(), 'offline-queue.json')
}

function loadConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8')
    const parsed = JSON.parse(raw)
    return {
      serverUrl: parsed.serverUrl || DEFAULT_SERVER_URL,
      minimizeToTray: Boolean(parsed.minimizeToTray),
    }
  } catch {
    return {
      serverUrl: DEFAULT_SERVER_URL,
      minimizeToTray: false,
    }
  }
}

function saveConfig(next) {
  const merged = { ...loadConfig(), ...next }
  fs.writeFileSync(getConfigPath(), JSON.stringify(merged, null, 2), 'utf8')
  return merged
}

function normalizeBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed) return DEFAULT_SERVER_URL
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function getHospitalUrl() {
  const cfg = loadConfig()
  return `${normalizeBaseUrl(cfg.serverUrl)}${HOSPITAL_ENTRY_PATH}`
}

function isTrustedAppUrl(targetUrl, serverBaseUrl) {
  try {
    const parsed = new URL(targetUrl)
    const serverHost = new URL(normalizeBaseUrl(serverBaseUrl)).host
    return (
      parsed.host === serverHost ||
      parsed.host.endsWith('.clerk.accounts.dev') ||
      parsed.host.endsWith('.accounts.dev') ||
      parsed.host.endsWith('.clerk.com') ||
      parsed.host.startsWith('clerk.') ||
      parsed.host.startsWith('accounts.') ||
      parsed.host === 'accounts.google.com'
    )
  } catch {
    return false
  }
}

function buildAppMenu() {
  const template = [
    {
      label: 'Hospital Console',
      submenu: [
        {
          label: 'Reload Hospital Portal',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) mainWindow.loadURL(getHospitalUrl())
          },
        },
        {
          label: 'Open Offline Vault',
          click: () => {
            if (mainWindow) mainWindow.loadFile(path.join(__dirname, 'offline.html'))
          },
        },
        { type: 'separator' },
        {
          label: 'Print Current View / MCH Book',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow) mainWindow.webContents.print({ silent: false, printBackground: true })
          },
        },
        { type: 'separator' },
        {
          label: 'Server & App Settings...',
          accelerator: 'CmdOrCtrl+,',
          click: () => openSettingsWindow(),
        },
        { type: 'separator' },
        {
          label: 'Quit MaternalCare Plus',
          accelerator: 'Alt+F4',
          click: () => {
            isQuitting = true
            app.quit()
          },
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png')
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty()

  tray = new Tray(icon)
  tray.setToolTip('MaternalCare Plus Hospital')
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Hospital Console',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.focus()
        }
      },
    },
    {
      label: 'Server Settings',
      click: () => openSettingsWindow(),
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show()
      mainWindow.focus()
    }
  })
}

function openSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 500,
    height: 430,
    resizable: false,
    minimizable: false,
    maximizable: false,
    parent: mainWindow || undefined,
    modal: Boolean(mainWindow),
    title: 'Hospital Server Settings',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  settingsWindow.setMenuBarVisibility(false)
  settingsWindow.loadFile(path.join(__dirname, 'settings.html'))
}

function createMainWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png')

  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: 'MaternalCare Plus — Hospital Console',
    backgroundColor: '#F6F4F3',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  })

  buildAppMenu()

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const cfg = loadConfig()
    if (isTrustedAppUrl(url, cfg.serverUrl)) {
      return { action: 'allow' }
    }
    shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, validatedURL, isMainFrame) => {
    if (!isMainFrame) return
    // Ignore aborted navigations caused by redirects
    if (errorCode === -3) return
    if (validatedURL && validatedURL.startsWith('file://')) return
    mainWindow.loadFile(path.join(__dirname, 'offline.html'))
  })

  mainWindow.on('close', (event) => {
    const cfg = loadConfig()
    if (!isQuitting && cfg.minimizeToTray) {
      event.preventDefault()
      mainWindow.hide()
    }
  })

  mainWindow.loadURL(getHospitalUrl())
}

// IPC handlers
ipcMain.handle('offline:save-snapshot', async (_e, json) => {
  fs.writeFileSync(getSnapshotPath(), String(json || ''), 'utf8')
})

ipcMain.handle('offline:load-snapshot', async () => {
  try {
    return fs.readFileSync(getSnapshotPath(), 'utf8')
  } catch {
    return null
  }
})

ipcMain.handle('offline:save-queue', async (_e, json) => {
  fs.writeFileSync(getQueuePath(), String(json || '[]'), 'utf8')
})

ipcMain.handle('offline:load-queue', async () => {
  try {
    return fs.readFileSync(getQueuePath(), 'utf8')
  } catch {
    return null
  }
})

ipcMain.handle('app:print', async () => {
  if (mainWindow) {
    mainWindow.webContents.print({ silent: false, printBackground: true })
  }
})

ipcMain.handle('settings:open', async () => {
  openSettingsWindow()
})

ipcMain.handle('settings:get', async () => {
  return loadConfig()
})

ipcMain.handle('settings:set', async (_e, nextConfig) => {
  const saved = saveConfig({
    serverUrl: normalizeBaseUrl(nextConfig?.serverUrl),
    minimizeToTray: Boolean(nextConfig?.minimizeToTray),
  })
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.close()
  }
  if (mainWindow) {
    mainWindow.loadURL(getHospitalUrl())
  }
  return saved
})

ipcMain.handle('app:retry-connection', async () => {
  if (mainWindow) {
    mainWindow.loadURL(getHospitalUrl())
  }
})

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    createMainWindow()
    try {
      createTray()
    } catch (err) {
      console.warn('Tray init skipped:', err)
    }
  })

  app.on('before-quit', () => {
    isQuitting = true
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}

