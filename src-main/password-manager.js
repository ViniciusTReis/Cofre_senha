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
  // Se a chave de criptografia não estiver presente na sessão, retorna lista vazia de forma segura
  if (!key) return [];

  const db = getDb();
  // Busca todos os grupos do usuário juntamente com a quantidade de senhas vinculadas a cada um
  const rows = db.prepare(`
    SELECT g.*,
           COUNT(p.id) as password_count
    FROM groups g
    LEFT JOIN passwords p ON p.group_id = g.id
    WHERE g.user_id = ?
    GROUP BY g.id
    ORDER BY g.is_favorite DESC, g.order_index ASC, g.created_at ASC
  `).all(userId);

  // Descriptografa os dados de cada grupo utilizando a chave da sessão
  return rows.map(row => decryptGroup(row, key));
}

/**
 * Cria um novo grupo.
 * @param {string} userId - ID do usuário proprietário
 * @param {Object} data - Dados do grupo (nome, ícone, cor)
 * @param {Buffer} key - Chave de criptografia da sessão
 */
function createGroup(userId, { name, icon, color }, key) {
  // Garante a existência da chave antes de criptografar
  if (!key) return { success: false, message: 'key_required' };

  const db  = getDb();
  const id  = uuidv4();
  // Obtém o índice da última ordem para ordenação dos cards
  const max = db.prepare('SELECT MAX(order_index) as m FROM groups WHERE user_id = ?').get(userId);

  // Insere o grupo criptografado no banco de dados SQLite
  db.prepare(`
    INSERT INTO groups (id, user_id, name_enc, icon, color, order_index)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, userId, encrypt(name, key), icon || 'folder', color || '#6C63FF', (max?.m ?? 0) + 1);

  return { success: true, id };
}

/**
 * Atualiza um grupo existente.
 * @param {string} userId - ID do usuário proprietário
 * @param {string} id - ID do grupo a ser modificado
 * @param {Object} data - Novos dados do grupo
 * @param {Buffer} key - Chave de criptografia da sessão
 */
function updateGroup(userId, id, { name, icon, color }, key) {
  // Garante a existência da chave antes de criptografar
  if (!key) return { success: false, message: 'key_required' };

  const db = getDb();
  // Atualiza nome criptografado, ícone, cor e timestamp de alteração do grupo
  db.prepare(`
    UPDATE groups SET name_enc = ?, icon = ?, color = ?, updated_at = strftime('%s', 'now')
    WHERE id = ? AND user_id = ?
  `).run(encrypt(name, key), icon, color, id, userId);
  return { success: true };
}

/**
 * Exclui um grupo. Caso existam senhas vinculadas, exige a confirmação da senha mestre.
 * @param {string} userId - ID do usuário proprietário
 * @param {string} id - ID do grupo a ser excluído
 * @param {string} [masterPassword] - Senha mestre enviada para confirmação
 * @param {string} [uniqueCode] - Código único opcional
 * @param {Buffer} key - Chave de criptografia da sessão
 */
async function deleteGroup(userId, id, masterPassword, uniqueCode, key) {
  const db   = getDb();
  // Busca o usuário logado para validar o hash da senha mestre
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false, message: 'user_not_found' };

  // Verifica a contagem de senhas cadastradas no grupo
  const countRow = db.prepare('SELECT COUNT(*) as count FROM passwords WHERE group_id = ? AND user_id = ?').get(id, userId);
  const passwordCount = countRow ? countRow.count : 0;

  // Se houver senhas no grupo, exige obrigatoriamente a senha mestre
  if (passwordCount > 0) {
    if (!masterPassword) {
      return { success: false, message: 'master_password_required' };
    }

    // Valida a senha mestre fornecida pelo usuário
    const passOk = await verifyPassword(masterPassword, user.master_password_hash);
    if (!passOk) {
      return { success: false, message: 'invalid_master_password' };
    }
  } else if (masterPassword && uniqueCode) {
    // Se credenciais adicionais foram passadas mesmo sem senhas, faz a verificação normal
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);
    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  // Executa a exclusão em cascata das senhas e do grupo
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
 * @param {string} userId - ID do usuário
 * @param {string} groupId - ID do grupo selecionado ou 'all'
 * @param {Buffer} key - Chave de criptografia da sessão
 */
function getPasswordsByGroup(userId, groupId, key) {
  // Retorna array vazio se a chave de sessão não estiver carregada
  if (!key) return [];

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

  // Mapeia cada registro descriptografando os dados sensíveis
  return rows.map(row => decryptPassword(row, key));
}

/**
 * Retorna uma senha específica pelo ID.
 * @param {string} userId - ID do usuário
 * @param {string} id - ID da senha
 * @param {Buffer} key - Chave de criptografia
 */
function getPasswordById(userId, id, key) {
  if (!key) return null;
  const db  = getDb();
  const row = db.prepare('SELECT * FROM passwords WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) return null;
  return decryptPassword(row, key);
}

/**
 * Cria uma nova senha no cofre e salva detalhes adicionais caso fornecidos.
 * @param {string} userId - ID do usuário
 * @param {Object} data - Dados da senha e informações adicionais
 * @param {Buffer} key - Chave de criptografia da sessão
 */
function createPassword(userId, data, key) {
  if (!key) return { success: false, message: 'key_required' };

  const db = getDb();
  const id = uuidv4();
  const targetGroupId = data.groupId || data.group_id;

  // Criptografa e insere a senha principal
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

  // Se forem passadas informações adicionais (2FA, usuário de recuperação, telefone)
  if (data.twoFactor || data.recovery || data.phone || data.authType) {
    updatePasswordDetails(userId, id, {
      authType:  data.authType || '',
      twoFactor: data.twoFactor || '',
      recovery:  data.recovery || '',
      phone:     data.phone || ''
    }, key);
  }

  return { success: true, id };
}

/**
 * Atualiza uma senha existente e suas informações adicionais.
 * @param {string} userId - ID do usuário
 * @param {string} id - ID da senha a ser editada
 * @param {Object} data - Novos dados da senha
 * @param {Buffer} key - Chave de criptografia da sessão
 */
function updatePassword(userId, id, data, key) {
  if (!key) return { success: false, message: 'key_required' };

  const db = getDb();
  const targetGroupId = data.groupId || data.group_id;

  // Atualiza os campos principais da senha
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

  // Atualiza também os detalhes adicionais se enviados
  if (data.twoFactor !== undefined || data.recovery !== undefined || data.phone !== undefined || data.authType !== undefined) {
    updatePasswordDetails(userId, id, {
      authType:  data.authType || '',
      twoFactor: data.twoFactor || '',
      recovery:  data.recovery || '',
      phone:     data.phone || ''
    }, key);
  }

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
  if (!key) return null;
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
  if (!key) return { success: false };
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
      encrypt(data.authType  || '', key),
      encrypt(data.twoFactor || '', key),
      encrypt(data.recovery  || '', key),
      encrypt(data.phone     || '', key),
      passwordId
    );
  } else {
    db.prepare(`
      INSERT INTO password_details (id, password_id, auth_type_enc, two_factor_enc, recovery_enc, phone_enc)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(), passwordId,
      encrypt(data.authType  || '', key),
      encrypt(data.twoFactor || '', key),
      encrypt(data.recovery  || '', key),
      encrypt(data.phone     || '', key)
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
  const db = getDb();
  // Busca detalhes adicionais vinculados à senha (se houver)
  let detailsObj = {};
  try {
    const detailsRow = db.prepare('SELECT * FROM password_details WHERE password_id = ?').get(row.id);
    if (detailsRow) {
      detailsObj = {
        authType:  decrypt(detailsRow.auth_type_enc,  key),
        twoFactor: decrypt(detailsRow.two_factor_enc, key),
        recovery:  decrypt(detailsRow.recovery_enc,   key),
        phone:     decrypt(detailsRow.phone_enc,      key)
      };
    }
  } catch (err) {
    console.error('[PasswordManager] Erro ao carregar detalhes adicionais:', err);
  }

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
    updatedAt:   row.updated_at,
    authType:    detailsObj.authType || '',
    twoFactor:   detailsObj.twoFactor || '',
    recovery:    detailsObj.recovery || '',
    phone:       detailsObj.phone || ''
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
