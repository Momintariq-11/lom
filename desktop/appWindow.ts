import { app, BrowserWindow, shell } from 'electron';
import path from 'node:path';

function createWindow() {
  const isMac = process.platform === 'darwin';

  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    icon: path.join(__dirname, '../dist/brand/lom-icon.png'),
    backgroundColor: isMac ? '#00000000' : '#D5D8DD',
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 16, y: 14 } : undefined,
    vibrancy: isMac ? 'under-window' : undefined,
    visualEffectState: isMac ? 'active' : undefined,
    transparent: isMac,
    webPreferences: {
      preload: path.join(__dirname, 'tellAppWhichComputer.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'https://solviqx.com' || url.startsWith('https://solviqx.com/')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  const liveUrl = process.env.LOM_LIVE_URL || 'https://lom.solviqx.cloud';
  const localFile = path.join(__dirname, '../dist/index.html');

  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    // Only when the app itself fails to load, not the small security check frame on the login page
    const openLocalCopy = (_event: unknown, _code: number, _text: string, _url: string, isMainFrame: boolean) => {
      if (!isMainFrame) return;
      win.webContents.off('did-fail-load', openLocalCopy);
      void win.loadFile(localFile);
    };
    win.webContents.on('did-fail-load', openLocalCopy);
    void win.loadURL(liveUrl);
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
