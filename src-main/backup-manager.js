/**
 * backup-manager.js — Importação e exportação de dados (Cofre Senha)
 *
 * Formato: arquivo .cofresenha (JSON criptografado com AES-256)
 * O arquivo contém: usuário, grupos, senhas, notas, grupos de arquivos,
 * metadados de arquivos e configurações.
 *
 * Nota: o conteúdo binário dos arquivos NÃO está no backup por padrão.
 * (Os arquivos físicos precisam ser copiados separadamente).
 */

const path   = require('path');
const fs     = require('fs');
const { app } = require('electron');
const { getDb } = require('./database');
const { encrypt, decrypt, deriveKey, generateSalt, hashPassword, verifyPassword } = require('./crypto');
const { v4: uuidv4 } = require('uuid');

// Versão do formato de backup (para compatibilidade futura)
const BACKUP_VERSION = '1.0';

// ─── Exportação ───────────────────────────────────────────────────────────────

/**
 * Exporta todos os dados do usuário para um arquivo .cofresenha criptografado.
 *
 * @param {string} userId
 * @param {string} savePath     - Caminho destino do arquivo
 * @param {string} masterPassword
 * @param {Buffer} key          - Chave de criptografia da sessão
 */
function exportBackup(userId, savePath, masterPassword, key) {
  const db = getDb();

  try {
    // Coleta todos os dados brutos (ainda criptografados no banco)
    const user     = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const groups   = db.prepare('SELECT * FROM groups WHERE user_id = ?').all(userId);
    const passwords = db.prepare('SELECT * FROM passwords WHERE user_id = ?').all(userId);
    const pwDetails = db.prepare(`
      SELECT pd.* FROM password_details pd
      JOIN passwords p ON p.id = pd.password_id
      WHERE p.user_id = ?
    `).all(userId);
    const notes       = db.prepare('SELECT * FROM notes WHERE user_id = ?').all(userId);
    const fileGroups  = db.prepare('SELECT * FROM file_groups WHERE user_id = ?').all(userId);
    const filesMeta   = db.prepare('SELECT * FROM files WHERE user_id = ?').all(userId);
    const settings    = db.prepare('SELECT * FROM settings WHERE user_id = ?').all(userId);

    // Monta objeto de backup (dados ainda criptografados — mantém segurança em trânsito)
    const backupData = {
      version:         BACKUP_VERSION,
      exportedAt:      Math.floor(Date.now() / 1000),
      uniqueCodeHash:  user.unique_code_hash,  // Para validar na importação
      data: {
        user:       { name: user.name, salt: user.salt },
        groups,
        passwords,
        pwDetails,
        notes,
        fileGroups,
        filesMeta:  filesMeta.map(f => ({ ...f, file_path: undefined })), // Remove path local
        settings
      }
    };

    // Serializa e criptografa com AES-256 usando a senha mestre
    const json       = JSON.stringify(backupData);
    const backupSalt = generateSalt();
    const backupKey  = deriveKey(masterPassword, backupSalt);
    const encrypted  = encrypt(json, backupKey);

    // Formato final: salt(hex):encrypted_data
    const fileContent = `${backupSalt}:${encrypted}`;
    fs.writeFileSync(savePath, fileContent, 'utf8');

    // Registra o backup no banco
    db.prepare('INSERT INTO backups (user_id, filename) VALUES (?, ?)').run(userId, path.basename(savePath));

    return { success: true };

  } catch (error) {
    console.error('[Backup] Erro na exportação:', error);
    return { success: false, message: 'export_error' };
  }
}

// ─── Importação ───────────────────────────────────────────────────────────────

/**
 * Importa dados de um arquivo .cofresenha.
 *
 * @param {string} userId         - Usuário atual (destino)
 * @param {string} filePath       - Caminho do arquivo de backup
 * @param {string} masterPassword - Senha mestre atual (para descriptografar o backup)
 * @param {string} uniqueCode     - Código único do backup (para validação)
 * @param {'merge'|'replace'} mode
 * @param {Buffer} key            - Chave da sessão atual
 */
async function importBackup(userId, filePath, masterPassword, uniqueCode, mode, key) {
  const db = getDb();

  try {
    // Lê e descompacta o arquivo
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const colonIdx    = fileContent.indexOf(':');
    const backupSalt  = fileContent.substring(0, colonIdx);
    const encrypted   = fileContent.substring(colonIdx + 1);

    // Tenta descriptografar com a senha mestre fornecida
    let backupData;
    try {
      const backupKey = deriveKey(masterPassword, backupSalt);
      const json      = decrypt(encrypted, backupKey);
      backupData      = JSON.parse(json);
    } catch {
      return { success: false, message: 'wrong_password' };
    }

    // Verifica compatibilidade de versão
    if (!backupData.version || backupData.version !== BACKUP_VERSION) {
      return { success: false, message: 'incompatible_version' };
    }

    // Verifica se o backup pertence ao mesmo usuário (usando o código único)
    const codeMatch = await verifyPassword(uniqueCode, backupData.uniqueCodeHash);

    let isDifferentUser = !codeMatch;

    // Se pertence a outro usuário, retorna info para o renderer decidir
    if (isDifferentUser) {
      return {
        success: false,
        differentUser: true,
        message: 'different_user'
        // O renderer perguntará: mesclar, substituir ou cancelar
      };
    }

    // Importa os dados conforme o modo escolhido
    const currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    // Reusa a chave de sessão atual (os dados estão criptografados com a chave do backup)
    // Precisamos descriptografar os dados do backup e re-criptografar com a chave atual

    // Para simplificar: descriptografa com a chave derivada da senha mestre fornecida
    const backupKey = deriveKey(masterPassword, backupData.data.user.salt);

    if (mode === 'replace') {
      // Remove todos os dados existentes
      db.prepare('DELETE FROM groups WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM notes WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM file_groups WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM settings WHERE user_id = ?').run(userId);
    }

    // Re-criptografa e insere os dados
    const insertGroupStmt = db.prepare(`
      INSERT OR IGNORE INTO groups (id, user_id, name_enc, icon, color, is_favorite, order_index, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPasswordStmt = db.prepare(`
      INSERT OR IGNORE INTO passwords (id, group_id, user_id, name_enc, username_enc, password_enc, url_enc, notes_enc, category_enc, is_favorite, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertNoteStmt = db.prepare(`
      INSERT OR IGNORE INTO notes (id, user_id, title_enc, content_enc, is_pinned, is_favorite, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSettingStmt = db.prepare(`
      INSERT OR REPLACE INTO settings (user_id, key, value) VALUES (?, ?, ?)
    `);

    const tx = db.transaction(() => {
      // Re-criptografa grupos com a chave atual
      for (const g of backupData.data.groups) {
        const name = decrypt(g.name_enc, backupKey);
        insertGroupStmt.run(
          g.id, userId, encrypt(name, key),
          g.icon, g.color, g.is_favorite, g.order_index, g.created_at, g.updated_at
        );
      }

      // Re-criptografa senhas
      for (const p of backupData.data.passwords) {
        insertPasswordStmt.run(
          p.id, p.group_id, userId,
          p.name_enc     ? encrypt(decrypt(p.name_enc,     backupKey), key) : null,
          p.username_enc ? encrypt(decrypt(p.username_enc, backupKey), key) : null,
          p.password_enc ? encrypt(decrypt(p.password_enc, backupKey), key) : null,
          p.url_enc      ? encrypt(decrypt(p.url_enc,      backupKey), key) : null,
          p.notes_enc    ? encrypt(decrypt(p.notes_enc,    backupKey), key) : null,
          p.category_enc ? encrypt(decrypt(p.category_enc, backupKey), key) : null,
          p.is_favorite, p.created_at, p.updated_at
        );
      }

      // Re-criptografa notas
      for (const n of backupData.data.notes) {
        insertNoteStmt.run(
          n.id, userId,
          n.title_enc   ? encrypt(decrypt(n.title_enc,   backupKey), key) : encrypt('Sem título', key),
          n.content_enc ? encrypt(decrypt(n.content_enc, backupKey), key) : encrypt('', key),
          n.is_pinned, n.is_favorite, n.created_at, n.updated_at
        );
      }

      // Configurações
      for (const s of backupData.data.settings) {
        insertSettingStmt.run(userId, s.key, s.value);
      }
    });

    tx();

    return {
      success: true,
      imported: {
        groups:    backupData.data.groups.length,
        passwords: backupData.data.passwords.length,
        notes:     backupData.data.notes.length
      }
    };

  } catch (error) {
    console.error('[Backup] Erro na importação:', error);
    return { success: false, message: 'import_error' };
  }
}

module.exports = { exportBackup, importBackup };
