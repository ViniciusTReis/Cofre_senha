/**
 * notes-manager.js — CRUD de anotações (Cofre Senha)
 *
 * Gerencia criação, edição, exclusão, fixação e duplicação de notas.
 * O conteúdo (HTML) é criptografado antes de ser armazenado.
 */

const { v4: uuidv4 } = require('uuid');
const { getDb }      = require('./database');
const { encrypt, decrypt, verifyPassword } = require('./crypto');

/**
 * Retorna todas as notas do usuário (sem o conteúdo completo — apenas preview).
 */
function getAll(userId, key) {
  const db   = getDb();
  const rows = db.prepare(`
    SELECT * FROM notes WHERE user_id = ?
    ORDER BY is_pinned DESC, is_favorite DESC, updated_at DESC
  `).all(userId);

  return rows.map(row => {
    const title   = decrypt(row.title_enc,   key) || 'Sem título';
    const content = decrypt(row.content_enc, key) || '';

    // Gera preview removendo tags HTML
    const preview = content
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .substring(0, 120);

    return {
      id:         row.id,
      title,
      preview,
      isPinned:   row.is_pinned === 1,
      isFavorite: row.is_favorite === 1,
      createdAt:  row.created_at,
      updatedAt:  row.updated_at
    };
  });
}

/**
 * Retorna uma nota completa pelo ID (inclui conteúdo descriptografado).
 */
function getById(userId, id, key) {
  const db  = getDb();
  const row = db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) return null;

  return {
    id:         row.id,
    title:      decrypt(row.title_enc,   key) || 'Sem título',
    content:    decrypt(row.content_enc, key) || '',
    isPinned:   row.is_pinned === 1,
    isFavorite: row.is_favorite === 1,
    createdAt:  row.created_at,
    updatedAt:  row.updated_at
  };
}

/**
 * Cria uma nova nota.
 */
function create(userId, { title, content }, key) {
  const db = getDb();
  const id = uuidv4();

  db.prepare(`
    INSERT INTO notes (id, user_id, title_enc, content_enc)
    VALUES (?, ?, ?, ?)
  `).run(id, userId, encrypt(title || 'Nova anotação', key), encrypt(content || '', key));

  return { success: true, id };
}

/**
 * Atualiza uma nota existente.
 */
function update(userId, id, { title, content }, key) {
  const db = getDb();
  db.prepare(`
    UPDATE notes SET title_enc = ?, content_enc = ?, updated_at = strftime('%s', 'now')
    WHERE id = ? AND user_id = ?
  `).run(encrypt(title, key), encrypt(content, key), id, userId);
  return { success: true };
}

/**
 * Exclui uma nota permanentemente.
 */
async function deleteNote(userId, id, masterPassword, uniqueCode, key) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Se credenciais de confirmação forem informadas, valida-as
  if (masterPassword && uniqueCode) {
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);
    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  // Remove a nota do banco de dados
  db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(id, userId);
  return { success: true };
}

/** Alterna o estado "fixada" de uma nota. */
function togglePin(userId, id) {
  const db = getDb();
  db.prepare(`
    UPDATE notes SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END
    WHERE id = ? AND user_id = ?
  `).run(id, userId);
  return { success: true };
}

/** Alterna o favorito de uma nota. */
function toggleFavorite(userId, id) {
  const db = getDb();
  db.prepare(`
    UPDATE notes SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END
    WHERE id = ? AND user_id = ?
  `).run(id, userId);
  return { success: true };
}

/**
 * Duplica uma nota existente.
 */
function duplicate(userId, id, key) {
  const db    = getDb();
  const row   = db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) return { success: false };

  const newId    = uuidv4();
  const title    = decrypt(row.title_enc, key);
  const content  = decrypt(row.content_enc, key);

  db.prepare(`
    INSERT INTO notes (id, user_id, title_enc, content_enc)
    VALUES (?, ?, ?, ?)
  `).run(newId, userId, encrypt(`${title} (cópia)`, key), encrypt(content, key));

  return { success: true, id: newId };
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  delete: deleteNote,
  togglePin,
  toggleFavorite,
  duplicate
};
