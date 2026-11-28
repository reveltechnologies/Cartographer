import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain, Menu } from "electron";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRELOAD_PATH = path.join(__dirname, "preload.cjs");
const RENDERER_INDEX_PATH = path.resolve(__dirname, "../../dist/index.html");

const FULLSCREEN_CHANGED_CHANNEL = "window:fullscreen-changed";

function registerIpcHandlers(): void {
  ipcMain.handle("window:is-fullscreen", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win?.isFullScreen() ?? false;
  });

  ipcMain.handle("window:toggle-fullscreen", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) {
      return false;
    }
    const nextState = !win.isFullScreen();
    win.setFullScreen(nextState);
    return nextState;
  });
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    title: "Cartographer",
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: "#d6c29d",
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.setMenuBarVisibility(false);

  win.once("ready-to-show", () => {
    win.show();
    win.focus();
  });

  const notifyFullscreen = (): void => {
    if (!win.isDestroyed()) {
      win.webContents.send(FULLSCREEN_CHANGED_CHANNEL, win.isFullScreen());
    }
  };

  win.on("enter-full-screen", notifyFullscreen);
  win.on("leave-full-screen", notifyFullscreen);

  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const devServerUrl = process.env["VITE_DEV_SERVER_URL"];
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(RENDERER_INDEX_PATH);
  }

  return win;
}

void app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  registerIpcHandlers();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
