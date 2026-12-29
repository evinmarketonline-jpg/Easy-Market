const { app, BrowserWindow, ipcMain } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Memory & CPU optimizations for low-resource Windows 7/8/10/11 PCs
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512');
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-background-timer-throttling');

// Ensure single instance
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

let mainWindow = null;
let staticServer = null;

function getDataPaths() {
  const userDir = app.getPath('userData');
  const backupsDir = path.join(userDir, 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });
  return {
    userDir,
    backupsDir,
    dataFile: path.join(userDir, 'easy-market-pos-data.json'),
  };
}

function startLocalStaticServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const safeRel = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(distDir, safeRel === path.sep ? 'index.html' : safeRel);

      if (!filePath.startsWith(distDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

async function createWindow() {
  const distDir = path.join(__dirname, '..', 'dist');
  const { server, port } = await startLocalStaticServer(distDir);
  staticServer = server;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 360,
    minHeight: 600,
    title: 'Easy Market POS',
    backgroundColor: '#FFF3E6',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}/`);
}

// IPC Handlers for local disk persistence & daily backups
ipcMain.handle('pos:get-data-path', () => {
  return getDataPaths().dataFile;
});

ipcMain.handle('pos:load-snapshot', () => {
  try {
    const { dataFile } = getDataPaths();
    if (!fs.existsSync(dataFile)) return null;
    const raw = fs.readFileSync(dataFile, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
});

ipcMain.handle('pos:save-snapshot', (_event, payload) => {
  try {
    const { dataFile } = getDataPaths();
    const tmpFile = `${dataFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpFile, dataFile);
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('pos:save-daily-backup', (_event, dayKey, jsonText) => {
  try {
    const { backupsDir } = getDataPaths();
    const safeDay = String(dayKey).replace(/[^0-9-]/g, '');
    const backupFile = path.join(backupsDir, `respaldo-${safeDay}.json`);
    fs.writeFileSync(backupFile, String(jsonText), 'utf8');
    return true;
  } catch {
    return false;
  }
});

ipcMain.on('pos:quit-app', () => {
  app.quit();
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
