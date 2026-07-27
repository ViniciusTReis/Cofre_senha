/**
 * files-manager.js — CRUD de arquivos e grupos de arquivos (Cofre Senha)
 *
 * Os arquivos são armazenados criptografados no sistema de arquivos do usuário.
 * O banco de dados guarda apenas metadados e o caminho do arquivo .enc.
 * Formatos suportados: PNG, JPG, JPEG, WEBP, PDF, TXT, DOCX, XLSX
 */

const { v4: uuidv4 }  = require('uuid');
const path            = require('path');
const fs              = require('fs');
const { app }         = require('electron');
const { getDb }       = require('./database');
const { encrypt, decrypt, encryptBuffer, decryptBuffer, verifyPassword } = require('./crypto');

// Tipos MIME permitidos
const ALLOWED_MIME = {
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf':  'application/pdf',
  '.txt':  'text/plain',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

// Diretório base para arquivos criptografados
function getFilesDir(userId) {
  const dir = path.join(app.getPath('userData'), 'files', userId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// ─── Grupos de Arquivos ───────────────────────────────────────────────────────

function getFileGroups(userId, key) {
  const db   = getDb();
  const rows = db.prepare(`
    SELECT fg.*, COUNT(f.id) as file_count
    FROM file_groups fg
    LEFT JOIN files f ON f.file_group_id = fg.id
    WHERE fg.user_id = ?
    GROUP BY fg.id
    ORDER BY fg.created_at ASC
  `).all(userId);

  return rows.map(row => ({
    id:        row.id,
    name:      decrypt(row.name_enc, key),
    icon:      row.icon,
    color:     row.color,
    fileCount: row.file_count || 0,
    createdAt: row.created_at
  }));
}

function createFileGroup(userId, { name, icon, color }, key) {
  const db = getDb();
  const id = uuidv4();

  db.prepare(`
    INSERT INTO file_groups (id, user_id, name_enc, icon, color)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, userId, encrypt(name, key), icon || 'folder', color || '#6C63FF');

  return { success: true, id };
}

function updateFileGroup(userId, id, { name, icon, color }, key) {
  const db = getDb();
  db.prepare(`
    UPDATE file_groups SET name_enc = ?, icon = ?, color = ?
    WHERE id = ? AND user_id = ?
  `).run(encrypt(name, key), icon, color, id, userId);
  return { success: true };
}

async function deleteFileGroup(userId, id, masterPassword, uniqueCode) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Valida credenciais se fornecidas
  if (masterPassword && uniqueCode) {
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);
    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  // Apaga os arquivos físicos do grupo
  const files = db.prepare('SELECT file_path FROM files WHERE file_group_id = ?').all(id);
  for (const f of files) {
    if (fs.existsSync(f.file_path)) fs.unlinkSync(f.file_path);
  }

  db.prepare('DELETE FROM file_groups WHERE id = ? AND user_id = ?').run(id, userId);
  return { success: true };
}

// ─── Arquivos ─────────────────────────────────────────────────────────────────

function getFilesByGroup(userId, groupId, key) {
  const db   = getDb();
  let rows;

  // Se o grupo for 'all' ou não fornecido, busca todos os arquivos do usuário
  if (!groupId || groupId === 'all') {
    rows = db.prepare(`
      SELECT * FROM files WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(userId);
  } else {
    rows = db.prepare(`
      SELECT * FROM files WHERE file_group_id = ? AND user_id = ?
      ORDER BY created_at DESC
    `).all(groupId, userId);
  }

  return rows.map(row => ({
    id:           row.id,
    fileGroupId:  row.file_group_id,
    name:         decrypt(row.name_enc, key),
    description:  decrypt(row.description_enc, key),
    mimeType:     row.mime_type,
    size:         row.size,
    isFavorite:   !!row.is_favorite,
    hasThumbnail: !!row.thumbnail_enc,
    thumbnail:    row.thumbnail_enc ? decrypt(row.thumbnail_enc, key) : null,
    createdAt:    row.created_at,
    updatedAt:    row.updated_at
  }));
}

/**
 * Adiciona um arquivo ao cofre (criptografa e salva no disco).
 * Aceita apenas imagens e PDFs.
 */
async function addFile(userId, groupId, filePath, name, description, key) {
  const db = getDb();

  // Valida extensão (apenas imagens e PDFs conforme instrução do usuário)
  const ext = path.extname(filePath).toLowerCase();
  const mimeType = ALLOWED_MIME[ext];
  if (!mimeType) return { success: false, message: 'unsupported_format' };

  // Garante que exista um file_group_id válido
  let targetGroupId = groupId;
  if (!targetGroupId || targetGroupId === 'all' || targetGroupId === 'default') {
    let group = db.prepare('SELECT id FROM file_groups WHERE user_id = ? LIMIT 1').get(userId);
    if (!group) {
      const newGroupId = uuidv4();
      db.prepare(`
        INSERT INTO file_groups (id, user_id, name_enc, icon, color)
        VALUES (?, ?, ?, ?, ?)
      `).run(newGroupId, userId, encrypt('Geral', key), 'folder', '#6C63FF');
      targetGroupId = newGroupId;
    } else {
      targetGroupId = group.id;
    }
  }

  // Lê o arquivo original
  let fileBuffer;
  try {
    fileBuffer = fs.readFileSync(filePath);
  } catch (e) {
    return { success: false, message: 'read_error' };
  }

  const fileId      = uuidv4();
  const filesDir    = getFilesDir(userId);
  const encFilePath = path.join(filesDir, `${fileId}.enc`);

  try {
    // Criptografa e salva no disco
    const encBuffer = encryptBuffer(fileBuffer, key);
    fs.writeFileSync(encFilePath, encBuffer);

    // Gera thumbnail para imagens
    let thumbnailEnc = null;
    if (mimeType.startsWith('image/')) {
      const b64 = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
      thumbnailEnc = encrypt(b64, key);
    }

    // Insere metadados no banco
    db.prepare(`
      INSERT INTO files (id, file_group_id, user_id, name_enc, description_enc, mime_type, size, file_path, thumbnail_enc)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      fileId, targetGroupId, userId,
      encrypt(name || path.basename(filePath), key),
      encrypt(description || '', key),
      mimeType,
      fileBuffer.length,
      encFilePath,
      thumbnailEnc
    );

    return { success: true, id: fileId };
  } catch (e) {
    // Limpa arquivo parcial se houver erro
    if (fs.existsSync(encFilePath)) fs.unlinkSync(encFilePath);
    console.error('[Files] Erro ao adicionar arquivo:', e);
    return { success: false, message: 'save_error' };
  }
}

/**
 * Alterna o estado de favorito de um arquivo.
 */
function toggleFileFavorite(userId, fileId) {
  const db = getDb();
  db.prepare(`
    UPDATE files SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END
    WHERE id = ? AND user_id = ?
  `).run(fileId, userId);
  return { success: true };
}

/**
 * Retorna o conteúdo descriptografado de um arquivo.
 */
function getFileContent(userId, fileId, key) {
  const db  = getDb();
  const row = db.prepare('SELECT * FROM files WHERE id = ? AND user_id = ?').get(fileId, userId);
  if (!row) return null;

  try {
    const encBuffer = fs.readFileSync(row.file_path);
    const data      = decryptBuffer(encBuffer, key);

    return {
      id:       row.id,
      name:     decrypt(row.name_enc, key),
      mimeType: row.mime_type,
      size:     row.size,
      data      // Buffer com dados originais
    };
  } catch (e) {
    console.error('[Files] Erro ao ler arquivo:', e);
    return null;
  }
}

/**
 * Atualiza os metadados de um arquivo (nome, descrição).
 */
function updateFile(userId, id, { name, description }, key) {
  const db = getDb();
  db.prepare(`
    UPDATE files SET name_enc = ?, description_enc = ?, updated_at = strftime('%s', 'now')
    WHERE id = ? AND user_id = ?
  `).run(encrypt(name, key), encrypt(description, key), id, userId);
  return { success: true };
}

/**
 * Exclui um arquivo permanentemente do cofre.
 */
async function deleteFile(userId, id, masterPassword, uniqueCode) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { success: false };

  // Valida credenciais se fornecidas
  if (masterPassword && uniqueCode) {
    const [passOk, codeOk] = await Promise.all([
      verifyPassword(masterPassword, user.master_password_hash),
      verifyPassword(uniqueCode, user.unique_code_hash)
    ]);
    if (!passOk || !codeOk) return { success: false, message: 'invalid_credentials' };
  }

  // Remove o arquivo físico criptografado
  const file = db.prepare('SELECT file_path FROM files WHERE id = ? AND user_id = ?').get(id, userId);
  if (file && fs.existsSync(file.file_path)) {
    fs.unlinkSync(file.file_path);
  }

  // Remove o registro do banco de dados
  db.prepare('DELETE FROM files WHERE id = ? AND user_id = ?').run(id, userId);
  return { success: true };
}

module.exports = {
  getFileGroups,
  createFileGroup,
  updateFileGroup,
  deleteFileGroup,
  getFilesByGroup,
  addFile,
  toggleFileFavorite,
  getFileContent,
  updateFile,
  deleteFile
};
