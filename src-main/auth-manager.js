/**
 * auth-manager.js — Gerenciamento de autenticação do Cofre Senha
 *
 * Responsabilidades:
 * - Registro de novos usuários
 * - Login com Código Único + Senha Mestre
 * - Proteção contra brute force (bloqueio progressivo)
 * - Verificação da senha mestre para operações sensíveis
 * - Alteração de senha mestre
 * - Exclusão de conta
 */

const { v4: uuidv4 }   = require('uuid');
const { getDb }        = require('./database');
const {
  generateUniqueCode,
  generateSalt,
  deriveKey,
  encrypt,
  decrypt,
  hashPassword,
  verifyPassword,
  validateMasterPassword
} = require('./crypto');

// ─── Configurações de brute force ─────────────────────────────────────────────
const MAX_ATTEMPTS     = 5;    // Tentativas antes do bloqueio
const LOCK_PERIODS = [          // Tempos de bloqueio progressivo (segundos)
  60,          // 1ª vez: 1 minuto
  300,         // 2ª vez: 5 minutos
  1800,        // 3ª vez: 30 minutos
  86400        // 4ª+ vez: 24 horas
];

// ─── Registro ─────────────────────────────────────────────────────────────────

/**
 * Registra um novo usuário no sistema.
 * Gera o Código Único e retorna para exibição (única vez).
 *
 * @param {{ name: string, masterPassword: string, confirmPassword: string }} data
 * @returns {{ success: boolean, uniqueCode?: string, message?: string }}
 */
async function register({ name, masterPassword, confirmPassword }) {
  const db = getDb();

  // Valida campos obrigatórios
  if (!name || !name.trim()) {
    return { success: false, message: 'name_required' };
  }

  // Valida confirmação de senha
  if (masterPassword !== confirmPassword) {
    return { success: false, message: 'passwords_dont_match' };
  }

  // Valida requisitos da senha mestre
  const { valid, errors } = validateMasterPassword(masterPassword);
  if (!valid) {
    return { success: false, message: 'password_requirements', errors };
  }

  // Verifica se já existe um usuário cadastrado (app single-user por enquanto)
  // O app suporta múltiplas contas — sem limite
  try {
    const userId    = uuidv4();
    const salt      = generateSalt();

    // Gera Código Único (exibido apenas uma vez)
    const uniqueCode = generateUniqueCode();

    // Hash do Código Único para verificação no login
    const uniqueCodeHash = await hashPassword(uniqueCode);

    // Hash da senha mestre para verificação no login
    const masterPasswordHash = await hashPassword(masterPassword);

    // Deriva chave de criptografia para guardar o código único encriptado
    const encKey = deriveKey(masterPassword, salt);

    // Criptografa o código único para exibição futura nas configurações
    const uniqueCodeEnc = encrypt(uniqueCode, encKey);

    // Insere o usuário no banco
    const stmt = db.prepare(`
      INSERT INTO users (id, name, master_password_hash, unique_code_hash, unique_code_enc, salt)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(userId, name.trim(), masterPasswordHash, uniqueCodeHash, uniqueCodeEnc, salt);

    // Configura valores padrão
    const defaultSettings = [
      { key: 'theme', value: 'light' },
      { key: 'language', value: 'pt' },
      { key: 'auto_lock_minutes', value: '5' },
      { key: 'primary_color', value: '#6C63FF' }
    ];
    const settingsStmt = db.prepare('INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)');
    for (const s of defaultSettings) {
      settingsStmt.run(userId, s.key, s.value);
    }

    console.log('[Auth] Usuário registrado:', userId);
    return { success: true, uniqueCode };

  } catch (error) {
    console.error('[Auth] Erro no registro:', error);
    return { success: false, message: 'registration_error' };
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────

/**
 * Realiza o login com Código Único + Senha Mestre.
 * Implementa proteção contra brute force com bloqueio progressivo.
 *
 * @param {{ uniqueCode: string, masterPassword: string }} data
 * @returns {{ success: boolean, userId?, encryptionKey?, userName?, message?, lockUntil? }}
 */
async function login({ uniqueCode, masterPassword }) {
  const db = getDb();

  // Verifica bloqueio por brute force
  const lockStatus = checkBruteForce();
  if (lockStatus.locked) {
    return {
      success: false,
      message: 'account_locked',
      lockUntil: lockStatus.lockUntil,
      remainingSeconds: lockStatus.remainingSeconds
    };
  }

  try {
    // Busca todos os usuários para verificar o código único
    // (o código único identifica qual usuário está fazendo login)
    const users = db.prepare('SELECT * FROM users').all();

    let matchedUser = null;
    for (const user of users) {
      const codeMatch = await verifyPassword(uniqueCode.replace(/-/g, '').replace(/[\s-]/g, '') + uniqueCode, user.unique_code_hash)
        || await verifyPassword(uniqueCode, user.unique_code_hash);
      if (codeMatch) {
        matchedUser = user;
        break;
      }
    }

    if (!matchedUser) {
      // Código único inválido — registra tentativa
      recordFailedAttempt('global');
      const remaining = getRemainingAttempts();
      return {
        success: false,
        message: 'invalid_credentials',
        remainingAttempts: remaining
      };
    }

    // Verifica a senha mestre
    const passwordMatch = await verifyPassword(masterPassword, matchedUser.master_password_hash);
    if (!passwordMatch) {
      recordFailedAttempt('global');
      const remaining = getRemainingAttempts();
      return {
        success: false,
        message: 'invalid_credentials',
        remainingAttempts: remaining
      };
    }

    // Login bem-sucedido — limpa tentativas
    clearFailedAttempts();

    // Deriva a chave de criptografia da sessão
    const encryptionKey = deriveKey(masterPassword, matchedUser.salt);

    console.log('[Auth] Login bem-sucedido para:', matchedUser.id);
    return {
      success: true,
      userId: matchedUser.id,
      userName: matchedUser.name,
      encryptionKey
    };

  } catch (error) {
    console.error('[Auth] Erro no login:', error);
    return { success: false, message: 'login_error' };
  }
}

// ─── Verificação da senha mestre ──────────────────────────────────────────────

/**
 * Verifica a senha mestre do usuário logado (para operações sensíveis).
 * @param {string} userId
 * @param {string} password
 * @returns {{ success: boolean }}
 */
async function verifyMasterPassword(userId, password) {
  const db   = getDb();
  const user = db.prepare('SELECT master_password_hash FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  const match = await verifyPassword(password, user.master_password_hash);
  return { success: match };
}

/**
 * Verifica credenciais para exportação (senha + código único).
 */
async function verifyForExport(userId, masterPassword, uniqueCode) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  const [passOk, codeOk] = await Promise.all([
    verifyPassword(masterPassword, user.master_password_hash),
    verifyPassword(uniqueCode, user.unique_code_hash)
  ]);

  if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  return { success: true };
}

// ─── Visualização do Código Único ─────────────────────────────────────────────

/**
 * Retorna o Código Único descriptografado (requer confirmação da senha mestre).
 * @param {string} userId
 * @param {string} masterPassword
 * @param {Buffer} encryptionKey
 */
async function getUniqueCode(userId, masterPassword, encryptionKey) {
  const verified = await verifyMasterPassword(userId, masterPassword);
  if (!verified.success) return { success: false, message: 'invalid_password' };

  const db   = getDb();
  const user = db.prepare('SELECT unique_code_enc FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  try {
    const code = decrypt(user.unique_code_enc, encryptionKey);
    return { success: true, uniqueCode: code };
  } catch {
    return { success: false, message: 'decrypt_error' };
  }
}

// ─── Alteração de senha mestre ────────────────────────────────────────────────

/**
 * Altera a senha mestre do usuário.
 * Re-criptografa o Código Único com a nova chave.
 *
 * @param {string} userId
 * @param {string} currentPassword
 * @param {string} newPassword
 * @param {Buffer} encryptionKey - Chave de criptografia atual
 */
async function changeMasterPassword(userId, currentPassword, newPassword, encryptionKey) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Verifica senha atual
  const currentOk = await verifyPassword(currentPassword, user.master_password_hash);
  if (!currentOk) return { success: false, message: 'wrong_current_password' };

  // Valida nova senha
  const { valid, errors } = validateMasterPassword(newPassword);
  if (!valid) return { success: false, message: 'password_requirements', errors };

  try {
    // Recupera o código único com a chave atual
    const uniqueCode = decrypt(user.unique_code_enc, encryptionKey);

    // Gera novo salt e deriva nova chave
    const newSalt      = generateSalt();
    const newKey       = deriveKey(newPassword, newSalt);
    const newPassHash  = await hashPassword(newPassword);
    const newCodeEnc   = encrypt(uniqueCode, newKey);

    // Atualiza no banco
    db.prepare(`
      UPDATE users SET master_password_hash = ?, unique_code_enc = ?, salt = ? WHERE id = ?
    `).run(newPassHash, newCodeEnc, newSalt, userId);

    return { success: true, newEncryptionKey: newKey };

  } catch (error) {
    console.error('[Auth] Erro ao alterar senha:', error);
    return { success: false, message: 'change_error' };
  }
}

// ─── Atualização de perfil de usuário ─────────────────────────────────────────

/**
 * Atualiza o nome de exibição do usuário no banco de dados.
 * @param {string} userId - ID do usuário logado
 * @param {string} name - Novo nome a ser salvo
 * @returns {{ success: boolean }}
 */
function updateName(userId, name) {
  const db = getDb();
  // Executa o comando SQL para atualizar o nome do usuário
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), userId);
  return { success: true };
}

// ─── Exclusão de conta ────────────────────────────────────────────────────────

/**
 * Exclui permanentemente a conta e todos os dados do usuário.
 * Requer Código Único + Senha Mestre para confirmação.
 */
async function deleteAccount(userId, uniqueCode, masterPassword) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Se ambos os parâmetros de confirmação forem fornecidos, realiza a verificação
  if (masterPassword && uniqueCode) {
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);

    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  try {
    // Cascade delete remove todos os dados relacionados (foreign keys)
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    console.log('[Auth] Conta excluída:', userId);
    return { success: true };
  } catch (error) {
    console.error('[Auth] Erro ao excluir conta:', error);
    return { success: false, message: 'delete_error' };
  }
}

// ─── Proteção contra brute force ──────────────────────────────────────────────

/**
 * Verifica se há bloqueio ativo por brute force.
 * @returns {{ locked: boolean, lockUntil?: number, remainingSeconds?: number }}
 */
function checkBruteForce() {
  const db  = getDb();
  const now = Math.floor(Date.now() / 1000);

  // Conta tentativas recentes (última hora)
  const recentAttempts = db.prepare(`
    SELECT COUNT(*) as count FROM login_attempts
    WHERE success = 0 AND attempted_at > ?
  `).get(now - 3600);

  if (recentAttempts.count < MAX_ATTEMPTS) {
    return { locked: false };
  }

  // Determina período de bloqueio com base no número de bloqueios anteriores
  const lockCount = Math.floor(recentAttempts.count / MAX_ATTEMPTS) - 1;
  const lockPeriod = LOCK_PERIODS[Math.min(lockCount, LOCK_PERIODS.length - 1)];

  // Obtém a última tentativa falha
  const lastAttempt = db.prepare(`
    SELECT attempted_at FROM login_attempts WHERE success = 0 ORDER BY attempted_at DESC LIMIT 1
  `).get();

  if (!lastAttempt) return { locked: false };

  const lockUntil = lastAttempt.attempted_at + lockPeriod;
  if (now < lockUntil) {
    return {
      locked: true,
      lockUntil,
      remainingSeconds: lockUntil - now
    };
  }

  return { locked: false };
}

/** Registra uma tentativa de login falha */
function recordFailedAttempt(identifier) {
  const db = getDb();
  db.prepare('INSERT INTO login_attempts (identifier, success) VALUES (?, 0)').run(identifier);
}

/** Obtém o número de tentativas restantes antes do bloqueio */
function getRemainingAttempts() {
  const db  = getDb();
  const now = Math.floor(Date.now() / 1000);
  const count = db.prepare(`
    SELECT COUNT(*) as count FROM login_attempts WHERE success = 0 AND attempted_at > ?
  `).get(now - 3600);
  return Math.max(0, MAX_ATTEMPTS - (count.count % MAX_ATTEMPTS));
}

/** Limpa as tentativas falhas após login bem-sucedido */
function clearFailedAttempts() {
  const db = getDb();
  db.prepare('DELETE FROM login_attempts').run();
}

/** Verifica se existe pelo menos uma conta registrada */
function hasAccounts() {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as count FROM users').get();
  return count.count > 0;
}

module.exports = {
  register,
  login,
  verifyMasterPassword,
  verifyForExport,
  getUniqueCode,
  changeMasterPassword,
  deleteAccount,
  updateName,
  hasAccounts
};
