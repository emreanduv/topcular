// Mr. Anduv! ortak masaüstü kabuğu (Windows, macOS, Linux). Oyunun kendisi www/ içindeki web oyunudur.
// Bu dosya her oyunda birebir aynıdır; oyuna özgü her şey oyun.json içindedir.
const { app, BrowserWindow, Menu, powerSaveBlocker, screen, session, shell } = require('electron');
const path = require('path'), fs = require('fs');
const OYUN = require('./oyun.json');

app.setName(OYUN.klasor);   // kayıt klasörü ASCII ve sabit: ürün adı değişse de ilerleme kaybolmaz
app.setPath('userData', path.join(app.getPath('appData'), OYUN.klasor));
if (process.platform === 'linux') app.commandLine.appendSwitch('no-sandbox');   // Steam / Pardus / AppImage: SUID sandbox izni olmadan da açılsın
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');   // ekran kartı ya da sürücüsü yetersizse WebGL yazılımla çizilir (yoksa Kurt Yolu'nda yazılar bozuluyordu); yalnız kendi dosyalarımız açılır
app.commandLine.appendSwitch('disable-component-update');

let win = null;
const PENCERE = () => path.join(app.getPath('userData'), 'pencere.json');
const pencereOku = () => { try { return JSON.parse(fs.readFileSync(PENCERE(), 'utf8')) || {}; } catch (e) { return {}; } };
function pencereYaz() {
  if (!win || win.isDestroyed()) return;
  const n = win.getNormalBounds();
  try { fs.writeFileSync(PENCERE(), JSON.stringify({ en: n.width, boy: n.height, tamEkran: win.isFullScreen() })); } catch (e) { /* yazılamazsa varsayılan boy */ }
}
const disari = (adres) => { if (/^(https:|mailto:)/i.test(adres)) shell.openExternal(adres); };
const tamEkran = () => { if (win) win.setFullScreen(!win.isFullScreen()); };

function pencereAc() {
  const ekran = screen.getPrimaryDisplay().workAreaSize, p = pencereOku();
  win = new BrowserWindow({
    width: Math.min(p.en || OYUN.en, ekran.width), height: Math.min(p.boy || OYUN.boy, ekran.height),
    minWidth: OYUN.enAz[0], minHeight: OYUN.enAz[1], ...(p.tamEkran ? { fullscreen: true } : {}),   // fullscreen: false verilirse macOS tam ekranı büsbütün yasaklar
   
    backgroundColor: OYUN.zemin, title: OYUN.ad, show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('page-title-updated', (e) => e.preventDefault());
  win.on('close', pencereYaz);
  win.on('closed', () => { win = null; });
  // Bağlantılar (mağaza, gizlilik, Bize yaz) oyunun içinde değil, oyuncunun kendi tarayıcısında / e-postasında açılır
  win.webContents.setWindowOpenHandler(({ url }) => { disari(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); disari(url); } });
  win.webContents.on('before-input-event', (e, t) => {   // F11 ya da Alt+Enter: tam ekran
    if (t.type !== 'keyDown' || t.isAutoRepeat) return;
    if (t.key === 'F11' || (t.key === 'Enter' && t.alt)) { e.preventDefault(); tamEkran(); }
  });
}

// macOS'ta menü olmazsa Cmd+Q ve Cmd+H çalışmaz, F11'i de sistem kullanır (tam ekran: Ctrl+Cmd+F); öbürlerinde menü yok
function menuKur() {
  Menu.setApplicationMenu(process.platform !== 'darwin' ? null : Menu.buildFromTemplate([
    { label: OYUN.ad, submenu: [{ role: 'togglefullscreen', label: 'Tam Ekran · Full Screen' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, { role: 'quit' }] },
    { role: 'windowMenu' }
  ]));
}

// Oyun iki kez açılırsa iki pencere aynı kaydı ezer: ikincisi açılmaz, birincisi öne gelir
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    session.defaultSession.setSpellCheckerLanguages([]);   // yoksa açılışta Google'dan yazım sözlüğü indiriyor; oyun internete bağlanmaz
    menuKur(); pencereAc(); powerSaveBlocker.start('prevent-display-sleep');   // G75: ekran kararmasın
  });
  app.on('before-quit', () => { try { session.defaultSession.flushStorageData(); } catch (e) { /* */ } });
  app.on('window-all-closed', () => app.quit());
}
