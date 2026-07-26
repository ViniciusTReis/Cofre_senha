/**
 * settings-manager.js — Gerenciamento de configurações do usuário (Cofre Senha)
 *
 * As configurações são armazenadas em pares chave/valor no banco SQLite.
 * Não há criptografia nas configurações (são preferências não sensíveis).
 *
 * Chaves padrão:
 * - theme: 'light' | 'dark' | 'native'
 * - language: 'pt' | 'en' | 'es'
 * - primary_color: '#6C63FF'
 * - auto_lock_minutes: '5' (0 = desabilitado)
 * - font_size: '14'
 * - show_password_temp: 'false'
 * - backup_auto: 'false'
 * - backup_folder: ''
 * - request_password_export: 'true'
 */

const { getDb } = require('./database');

/**
 * Retorna todas as configurações do usuário como objeto chave/valor.
 */
function getAll(userId) {
  const db   = getDb();
  const rows = db.prepare('SELECT key, value FROM settings WHERE user_id = ?').all(userId);
  return Object.fromEntries(rows.map(r => [r.key, r.value]));
}

/**
 * Retorna uma configuração específica.
 * @returns {string|null}
 */
function get(userId, key) {
  const db  = getDb();
  const row = db.prepare('SELECT value FROM settings WHERE user_id = ? AND key = ?').get(userId, key);
  return row ? row.value : null;
}

/**
 * Define ou atualiza uma configuração.
 */
function set(userId, key, value) {
  const db = getDb();
  db.prepare('INSERT OR REPLACE INTO settings (user_id, key, value) VALUES (?, ?, ?)').run(
    userId, key, String(value)
  );
  return { success: true };
}

/**
 * Define múltiplas configurações de uma vez (transação).
 * @param {Record<string, string>} data - Objeto { chave: valor }
 */
function setMultiple(userId, data) {
  const db   = getDb();
  const stmt = db.prepare('INSERT OR REPLACE INTO settings (user_id, key, value) VALUES (?, ?, ?)');
  const tx   = db.transaction(() => {
    for (const [key, value] of Object.entries(data)) {
      stmt.run(userId, key, String(value));
    }
  });
  tx();
  return { success: true };
}

module.exports = { getAll, get, set, setMultiple };
