/**
 * password-manager.js — CRUD de grupos e senhas (Cofre Senha)
 *
 * Todos os dados são criptografados antes de serem gravados no banco
 * e descriptografados ao serem lidos, usando a chave da sessão.
 */

const { v4: uuidv4 }  = require('uuid');
const { getDb }       = require('./database');
const { encrypt, decrypt, verifyPassword } = require('./crypto');

// ─── Grupos ───────────────────────────────────────────────────────────────────

/**
 * Retorna todos os grupos do usuário com contagem de senhas.
 * @param {string} userId
 * @param {Buffer} key - Chave de criptografia da sessão
 */
function getGroups(userId, key) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT g.*,
           COUNT(p.id) as password_count
    FROM groups g
    LEFT JOIN passwords p ON p.group_id = g.id
    WHERE g.user_id = ?
    GROUP BY g.id
    ORDER BY g.is_favorite DESC, g.order_index ASC, g.created_at ASC
  `).all(userId);

  return rows.map(row => decryptGroup(row, key));
}

/**
 * Cria um novo grupo.
 */
function createGroup(userId, { name, icon, color }, key) {
  const db  = getDb();
  const id  = uuidv4();
  const max = db.prepare('SELECT MAX(order_index) as m FROM groups WHERE user_id = ?').get(userId);

  db.prepare(`
    INSERT INTO groups (id, user_id, name_enc, icon, color, order_index)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, userId, encrypt(name, key), icon || 'folder', color || '#6C63FF', (max?.m ?? 0) + 1);

  return { success: true, id };
}

/**
 * Atualiza um grupo existente.
 */
function updateGroup(userId, id, { name, icon, color }, key) {
  const db = getDb();
  db.prepare(`
    UPDATE groups SET name_enc = ?, icon = ?, color = ?, updated_at = strftime('%s', 'now')
    WHERE id = ? AND user_id = ?
  `).run(encrypt(name, key), icon, color, id, userId);
  return { success: true };
}

/**
 * Exclui um grupo e todas as suas senhas.
 */
async function deleteGroup(userId, id, masterPassword, uniqueCode, key) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Caso senha e código único tenham sido passados, valida as credenciais
  if (masterPassword && uniqueCode) {
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);
    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  // Executa exclusão do grupo (as senhas vinculadas serão removidas por cascata ou diretamente)
  db.prepare('DELETE FROM passwords WHERE group_id = ? AND user_id = ?').run(id, userId);
  db.prepare('DELETE FROM groups WHERE id = ? AND user_id = ?').run(id, userId);
  return { success: true };
}

/**
 * Alterna o favorito de um grupo.
 */
function toggleGroupFavorite(userId, id) {
  const db = getDb();
  db.prepare(`
    UPDATE groups SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END
    WHERE id = ? AND user_id = ?
  `).run(id, userId);
  return { success: true };
}

/**
 * Reordena os grupos conforme a ordem fornecida.
 */
function reorderGroups(userId, orderedIds) {
  const db   = getDb();
  const stmt = db.prepare('UPDATE groups SET order_index = ? WHERE id = ? AND user_id = ?');
  const tx   = db.transaction(() => {
    orderedIds.forEach((index, id) => stmt.run(index, id, userId));
  });
  tx();
  return { success: true };
}

// ─── Senhas ───────────────────────────────────────────────────────────────────

/**
 * Retorna todas as senhas de um grupo (ou todas as senhas se groupId for 'all' ou nulo).
 */
function getPasswordsByGroup(userId, groupId, key) {
  const db = getDb();
  let rows;

  // Se o grupo for 'all' ou não for especificado, busca todas as senhas do usuário
  if (!groupId || groupId === 'all') {
    rows = db.prepare(`
      SELECT * FROM passwords WHERE user_id = ?
      ORDER BY is_favorite DESC, updated_at DESC
    `).all(userId);
  } else {
    rows = db.prepare(`
      SELECT * FROM passwords WHERE group_id = ? AND user_id = ?
      ORDER BY is_favorite DESC, updated_at DESC
    `).all(groupId, userId);
  }

  return rows.map(row => decryptPassword(row, key));
}

/**
 * Retorna uma senha específica pelo ID.
 */
function getPasswordById(userId, id, key) {
  const db  = getDb();
  const row = db.prepare('SELECT * FROM passwords WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) return null;
  return decryptPassword(row, key);
}

/**
 * Cria uma nova senha no cofre.
 */
function createPassword(userId, data, key) {
  const db = getDb();
  const id = uuidv4();
  const targetGroupId = data.groupId || data.group_id;

  db.prepare(`
    INSERT INTO passwords (id, group_id, user_id, name_enc, username_enc, password_enc, url_enc, notes_enc, category_enc, is_favorite)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, targetGroupId, userId,
    encrypt(data.name || '',     key),
    encrypt(data.username || '', key),
    encrypt(data.password || '', key),
    encrypt(data.url || '',      key),
    encrypt(data.notes || '',    key),
    encrypt(data.category || '', key),
    data.isFavorite ? 1 : 0
  );

  return { success: true, id };
}

/**
 * Atualiza uma senha existente.
 */
function updatePassword(userId, id, data, key) {
  const db = getDb();
  const targetGroupId = data.groupId || data.group_id;

  db.prepare(`
    UPDATE passwords
    SET name_enc = ?, username_enc = ?, password_enc = ?, url_enc = ?,
        notes_enc = ?, category_enc = ?, is_favorite = ?, group_id = ?,
        updated_at = strftime('%s', 'now')
    WHERE id = ? AND user_id = ?
  `).run(
    encrypt(data.name || '',     key),
    encrypt(data.username || '', key),
    encrypt(data.password || '', key),
    encrypt(data.url || '',      key),
    encrypt(data.notes || '',    key),
    encrypt(data.category || '', key),
    data.isFavorite ? 1 : 0,
    targetGroupId,
    id, userId
  );
  return { success: true };
}

/**
 * Exclui uma senha do cofre.
 */
async function deletePassword(userId, id, masterPassword, uniqueCode, key) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Se credenciais forem fornecidas, faz a validação
  if (masterPassword && uniqueCode) {
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);
    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  // Remove a senha do banco de dados
  db.prepare('DELETE FROM passwords WHERE id = ? AND user_id = ?').run(id, userId);
  return { success: true };
}

/**
 * Alterna favorito de uma senha.
 */
function togglePasswordFavorite(userId, id) {
  const db = getDb();
  db.prepare(`
    UPDATE passwords SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END
    WHERE id = ? AND user_id = ?
  `).run(id, userId);
  return { success: true };
}

// ─── Detalhes adicionais da senha ─────────────────────────────────────────────

/**
 * Retorna os detalhes adicionais de uma senha.
 */
function getPasswordDetails(userId, passwordId, key) {
  const db = getDb();
  // Verifica que a senha pertence ao usuário
  const pwd = db.prepare('SELECT id FROM passwords WHERE id = ? AND user_id = ?').get(passwordId, userId);
  if (!pwd) return null;

  const row = db.prepare('SELECT * FROM password_details WHERE password_id = ?').get(passwordId);
  if (!row) return null;

  return {
    id:          row.id,
    passwordId:  row.password_id,
    authType:    decrypt(row.auth_type_enc,  key),
    twoFactor:   decrypt(row.two_factor_enc, key),
    recovery:    decrypt(row.recovery_enc,   key),
    phone:       decrypt(row.phone_enc,      key),
    createdAt:   row.created_at,
    updatedAt:   row.updated_at
  };
}

/**
 * Cria ou atualiza os detalhes adicionais de uma senha.
 */
function updatePasswordDetails(userId, passwordId, data, key) {
  const db  = getDb();
  const pwd = db.prepare('SELECT id FROM passwords WHERE id = ? AND user_id = ?').get(passwordId, userId);
  if (!pwd) return { success: false };

  const existing = db.prepare('SELECT id FROM password_details WHERE password_id = ?').get(passwordId);

  if (existing) {
    db.prepare(`
      UPDATE password_details
      SET auth_type_enc = ?, two_factor_enc = ?, recovery_enc = ?, phone_enc = ?,
          updated_at = strftime('%s', 'now')
      WHERE password_id = ?
    `).run(
      encrypt(data.authType,  key),
      encrypt(data.twoFactor, key),
      encrypt(data.recovery,  key),
      encrypt(data.phone,     key),
      passwordId
    );
  } else {
    db.prepare(`
      INSERT INTO password_details (id, password_id, auth_type_enc, two_factor_enc, recovery_enc, phone_enc)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(), passwordId,
      encrypt(data.authType,  key),
      encrypt(data.twoFactor, key),
      encrypt(data.recovery,  key),
      encrypt(data.phone,     key)
    );
  }

  return { success: true };
}

// ─── Helpers de descriptografia ───────────────────────────────────────────────

function decryptGroup(row, key) {
  return {
    id:            row.id,
    userId:        row.user_id,
    name:          decrypt(row.name_enc, key),
    icon:          row.icon,
    color:         row.color,
    isFavorite:    row.is_favorite === 1,
    orderIndex:    row.order_index,
    passwordCount: row.password_count || 0,
    createdAt:     row.created_at,
    updatedAt:     row.updated_at
  };
}

function decryptPassword(row, key) {
  return {
    id:          row.id,
    groupId:     row.group_id,
    userId:      row.user_id,
    name:        decrypt(row.name_enc,     key),
    username:    decrypt(row.username_enc, key),
    password:    decrypt(row.password_enc, key),
    url:         decrypt(row.url_enc,      key),
    notes:       decrypt(row.notes_enc,    key),
    category:    decrypt(row.category_enc, key),
    isFavorite:  row.is_favorite === 1,
    createdAt:   row.created_at,
    updatedAt:   row.updated_at
  };
}

module.exports = {
  getGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  toggleGroupFavorite,
  reorderGroups,
  getPasswordsByGroup,
  getPasswordById,
  createPassword,
  updatePassword,
  deletePassword,
  togglePasswordFavorite,
  getPasswordDetails,
  updatePasswordDetails
};
