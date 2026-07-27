/**
 * main.js — Processo principal do Electron (Cofre Senha)
 *
 * Responsabilidades:
 * - Criação e gerenciamento da janela principal (frameless)
 * - Registro de todos os handlers IPC para comunicação com o renderer
 * - Gestão de sessão em memória (userId, chave de criptografia)
 * - Timer de bloqueio automático por inatividade
 * - Operações com sistema de arquivos (diálogos, leitura/escrita de arquivos de backup)
 */

const { app, BrowserWindow, ipcMain, dialog, nativeTheme, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// ─── Módulos backend ───────────────────────────────────────────────────────────
const { initDatabase } = require('./src-main/database');
const authManager = require('./src-main/auth-manager');
const passwordManager = require('./src-main/password-manager');
const notesManager = require('./src-main/notes-manager');
const filesManager = require('./src-main/files-manager');
const backupManager = require('./src-main/backup-manager');
const settingsManager = require('./src-main/settings-manager');
const iconManager = require('./src-main/icon-manager');

// ─── Sessão em memória (nunca gravada em disco) ────────────────────────────────
let session = {
  userId: null,
  encryptionKey: null,
  userName: null
};

// Timer de bloqueio automático
let lockTimer = null;
let mainWindow = null;

// ─── Cria a janela principal ───────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 750,
    minWidth: 960,
    minHeight: 600,
    frame: false,          // Janela sem bordas nativas
    transparent: false,
    backgroundColor: '#F8F9FC',
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,   // Segurança: isola contexto do renderer
      nodeIntegration: false,   // Segurança: sem acesso direto ao Node no renderer
      sandbox: false            // Necessário para o preload acessar módulos Node
    }
  });

  // Carrega a tela de autenticação
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  // Informa o renderer sobre mudanças no tema nativo
  nativeTheme.on('updated', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('theme:nativeChanged',
        nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
      );
    }
  });

  return mainWindow;
}

// ─── Inicialização do app ──────────────────────────────────────────────────────
app.whenReady().then(() => {
  // Inicializa o banco de dados SQLite
  initDatabase();

  // Cria os diretórios necessários para armazenamento de arquivos
  const filesDir = path.join(app.getPath('userData'), 'files');
  if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir, { recursive: true });

  const win = createWindow();

  // ─── Controles da janela ──────────────────────────────────────────────────
  ipcMain.on('window:minimize', () => win.minimize());
  ipcMain.on('window:maximize', () => {
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });
  ipcMain.on('window:toggleFullScreen', () => {
    // Alterna a tela inteira (Fullscreen)
    win.setFullScreen(!win.isFullScreen());
  });
  ipcMain.on('window:close', () => win.close());
  ipcMain.handle('window:isMaximized', () => win.isMaximized());
  ipcMain.handle('window:isFullScreen', () => win.isFullScreen());

  // ─── Navegação entre telas ────────────────────────────────────────────────
  ipcMain.on('navigate:app', () => {
    win.loadFile(path.join(__dirname, 'src', 'app.html'));
  });

  ipcMain.on('navigate:auth', () => {
    // Limpa sessão ao deslogar
    session = { userId: null, encryptionKey: null, userName: null };
    clearAutoLock();
    win.loadFile(path.join(__dirname, 'src', 'index.html'));
  });

  // ─── Handlers de Autenticação ─────────────────────────────────────────────
  ipcMain.handle('auth:hasAccounts', async (event) => {
    return authManager.hasAccounts();
  });

  ipcMain.handle('auth:register', async (event, data) => {
    return authManager.register(data);
  });

  ipcMain.handle('auth:updateName', async (event, name) => {
    if (!session.userId) return { success: false };
    session.userName = name;
    return authManager.updateName(session.userId, name);
  });

  ipcMain.handle('auth:login', async (event, data) => {
    const result = await authManager.login(data);
    if (result.success) {
      session.userId = result.userId;
      session.encryptionKey = result.encryptionKey;
      session.userName = result.userName;
      // Inicia timer de bloqueio após login bem-sucedido
      startAutoLock();
    }
    return result;
  });

  ipcMain.handle('auth:verifyMasterPassword', async (event, password) => {
    if (!session.userId) return { success: false };
    return authManager.verifyMasterPassword(session.userId, password);
  });

  ipcMain.handle('auth:getSession', () => ({
    userId: session.userId,
    userName: session.userName
  }));

  ipcMain.handle('auth:getUniqueCode', async (event, password) => {
    if (!session.userId) return { success: false };
    return authManager.getUniqueCode(session.userId, password, session.encryptionKey);
  });

  ipcMain.handle('auth:changeMasterPassword', async (event, { currentPassword, newPassword }) => {
    if (!session.userId) return { success: false };
    const result = await authManager.changeMasterPassword(
      session.userId, currentPassword, newPassword, session.encryptionKey
    );
    if (result.success) {
      session.encryptionKey = result.newEncryptionKey;
    }
    return result;
  });

  ipcMain.handle('auth:deleteAccount', async (event, { uniqueCode, masterPassword }) => {
    if (!session.userId) return { success: false };
    return authManager.deleteAccount(session.userId, uniqueCode, masterPassword);
  });

  // ─── Ícones (Simple Icons Offline) ────────────────────────────────────────
  ipcMain.handle('icons:getSvg', (e, slug) => iconManager.getIconSvg(slug));
  ipcMain.handle('icons:search', (e, query) => iconManager.searchIcons(query));

  // ─── Carregador de Idiomas (i18n) ──────────────────────────────────────────
  ipcMain.handle('i18n:loadLocales', async () => {
    const localesDir = path.join(__dirname, 'src', 'locales');
    const result = {};
    const langs = ['pt', 'en', 'es'];
    for (const lang of langs) {
      const filePath = path.join(localesDir, `${lang}.json`);
      if (fs.existsSync(filePath)) {
        try {
          result[lang] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } catch (e) {
          console.error(`[i18n] Erro ao ler ${lang}.json:`, e);
        }
      }
    }
    return result;
  });

  // ─── Tema ─────────────────────────────────────────────────────────────────
  ipcMain.handle('theme:getNative', () =>
    nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  );

  // ─── Atividade do usuário (reseta timer de bloqueio) ─────────────────────
  ipcMain.on('app:activity', () => {
    if (session.userId) resetAutoLock();
  });

  // Envia sinal de lock para o renderer
  ipcMain.on('app:lock', () => {
    session.encryptionKey = null;
    win.webContents.send('app:locked');
  });

  ipcMain.handle('auth:unlockSession', async (event, { uniqueCode, masterPassword }) => {
    const result = await authManager.login({ uniqueCode, masterPassword });
    if (result.success && result.userId === session.userId) {
      session.encryptionKey = result.encryptionKey;
      startAutoLock();
      return { success: true };
    }
    return { success: false, message: result.message };
  });

  // ─── Handlers de Grupos ───────────────────────────────────────────────────
  ipcMain.handle('groups:getAll', () => {
    if (!session.userId) return [];
    return passwordManager.getGroups(session.userId, session.encryptionKey);
  });

  ipcMain.handle('groups:create', (event, data) => {
    if (!session.userId) return { success: false };
    return passwordManager.createGroup(session.userId, data, session.encryptionKey);
  });

  ipcMain.handle('groups:update', (event, { id, data }) => {
    if (!session.userId) return { success: false };
    return passwordManager.updateGroup(session.userId, id, data, session.encryptionKey);
  });

  ipcMain.handle('groups:delete', (event, { id, masterPassword, uniqueCode }) => {
    if (!session.userId) return { success: false };
    return passwordManager.deleteGroup(session.userId, id, masterPassword, uniqueCode, session.encryptionKey);
  });

  ipcMain.handle('groups:toggleFavorite', (event, id) => {
    if (!session.userId) return { success: false };
    return passwordManager.toggleGroupFavorite(session.userId, id);
  });

  ipcMain.handle('groups:reorder', (event, orderedIds) => {
    if (!session.userId) return { success: false };
    return passwordManager.reorderGroups(session.userId, orderedIds);
  });

  // ─── Handlers de Senhas ───────────────────────────────────────────────────
  ipcMain.handle('passwords:getByGroup', (event, groupId) => {
    if (!session.userId) return [];
    return passwordManager.getPasswordsByGroup(session.userId, groupId, session.encryptionKey);
  });

  ipcMain.handle('passwords:getById', (event, id) => {
    if (!session.userId) return null;
    return passwordManager.getPasswordById(session.userId, id, session.encryptionKey);
  });

  ipcMain.handle('passwords:create', (event, data) => {
    if (!session.userId) return { success: false };
    return passwordManager.createPassword(session.userId, data, session.encryptionKey);
  });

  ipcMain.handle('passwords:update', (event, { id, data }) => {
    if (!session.userId) return { success: false };
    return passwordManager.updatePassword(session.userId, id, data, session.encryptionKey);
  });

  ipcMain.handle('passwords:delete', (event, { id, masterPassword, uniqueCode }) => {
    if (!session.userId) return { success: false };
    return passwordManager.deletePassword(session.userId, id, masterPassword, uniqueCode, session.encryptionKey);
  });

  ipcMain.handle('passwords:toggleFavorite', (event, id) => {
    if (!session.userId) return { success: false };
    return passwordManager.togglePasswordFavorite(session.userId, id);
  });

  ipcMain.handle('passwords:getDetails', (event, passwordId) => {
    if (!session.userId) return null;
    return passwordManager.getPasswordDetails(session.userId, passwordId, session.encryptionKey);
  });

  ipcMain.handle('passwords:updateDetails', (event, { passwordId, data }) => {
    if (!session.userId) return { success: false };
    return passwordManager.updatePasswordDetails(session.userId, passwordId, data, session.encryptionKey);
  });

  // ─── Handlers de Notas ────────────────────────────────────────────────────
  ipcMain.handle('notes:getAll', () => {
    if (!session.userId) return [];
    return notesManager.getAll(session.userId, session.encryptionKey);
  });

  ipcMain.handle('notes:getById', (event, id) => {
    if (!session.userId) return null;
    return notesManager.getById(session.userId, id, session.encryptionKey);
  });

  ipcMain.handle('notes:create', (event, data) => {
    if (!session.userId) return { success: false };
    return notesManager.create(session.userId, data, session.encryptionKey);
  });

  ipcMain.handle('notes:update', (event, { id, data }) => {
    if (!session.userId) return { success: false };
    return notesManager.update(session.userId, id, data, session.encryptionKey);
  });

  ipcMain.handle('notes:delete', (event, { id, masterPassword, uniqueCode }) => {
    if (!session.userId) return { success: false };
    return notesManager.delete(session.userId, id, masterPassword, uniqueCode, session.encryptionKey);
  });

  ipcMain.handle('notes:togglePin', (event, id) => {
    if (!session.userId) return { success: false };
    return notesManager.togglePin(session.userId, id);
  });

  ipcMain.handle('notes:toggleFavorite', (event, id) => {
    if (!session.userId) return { success: false };
    return notesManager.toggleFavorite(session.userId, id);
  });

  ipcMain.handle('notes:duplicate', (event, id) => {
    if (!session.userId) return { success: false };
    return notesManager.duplicate(session.userId, id, session.encryptionKey);
  });

  // ─── Handlers de Grupos de Arquivos ──────────────────────────────────────
  ipcMain.handle('fileGroups:getAll', () => {
    if (!session.userId) return [];
    return filesManager.getFileGroups(session.userId, session.encryptionKey);
  });

  ipcMain.handle('fileGroups:create', (event, data) => {
    if (!session.userId) return { success: false };
    return filesManager.createFileGroup(session.userId, data, session.encryptionKey);
  });

  ipcMain.handle('fileGroups:update', (event, { id, data }) => {
    if (!session.userId) return { success: false };
    return filesManager.updateFileGroup(session.userId, id, data, session.encryptionKey);
  });

  ipcMain.handle('fileGroups:delete', (event, { id, masterPassword, uniqueCode }) => {
    if (!session.userId) return { success: false };
    return filesManager.deleteFileGroup(session.userId, id, masterPassword, uniqueCode);
  });

  // ─── Handlers de Arquivos ─────────────────────────────────────────────────
  ipcMain.handle('files:getByGroup', (event, groupId) => {
    if (!session.userId) return [];
    return filesManager.getFilesByGroup(session.userId, groupId, session.encryptionKey);
  });

  ipcMain.handle('files:add', async (event, { groupId, filePath, name, description }) => {
    if (!session.userId) return { success: false };
    return filesManager.addFile(session.userId, groupId, filePath, name, description, session.encryptionKey);
  });

  ipcMain.handle('files:getContent', (event, fileId) => {
    if (!session.userId) return null;
    return filesManager.getFileContent(session.userId, fileId, session.encryptionKey);
  });

  ipcMain.handle('files:update', (event, { id, data }) => {
    if (!session.userId) return { success: false };
    return filesManager.updateFile(session.userId, id, data, session.encryptionKey);
  });

  ipcMain.handle('files:delete', (event, { id, masterPassword, uniqueCode }) => {
    if (!session.userId) return { success: false };
    return filesManager.deleteFile(session.userId, id, masterPassword, uniqueCode);
  });

  ipcMain.handle('files:toggleFavorite', (event, id) => {
    if (!session.userId) return { success: false };
    return filesManager.toggleFileFavorite(session.userId, id);
  });

  ipcMain.handle('files:selectAndAdd', async (event, groupId) => {
    if (!session.userId) return { success: false };
    const res = dialog.showOpenDialogSync(win, {
      title: 'Selecionar Arquivos (Imagens e PDFs)',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Imagens e PDFs', extensions: ['png', 'jpg', 'jpeg', 'webp', 'pdf'] }
      ]
    });
    if (!res || res.length === 0) return { success: false, cancelled: true };

    let addedCount = 0;
    for (const filePath of res) {
      const name = path.basename(filePath);
      const addRes = await filesManager.addFile(session.userId, groupId || 'all', filePath, name, '', session.encryptionKey);
      if (addRes && addRes.success) addedCount++;
    }
    return { success: true, count: addedCount };
  });

  ipcMain.handle('files:download', async (event, fileId) => {
    if (!session.userId) return { success: false };
    const file = filesManager.getFileContent(session.userId, fileId, session.encryptionKey);
    if (!file) return { success: false };

    const savePath = dialog.showSaveDialogSync(win, {
      defaultPath: file.name,
      filters: [{ name: 'Todos os arquivos', extensions: ['*'] }]
    });

    if (!savePath) return { success: false, cancelled: true };

    try {
      fs.writeFileSync(savePath, Buffer.from(file.data));
      return { success: true };
    } catch (e) {
      return { success: false, message: e.message };
    }
  });

  ipcMain.handle('files:openExternal', async (event, fileId) => {
    if (!session.userId) return { success: false };
    const file = filesManager.getFileContent(session.userId, fileId, session.encryptionKey);
    if (!file) return { success: false };

    // Salva temporariamente para abrir
    const tmpDir = path.join(app.getPath('temp'), 'cofre-senha');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, file.name);
    fs.writeFileSync(tmpPath, Buffer.from(file.data));
    await shell.openPath(tmpPath);
    return { success: true };
  });

  // ─── Handlers de Configurações ────────────────────────────────────────────
  ipcMain.handle('settings:getAll', () => {
    if (!session.userId) return {};
    return settingsManager.getAll(session.userId);
  });

  ipcMain.handle('settings:get', (event, key) => {
    if (!session.userId) return null;
    return settingsManager.get(session.userId, key);
  });

  ipcMain.handle('settings:set', (event, { key, value }) => {
    if (!session.userId) return { success: false };
    return settingsManager.set(session.userId, key, value);
  });

  ipcMain.handle('settings:setMultiple', (event, data) => {
    if (!session.userId) return { success: false };
    return settingsManager.setMultiple(session.userId, data);
  });

  // ─── Handlers de Backup / Importar-Exportar ───────────────────────────────
  ipcMain.handle('backup:export', async (event, { masterPassword }) => {
    if (!session.userId) return { success: false };

    const savePath = dialog.showSaveDialogSync(win, {
      title: 'Exportar Backup Criptografado',
      defaultPath: `cofre_senha_backup_${new Date().toISOString().slice(0, 10)}.cofre`,
      filters: [{ name: 'Arquivo de Backup Cofre Senha (*.cofre)', extensions: ['cofre'] }]
    });

    if (!savePath) return { success: false, cancelled: true };

    return backupManager.exportBackup(session.userId, savePath, masterPassword, session.encryptionKey);
  });

  ipcMain.handle('backup:selectFile', async () => {
    const res = dialog.showOpenDialogSync(win, {
      title: 'Selecionar Arquivo de Backup',
      filters: [{ name: 'Arquivo de Backup Cofre Senha (*.cofre)', extensions: ['cofre'] }],
      properties: ['openFile']
    });
    if (!res || res.length === 0) return null;
    return res[0];
  });

  ipcMain.handle('backup:verify', async (event, { filePath, masterPassword }) => {
    return backupManager.verifyBackupFile(filePath, masterPassword);
  });

  ipcMain.handle('backup:import', async (event, { filePath, masterPassword, mode }) => {
    if (!session.userId) return { success: false };
    return backupManager.importBackup(session.userId, filePath, masterPassword, mode, session.encryptionKey);
  });

  ipcMain.handle('backup:getHistory', () => {
    if (!session.userId) return [];
    return backupManager.getBackupHistory(session.userId);
  });

  ipcMain.handle('backup:openFolder', (event, filePath) => {
    return backupManager.openBackupFolder(filePath);
  });

  ipcMain.handle('backup:deleteRecord', (event, backupId) => {
    if (!session.userId) return { success: false };
    return backupManager.deleteBackupRecord(session.userId, backupId);
  });

  // ─── Diálogo para selecionar arquivo ─────────────────────────────────────
  ipcMain.handle('dialog:openFile', async (event, options) => {
    const result = dialog.showOpenDialogSync(win, {
      properties: ['openFile'],
      filters: options?.filters || [{ name: 'Todos', extensions: ['*'] }]
    });
    return result ? result[0] : null;
  });

  ipcMain.handle('dialog:selectDirectory', async () => {
    const result = dialog.showOpenDialogSync(win, {
      properties: ['openDirectory']
    });
    return result ? result[0] : null;
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── Funções de auto-lock ─────────────────────────────────────────────────────

/** Inicia o timer de bloqueio automático com base nas configurações do usuário */
function startAutoLock() {
  if (!session.userId) return;
  const minutes = parseInt(settingsManager.get(session.userId, 'auto_lock_minutes') || '5');
  if (minutes <= 0) return; // 0 = desabilitado

  clearAutoLock();
  lockTimer = setTimeout(() => {
    session.encryptionKey = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:locked');
    }
  }, minutes * 60 * 1000);
}

/** Reinicia o timer de bloqueio (chamado a cada atividade do usuário) */
function resetAutoLock() {
  clearAutoLock();
  startAutoLock();
}

/** Cancela o timer de bloqueio */
function clearAutoLock() {
  if (lockTimer) {
    clearTimeout(lockTimer);
    lockTimer = null;
  }
}
