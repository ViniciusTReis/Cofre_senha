/**
 * crypto.js — Módulo de criptografia do Cofre Senha
 *
 * Implementa:
 * - AES-256-GCM para criptografia simétrica de todos os dados
 * - PBKDF2 para derivação segura da chave a partir da senha mestre
 * - bcryptjs para hash da senha mestre e do código único
 * - Geração do Código Único de 25 caracteres
 *
 * IMPORTANTE: A chave de criptografia NUNCA é armazenada em disco.
 * Ela é derivada da senha mestre em memória a cada sessão.
 */

const crypto   = require('crypto');
const bcrypt   = require('bcryptjs');

// Constantes de segurança
const BCRYPT_ROUNDS     = 12;      // Fator de custo do bcrypt
const PBKDF2_ITERATIONS = 600000;  // Iterações PBKDF2 (recomendação NIST 2023)
const PBKDF2_KEYLEN     = 32;      // 256 bits para AES-256
const PBKDF2_DIGEST     = 'sha512';
const AES_ALGO          = 'aes-256-gcm';
const IV_LENGTH         = 16;      // 128 bits
const AUTH_TAG_LENGTH   = 16;      // 128 bits (GCM)

// Charset para o Código Único (sem caracteres ambíguos: 0, O, I, l)
const CODE_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_SEGMENT_LENGTH = 5;
const CODE_SEGMENTS       = 5;
const CODE_TOTAL_LENGTH   = CODE_SEGMENT_LENGTH * CODE_SEGMENTS; // 25 chars + 4 hífens

// ─── Geração do Código Único ──────────────────────────────────────────────────

/**
 * Gera um código único no formato XXXXX-XXXXX-XXXXX-XXXXX-XXXXX.
 * Usa crypto.randomBytes para máxima entropia.
 * @returns {string} Código único formatado
 */
function generateUniqueCode() {
  const bytes = crypto.randomBytes(CODE_TOTAL_LENGTH);
  let code = '';

  for (let i = 0; i < CODE_TOTAL_LENGTH; i++) {
    if (i > 0 && i % CODE_SEGMENT_LENGTH === 0) code += '-';
    code += CODE_CHARSET[bytes[i] % CODE_CHARSET.length];
  }

  return code; // Ex.: A9K2X-M8Q7P-T4Z1N-R6W5Y-F3L8C
}

// ─── Derivação de chave ───────────────────────────────────────────────────────

/**
 * Deriva uma chave AES-256 a partir da senha mestre usando PBKDF2.
 * O salt é armazenado no banco (não é secreto, serve para impedir rainbow tables).
 * @param {string} masterPassword - Senha mestre em texto puro
 * @param {string} salt           - Salt hexadecimal (armazenado no banco)
 * @returns {Buffer} Chave de 32 bytes para AES-256
 */
function deriveKey(masterPassword, salt) {
  return crypto.pbkdf2Sync(
    masterPassword,
    Buffer.from(salt, 'hex'),
    PBKDF2_ITERATIONS,
    PBKDF2_KEYLEN,
    PBKDF2_DIGEST
  );
}

/**
 * Gera um novo salt aleatório para uso no PBKDF2.
 * @returns {string} Salt em formato hexadecimal (32 bytes = 64 chars hex)
 */
function generateSalt() {
  return crypto.randomBytes(32).toString('hex');
}

// ─── Criptografia AES-256-GCM ─────────────────────────────────────────────────

/**
 * Criptografa um valor usando AES-256-GCM.
 * O resultado inclui IV + AuthTag + CipherText em base64.
 * @param {string|object} value - Valor a criptografar (objetos são serializados)
 * @param {Buffer} key          - Chave de 32 bytes derivada via deriveKey()
 * @returns {string} Dados criptografados em base64 (IV:authTag:ciphertext)
 */
function encrypt(value, key) {
  if (value === null || value === undefined) return null;

  // Serializa objetos para string
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);

  const iv     = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGO, key, iv, { authTagLength: AUTH_TAG_LENGTH });

  const encrypted = Buffer.concat([
    cipher.update(text, 'utf8'),
    cipher.final()
  ]);

  const authTag = cipher.getAuthTag();

  // Formato: iv(hex):authTag(hex):ciphertext(base64)
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('base64')}`;
}

/**
 * Descriptografa um valor criptografado com encrypt().
 * @param {string} encryptedValue - String no formato iv:authTag:ciphertext
 * @param {Buffer} key            - Chave de 32 bytes
 * @returns {string} Valor descriptografado em texto puro
 */
function decrypt(encryptedValue, key) {
  if (!encryptedValue) return null;

  const parts = encryptedValue.split(':');
  if (parts.length !== 3) throw new Error('Formato de dados criptografados inválido.');

  const iv         = Buffer.from(parts[0], 'hex');
  const authTag    = Buffer.from(parts[1], 'hex');
  const ciphertext = Buffer.from(parts[2], 'base64');

  const decipher = crypto.createDecipheriv(AES_ALGO, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);

  return decrypted.toString('utf8');
}

/**
 * Criptografa um Buffer binário (para arquivos).
 * @param {Buffer} buffer - Dados binários a criptografar
 * @param {Buffer} key    - Chave AES-256
 * @returns {Buffer} Buffer com IV + AuthTag + dados criptografados
 */
function encryptBuffer(buffer, key) {
  const iv     = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGO, key, iv, { authTagLength: AUTH_TAG_LENGTH });

  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const authTag   = cipher.getAuthTag();

  // Formato binário: [IV(16)] + [AuthTag(16)] + [CipherData]
  return Buffer.concat([iv, authTag, encrypted]);
}

/**
 * Descriptografa um Buffer binário criptografado com encryptBuffer().
 * @param {Buffer} encBuffer - Buffer criptografado
 * @param {Buffer} key       - Chave AES-256
 * @returns {Buffer} Dados originais descriptografados
 */
function decryptBuffer(encBuffer, key) {
  const iv         = encBuffer.subarray(0, IV_LENGTH);
  const authTag    = encBuffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = encBuffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(AES_ALGO, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

// ─── Hash de senha (bcrypt) ───────────────────────────────────────────────────

/**
 * Gera um hash bcrypt da senha.
 * @param {string} password - Senha em texto puro
 * @returns {Promise<string>} Hash bcrypt
 */
async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verifica se uma senha corresponde a um hash bcrypt.
 * @param {string} password - Senha em texto puro
 * @param {string} hash     - Hash bcrypt armazenado
 * @returns {Promise<boolean>}
 */
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

// ─── Validação de senha mestre ────────────────────────────────────────────────

/**
 * Valida os requisitos da senha mestre.
 * @param {string} password - Senha a validar
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateMasterPassword(password) {
  const errors = [];

  if (!password || password.length < 12)       errors.push('min_length');
  if (!/[A-Z]/.test(password))                 errors.push('uppercase');
  if (!/[a-z]/.test(password))                 errors.push('lowercase');
  if (!/[0-9]/.test(password))                 errors.push('number');
  if (!/[^A-Za-z0-9]/.test(password))          errors.push('symbol');

  return { valid: errors.length === 0, errors };
}

/**
 * Calcula a força da senha (0-100).
 * @param {string} password
 * @returns {{ score: number, label: 'weak'|'fair'|'strong'|'very_strong' }}
 */
function passwordStrength(password) {
  if (!password) return { score: 0, label: 'weak' };

  let score = 0;

  // Comprimento
  if (password.length >= 8)  score += 10;
  if (password.length >= 12) score += 10;
  if (password.length >= 16) score += 10;
  if (password.length >= 20) score += 10;

  // Diversidade de caracteres
  if (/[a-z]/.test(password)) score += 10;
  if (/[A-Z]/.test(password)) score += 15;
  if (/[0-9]/.test(password)) score += 15;
  if (/[^A-Za-z0-9]/.test(password)) score += 20;

  // Múltiplos símbolos
  const symbolCount = (password.match(/[^A-Za-z0-9]/g) || []).length;
  if (symbolCount >= 2) score += 10;

  // Penalidades
  if (/^[a-z]+$/.test(password))   score -= 20; // Só minúsculas
  if (/^[0-9]+$/.test(password))   score -= 20; // Só números
  if (/(.)\1{2,}/.test(password))  score -= 10; // Repetições

  score = Math.max(0, Math.min(100, score));

  let label;
  if (score < 30)       label = 'weak';
  else if (score < 60)  label = 'fair';
  else if (score < 80)  label = 'strong';
  else                  label = 'very_strong';

  return { score, label };
}

module.exports = {
  generateUniqueCode,
  generateSalt,
  deriveKey,
  encrypt,
  decrypt,
  encryptBuffer,
  decryptBuffer,
  hashPassword,
  verifyPassword,
  validateMasterPassword,
  passwordStrength
};
