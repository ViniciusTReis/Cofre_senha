/**
 * preload.js — Bridge segura entre o processo renderer e o processo principal
 *
 * Utiliza contextBridge para expor uma API controlada ao renderer.
 * O renderer nunca acessa Node.js diretamente — tudo passa por este bridge.
 */

const { contextBridge, ipcRenderer, clipboard } = require('electron');

// ─── Expõe a API global window.api no renderer ─────────────────────────────────
contextBridge.exposeInMainWorld('api', {

  // ─── Área de transferência nativa (Clipboard) ────────────────────────────
  clipboard: {
    writeText: (text) => clipboard.writeText(text)
  },

  // ─── Controles da janela ──────────────────────────────────────────────────
  window: {
    minimize:         () => ipcRenderer.send('window:minimize'),
    maximize:         () => ipcRenderer.send('window:maximize'),
    toggleFullScreen: () => ipcRenderer.send('window:toggleFullScreen'),
    close:            () => ipcRenderer.send('window:close'),
    isMaximized:      () => ipcRenderer.invoke('window:isMaximized'),
    isFullScreen:     () => ipcRenderer.invoke('window:isFullScreen')
  },

  // ─── Navegação entre telas ────────────────────────────────────────────────
  navigate: {
    toApp:  () => ipcRenderer.send('navigate:app'),
    toAuth: () => ipcRenderer.send('navigate:auth')
  },

  // ─── Autenticação ─────────────────────────────────────────────────────────
  auth: {
    hasAccounts:         ()                           => ipcRenderer.invoke('auth:hasAccounts'),
    register:            (data)                       => ipcRenderer.invoke('auth:register', data),
    login:               (data)                       => ipcRenderer.invoke('auth:login', data),
    updateName:          (name)                       => ipcRenderer.invoke('auth:updateName', name),
    verifyMasterPassword:(password)                   => ipcRenderer.invoke('auth:verifyMasterPassword', password),
    getSession:          ()                           => ipcRenderer.invoke('auth:getSession'),
    getUniqueCode:       (password)                   => ipcRenderer.invoke('auth:getUniqueCode', password),
    changeMasterPassword:(currentPassword, newPassword) => {
      // Aceita tanto objeto quanto dois argumentos
      const data = typeof currentPassword === 'object' ? currentPassword : { currentPassword, newPassword };
      return ipcRenderer.invoke('auth:changeMasterPassword', data);
    },
    deleteAccount:       (uniqueCode, masterPassword) => {
      // Aceita tanto objeto quanto dois argumentos
      const data = typeof uniqueCode === 'object' ? uniqueCode : { uniqueCode, masterPassword };
      return ipcRenderer.invoke('auth:deleteAccount', data);
    },
    unlockSession:       (data)                       => ipcRenderer.invoke('auth:unlockSession', data)
  },

  // ─── Idiomas (i18n) ───────────────────────────────────────────────────────
  i18n: {
    loadLocales: () => ipcRenderer.invoke('i18n:loadLocales')
  },

  // ─── Tema ─────────────────────────────────────────────────────────────────
  theme: {
    getNative: () => ipcRenderer.invoke('theme:getNative'),
    onNativeChanged: (callback) => {
      ipcRenderer.on('theme:nativeChanged', (event, theme) => callback(theme));
    }
  },

  // ─── Ícones (Simple Icons Offline) ────────────────────────────────────────
  icons: {
    getSvg: (slug) => ipcRenderer.invoke('icons:getSvg', slug),
    search: (query) => ipcRenderer.invoke('icons:search', query)
  },

  // ─── Grupos de senhas ─────────────────────────────────────────────────────
  groups: {
    getAll:        ()               => ipcRenderer.invoke('groups:getAll'),
    create:        (data)           => ipcRenderer.invoke('groups:create', data),
    update:        (id, data)       => ipcRenderer.invoke('groups:update', { id, data }),
    delete:        (id, mp, code)   => ipcRenderer.invoke('groups:delete', { id, masterPassword: mp, uniqueCode: code }),
    toggleFavorite:(id)             => ipcRenderer.invoke('groups:toggleFavorite', id),
    reorder:       (orderedIds)     => ipcRenderer.invoke('groups:reorder', orderedIds)
  },

  // ─── Senhas ───────────────────────────────────────────────────────────────
  passwords: {
    getByGroup:    (groupId)          => ipcRenderer.invoke('passwords:getByGroup', groupId),
    getById:       (id)               => ipcRenderer.invoke('passwords:getById', id),
    create:        (data)             => ipcRenderer.invoke('passwords:create', data),
    update:        (id, data)         => ipcRenderer.invoke('passwords:update', { id, data }),
    delete:        (id, mp, code)     => ipcRenderer.invoke('passwords:delete', { id, masterPassword: mp, uniqueCode: code }),
    toggleFavorite:(id)               => ipcRenderer.invoke('passwords:toggleFavorite', id),
    getDetails:    (passwordId)       => ipcRenderer.invoke('passwords:getDetails', passwordId),
    updateDetails: (passwordId, data) => ipcRenderer.invoke('passwords:updateDetails', { passwordId, data })
  },

  // ─── Notas ────────────────────────────────────────────────────────────────
  notes: {
    getAll:        ()             => ipcRenderer.invoke('notes:getAll'),
    getById:       (id)           => ipcRenderer.invoke('notes:getById', id),
    create:        (data)         => ipcRenderer.invoke('notes:create', data),
    update:        (id, data)     => ipcRenderer.invoke('notes:update', { id, data }),
    delete:        (id, mp, code) => ipcRenderer.invoke('notes:delete', { id, masterPassword: mp, uniqueCode: code }),
    togglePin:     (id)           => ipcRenderer.invoke('notes:togglePin', id),
    toggleFavorite:(id)           => ipcRenderer.invoke('notes:toggleFavorite', id),
    duplicate:     (id)           => ipcRenderer.invoke('notes:duplicate', id)
  },

  // ─── Grupos de arquivos ───────────────────────────────────────────────────
  fileGroups: {
    getAll:  ()               => ipcRenderer.invoke('fileGroups:getAll'),
    create:  (data)           => ipcRenderer.invoke('fileGroups:create', data),
    update:  (id, data)       => ipcRenderer.invoke('fileGroups:update', { id, data }),
    delete:  (id, mp, code)   => ipcRenderer.invoke('fileGroups:delete', { id, masterPassword: mp, uniqueCode: code })
  },

  // ─── Arquivos ─────────────────────────────────────────────────────────────
  files: {
    getByGroup:   (groupId)             => ipcRenderer.invoke('files:getByGroup', groupId),
    add:          (groupId, fp, n, d)   => ipcRenderer.invoke('files:add', { groupId, filePath: fp, name: n, description: d }),
    selectAndAdd: (groupId)             => ipcRenderer.invoke('files:selectAndAdd', groupId),
    getContent:   (fileId)              => ipcRenderer.invoke('files:getContent', fileId),
    update:       (id, data)            => ipcRenderer.invoke('files:update', { id, data }),
    delete:       (id, mp, code)        => ipcRenderer.invoke('files:delete', { id, masterPassword: mp, uniqueCode: code }),
    toggleFavorite:(id)                 => ipcRenderer.invoke('files:toggleFavorite', id),
    download:     (fileId)              => ipcRenderer.invoke('files:download', fileId),
    openExternal: (fileId)              => ipcRenderer.invoke('files:openExternal', fileId)
  },

  // ─── Configurações ────────────────────────────────────────────────────────
  settings: {
    getAll:      ()          => ipcRenderer.invoke('settings:getAll'),
    get:         (key)       => ipcRenderer.invoke('settings:get', key),
    set:         (key, val)  => ipcRenderer.invoke('settings:set', { key, value: val }),
    setMultiple: (data)      => ipcRenderer.invoke('settings:setMultiple', data)
  },

  // ─── Backup ───────────────────────────────────────────────────────────────
  backup: {
    export:       (masterPassword)           => ipcRenderer.invoke('backup:export', { masterPassword }),
    selectFile:   ()                         => ipcRenderer.invoke('backup:selectFile'),
    verify:       (filePath, masterPassword) => ipcRenderer.invoke('backup:verify', { filePath, masterPassword }),
    import:       (filePath, masterPassword, mode) => ipcRenderer.invoke('backup:import', { filePath, masterPassword, mode }),
    getHistory:   ()                         => ipcRenderer.invoke('backup:getHistory'),
    openFolder:   (filePath)                 => ipcRenderer.invoke('backup:openFolder', filePath),
    deleteRecord: (backupId)                 => ipcRenderer.invoke('backup:deleteRecord', backupId)
  },

  // ─── Diálogos do sistema ──────────────────────────────────────────────────
  dialog: {
    openFile:        (options)  => ipcRenderer.invoke('dialog:openFile', options),
    selectDirectory: ()         => ipcRenderer.invoke('dialog:selectDirectory')
  },

  // ─── Eventos do processo principal → renderer ─────────────────────────────
  on: {
    appLocked:          (callback) => ipcRenderer.on('app:locked',          () => callback()),
    themeChanged:       (callback) => ipcRenderer.on('theme:nativeChanged', (e, t) => callback(t))
  },

  // ─── Atividade do usuário (reseta o timer de auto-lock) ───────────────────
  reportActivity: () => ipcRenderer.send('app:activity')
});
