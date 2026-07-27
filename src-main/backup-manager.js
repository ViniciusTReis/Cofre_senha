/**
 * backup-manager.js — Gerenciador de Importação e Exportação de Backup (Cofre Senha)
 *
 * Funcionalidades:
 * - Exportação de backup criptografado (AES-256) baseado EXCLUSIVAMENTE na Senha Mestre.
 * - Inclui Usuários, Grupos, Senhas, Detalhes de Senhas, Anotações, Arquivos (Imagens e PDFs com binários base64) e Configurações.
 * - Importação com validação estrita da Senha Mestre (sem UUID ou código de usuário exigido).
 * - Modos de importação: Mesclar (merge) ou Substituir completamente (replace).
 * - Gerenciamento de Histórico de backups recentes no banco de dados SQLite local.
 */

const path = require('path');
const fs = require('fs');
const { shell } = require('electron');
const { getDb, getFilesDir } = require('./database');
const { encrypt, decrypt, deriveKey, generateSalt, verifyPassword } = require('./crypto');
const { v4: uuidv4 } = require('uuid');

// Identificador e versão do formato de backup seguro
const BACKUP_HEADER = 'COFRE_SENHA_BACKUP_V1';

/**
 * Exporta todos os dados do cofre para um arquivo .cofre criptografado com AES-256.
 *
 * @param {string} userId - ID do usuário ativo
 * @param {string} savePath - Caminho de destino escolhido pelo usuário
 * @param {string} masterPassword - Senha mestre fornecida pelo usuário
 * @param {Buffer} sessionKey - Chave da sessão ativa
 */
async function exportBackup(userId, savePath, masterPassword, sessionKey) {
  const db = getDb();

  try {
    // 1. Valida a senha mestre do usuário
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) return { success: false, message: 'user_not_found' };

    const passOk = await verifyPassword(masterPassword, user.master_password_hash);
    if (!passOk) return { success: false, message: 'invalid_master_password' };

    // 2. Coleta todos os dados e descriptografa com a chave de sessão atual
    const groups = db.prepare('SELECT * FROM groups WHERE user_id = ?').all(userId).map(g => ({
      ...g,
      name: decrypt(g.name_enc, sessionKey)
    }));

    const passwords = db.prepare('SELECT * FROM passwords WHERE user_id = ?').all(userId).map(p => ({
      ...p,
      name: p.name_enc ? decrypt(p.name_enc, sessionKey) : '',
      username: p.username_enc ? decrypt(p.username_enc, sessionKey) : '',
      password: p.password_enc ? decrypt(p.password_enc, sessionKey) : '',
      url: p.url_enc ? decrypt(p.url_enc, sessionKey) : '',
      notes: p.notes_enc ? decrypt(p.notes_enc, sessionKey) : '',
      category: p.category_enc ? decrypt(p.category_enc, sessionKey) : ''
    }));

    const pwDetails = db.prepare(`
      SELECT pd.* FROM password_details pd
      JOIN passwords p ON p.id = pd.password_id
      WHERE p.user_id = ?
    `).all(userId).map(d => ({
      ...d,
      two_factor_enc: d.two_factor_enc ? decrypt(d.two_factor_enc, sessionKey) : '',
      recovery_user_enc: d.recovery_user_enc ? decrypt(d.recovery_user_enc, sessionKey) : '',
      linked_phone_enc: d.linked_phone_enc ? decrypt(d.linked_phone_enc, sessionKey) : ''
    }));

    const notes = db.prepare('SELECT * FROM notes WHERE user_id = ?').all(userId).map(n => ({
      ...n,
      title: n.title_enc ? decrypt(n.title_enc, sessionKey) : '',
      content: n.content_enc ? decrypt(n.content_enc, sessionKey) : ''
    }));

    // Coleta arquivos e seus conteúdos binários (base64) para garantir backup completo das mídias
    const filesMeta = db.prepare('SELECT * FROM files WHERE user_id = ?').all(userId);
    const filesData = [];

    for (const f of filesMeta) {
      let fileB64 = '';
      if (f.file_path && fs.existsSync(f.file_path)) {
        fileB64 = fs.readFileSync(f.file_path, 'base64');
      }

      filesData.push({
        id: f.id,
        fileGroupId: f.file_group_id,
        name: decrypt(f.name_enc, sessionKey),
        description: f.description_enc ? decrypt(f.description_enc, sessionKey) : '',
        mimeType: f.mime_type,
        size: f.size,
        thumbnail: f.thumbnail_enc ? decrypt(f.thumbnail_enc, sessionKey) : null,
        isFavorite: f.is_favorite,
        createdAt: f.created_at,
        updatedAt: f.updated_at,
        fileB64
      });
    }

    const settings = db.prepare('SELECT key, value FROM settings WHERE user_id = ?').all(userId);

    // 3. Estrutura os dados descompilados em um pacote JSON
    const payload = {
      header: BACKUP_HEADER,
      exportedAt: Math.floor(Date.now() / 1000),
      userName: user.name,
      data: {
        groups,
        passwords,
        pwDetails,
        notes,
        files: filesData,
        settings
      }
    };

    // 4. Deriva a chave de criptografia AES-256 usando exclusivamente a Senha Mestre fornecida
    const backupSalt = generateSalt();
    const backupKey = deriveKey(masterPassword, backupSalt);
    const encryptedData = encrypt(JSON.stringify(payload), backupKey);

    // 5. Salva o arquivo no formato: SALT:ENCRYPTED_DATA
    const fileContent = `${backupSalt}:${encryptedData}`;
    fs.writeFileSync(savePath, fileContent, 'utf8');

    // 6. Registra no histórico do banco local
    const stats = fs.statSync(savePath);
    db.prepare(`
      INSERT INTO backups (user_id, filename, file_path, size, created_at)
      VALUES (?, ?, ?, ?, strftime('%s', 'now'))
    `).run(userId, path.basename(savePath), savePath, stats.size);

    return { success: true };
  } catch (e) {
    console.error('[Backup] Erro na exportação:', e);
    return { success: false, message: 'export_failed' };
  }
}

/**
 * Tenta abrir e validar o arquivo de backup usando exclusivamente a Senha Mestre.
 *
 * @param {string} filePath - Caminho do arquivo .cofre
 * @param {string} masterPassword - Senha mestre para tentar a descriptografia
 */
function verifyBackupFile(filePath, masterPassword) {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, message: 'file_not_found' };
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const colonIdx = content.indexOf(':');
    if (colonIdx === -1) {
      return { success: false, message: 'invalid_format' };
    }

    const backupSalt = content.substring(0, colonIdx);
    const encryptedData = content.substring(colonIdx + 1);

    // Tenta descriptografar usando a Senha Mestre
    const backupKey = deriveKey(masterPassword, backupSalt);
    const jsonStr = decrypt(encryptedData, backupKey);
    const payload = JSON.parse(jsonStr);

    if (!payload || payload.header !== BACKUP_HEADER) {
      return { success: false, message: 'invalid_master_password' };
    }

    return { success: true, payload };
  } catch (e) {
    // Se a descriptografia falhar por senha incorreta ou arquivo corrompido
    return { success: false, message: 'invalid_master_password' };
  }
}

/**
 * Importa o arquivo de backup descriptografado para a conta do usuário ativo.
 *
 * @param {string} userId - ID do usuário ativo
 * @param {string} filePath - Caminho do arquivo .cofre
 * @param {string} masterPassword - Senha mestre para descriptografar o backup
 * @param {'merge'|'replace'} mode - Modo de importação
 * @param {Buffer} sessionKey - Chave de criptografia da sessão ativa
 */
async function importBackup(userId, filePath, masterPassword, mode, sessionKey) {
  const db = getDb();

  try {
    // 1. Tenta descriptografar o backup com a Senha Mestre
    const verified = verifyBackupFile(filePath, masterPassword);
    if (!verified.success) {
      return { success: false, message: 'invalid_master_password' };
    }

    const payload = verified.payload;
    const { groups, passwords, pwDetails, notes, files: filesData, settings } = payload.data;

    // 2. Se o modo for 'replace', limpa os dados atuais do usuário antes de importar
    if (mode === 'replace') {
      db.prepare('DELETE FROM passwords WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM groups WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM notes WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM files WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM settings WHERE user_id = ?').run(userId);
    }

    // 3. Executa a importação dentro de uma transação SQLite segura
    const filesDir = getFilesDir(userId);

    const tx = db.transaction(() => {
      // Importa Grupos
      for (const g of (groups || [])) {
        db.prepare(`
          INSERT OR REPLACE INTO groups (id, user_id, name_enc, icon, color, is_favorite, order_index, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          g.id || uuidv4(), userId, encrypt(g.name || 'Grupo', sessionKey),
          g.icon || 'folder', g.color || '#6C63FF', g.is_favorite || 0, g.order_index || 0,
          g.created_at || Math.floor(Date.now() / 1000), g.updated_at || Math.floor(Date.now() / 1000)
        );
      }

      // Importa Senhas
      for (const p of (passwords || [])) {
        db.prepare(`
          INSERT OR REPLACE INTO passwords (id, group_id, user_id, name_enc, username_enc, password_enc, url_enc, notes_enc, category_enc, is_favorite, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          p.id || uuidv4(), p.group_id, userId,
          p.name ? encrypt(p.name, sessionKey) : encrypt('Senha sem nome', sessionKey),
          p.username ? encrypt(p.username, sessionKey) : encrypt('', sessionKey),
          p.password ? encrypt(p.password, sessionKey) : encrypt('', sessionKey),
          p.url ? encrypt(p.url, sessionKey) : null,
          p.notes ? encrypt(p.notes, sessionKey) : null,
          p.category ? encrypt(p.category, sessionKey) : null,
          p.is_favorite || 0, p.created_at || Math.floor(Date.now() / 1000), p.updated_at || Math.floor(Date.now() / 1000)
        );
      }

      // Importa Detalhes Adicionais de Senhas
      for (const d of (pwDetails || [])) {
        db.prepare(`
          INSERT OR REPLACE INTO password_details (id, password_id, two_factor_enc, recovery_user_enc, linked_phone_enc, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          d.id || uuidv4(), d.password_id,
          d.two_factor ? encrypt(d.two_factor, sessionKey) : null,
          d.recovery_user ? encrypt(d.recovery_user, sessionKey) : null,
          d.linked_phone ? encrypt(d.linked_phone, sessionKey) : null,
          d.created_at || Math.floor(Date.now() / 1000), d.updated_at || Math.floor(Date.now() / 1000)
        );
      }

      // Importa Anotações
      for (const n of (notes || [])) {
        db.prepare(`
          INSERT OR REPLACE INTO notes (id, user_id, title_enc, content_enc, is_pinned, is_favorite, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          n.id || uuidv4(), userId,
          n.title ? encrypt(n.title, sessionKey) : encrypt('Sem título', sessionKey),
          n.content ? encrypt(n.content, sessionKey) : encrypt('', sessionKey),
          n.is_pinned || 0, n.is_favorite || 0,
          n.created_at || Math.floor(Date.now() / 1000), n.updated_at || Math.floor(Date.now() / 1000)
        );
      }

      // Importa Arquivos e reconstitui os binários criptografados em disco
      for (const f of (filesData || [])) {
        const encFilePath = path.join(filesDir, `${f.id}.enc`);
        if (f.fileB64) {
          const fileBuf = Buffer.from(f.fileB64, 'base64');
          fs.writeFileSync(encFilePath, fileBuf);
        }

        db.prepare(`
          INSERT OR REPLACE INTO files (id, file_group_id, user_id, name_enc, description_enc, mime_type, size, file_path, thumbnail_enc, is_favorite, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          f.id || uuidv4(), f.fileGroupId || 'all', userId,
          encrypt(f.name || 'Arquivo', sessionKey),
          encrypt(f.description || '', sessionKey),
          f.mimeType || 'application/octet-stream', f.size || 0,
          encFilePath, f.thumbnail ? encrypt(f.thumbnail, sessionKey) : null,
          f.isFavorite || 0, f.createdAt || Math.floor(Date.now() / 1000), f.updatedAt || Math.floor(Date.now() / 1000)
        );
      }

      // Importa Configurações
      for (const s of (settings || [])) {
        db.prepare(`
          INSERT OR REPLACE INTO settings (user_id, key, value)
          VALUES (?, ?, ?)
        `).run(userId, s.key, s.value);
      }
    });

    tx();

    return {
      success: true,
      imported: {
        groups: (groups || []).length,
        passwords: (passwords || []).length,
        notes: (notes || []).length,
        files: (filesData || []).length
      }
    };
  } catch (e) {
    console.error('[Backup] Erro na importação:', e);
    return { success: false, message: 'import_failed' };
  }
}

/**
 * Retorna o histórico de backups exportados do usuário.
 * @param {string} userId 
 */
function getBackupHistory(userId) {
  const db = getDb();
  try {
    const rows = db.prepare(`
      SELECT * FROM backups WHERE user_id = ? ORDER BY created_at DESC LIMIT 20
    `).all(userId);

    return rows.map(r => ({
      id: r.id,
      filename: r.filename,
      filePath: r.file_path,
      size: r.size || 0,
      createdAt: r.created_at
    }));
  } catch (e) {
    return [];
  }
}

/**
 * Abre a pasta onde o backup foi salvo no Explorer do sistema.
 * @param {string} filePath 
 */
function openBackupFolder(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
    return { success: true };
  }
  return { success: false, message: 'file_not_found' };
}

/**
 * Remove um registro do histórico de backups.
 * @param {string} userId 
 * @param {number} backupId 
 */
function deleteBackupRecord(userId, backupId) {
  const db = getDb();
  try {
    db.prepare('DELETE FROM backups WHERE id = ? AND user_id = ?').run(backupId, userId);
    return { success: true };
  } catch (e) {
    return { success: false };
  }
}

module.exports = {
  exportBackup,
  importBackup,
  verifyBackupFile,
  getBackupHistory,
  openBackupFolder,
  deleteBackupRecord
};
