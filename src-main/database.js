/**
 * database.js — Inicialização e criação das tabelas SQLite (Cofre Senha)
 *
 * Utiliza better-sqlite3 (síncrono) para gerenciar o banco de dados local.
 * O banco é armazenado no diretório de dados do usuário do Electron.
 * Todos os dados sensíveis são gravados já criptografados pelos managers.
 */

const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');

let db = null;

/**
 * Retorna a instância do banco de dados (singleton).
 * Garante que initDatabase() foi chamado antes.
 */
function getDb() {
  if (!db) throw new Error('Banco de dados não inicializado. Chame initDatabase() primeiro.');
  return db;
}

/**
 * Inicializa o banco de dados SQLite e cria todas as tabelas necessárias.
 * Chamado uma única vez na inicialização do app (main.js).
 */
function initDatabase() {
  const dbPath = path.join(app.getPath('userData'), 'cofre_senha.db');
  db = new Database(dbPath);

  // Habilita WAL mode para melhor performance em escritas concorrentes
  db.pragma('journal_mode = WAL');
  // Habilita foreign keys
  db.pragma('foreign_keys = ON');

  // Cria todas as tabelas necessárias
  db.exec(`
    -- ─── Usuários ──────────────────────────────────────────────────────────
    -- Armazena informações básicas da conta, nunca a senha em texto puro
    CREATE TABLE IF NOT EXISTS users (
      id                    TEXT PRIMARY KEY,
      name                  TEXT NOT NULL,
      master_password_hash  TEXT NOT NULL,   -- bcrypt hash da senha mestre
      unique_code_hash      TEXT NOT NULL,   -- bcrypt hash do código único
      unique_code_enc       TEXT NOT NULL,   -- código único criptografado (AES-256) para exibição
      salt                  TEXT NOT NULL,   -- salt para derivação da chave de criptografia
      created_at            INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Tentativas de login ───────────────────────────────────────────────
    -- Controla brute force e bloqueio progressivo
    CREATE TABLE IF NOT EXISTS login_attempts (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier   TEXT NOT NULL,            -- hash do código único tentado
      success      INTEGER NOT NULL DEFAULT 0,
      attempted_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Grupos de senhas ─────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS groups (
      id           TEXT PRIMARY KEY,
      user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name_enc     TEXT NOT NULL,            -- nome criptografado
      icon         TEXT NOT NULL DEFAULT 'folder',
      color        TEXT NOT NULL DEFAULT '#6C63FF',
      is_favorite  INTEGER NOT NULL DEFAULT 0,
      order_index  INTEGER NOT NULL DEFAULT 0,
      created_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Senhas ───────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS passwords (
      id           TEXT PRIMARY KEY,
      group_id     TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name_enc     TEXT NOT NULL,            -- nome do serviço (criptografado)
      username_enc TEXT,                     -- usuário/email (criptografado)
      password_enc TEXT NOT NULL,            -- senha (criptografada)
      url_enc      TEXT,                     -- URL (criptografada)
      notes_enc    TEXT,                     -- notas (criptografadas)
      category_enc TEXT,                     -- categoria (criptografada)
      is_favorite  INTEGER NOT NULL DEFAULT 0,
      created_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Detalhes adicionais das senhas ───────────────────────────────────
    CREATE TABLE IF NOT EXISTS password_details (
      id              TEXT PRIMARY KEY,
      password_id     TEXT NOT NULL REFERENCES passwords(id) ON DELETE CASCADE,
      auth_type_enc   TEXT,                  -- tipo de autenticação
      two_factor_enc  TEXT,                  -- info de 2FA
      recovery_enc    TEXT,                  -- usuário de recuperação
      phone_enc       TEXT,                  -- telefone vinculado
      created_at      INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at      INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Notas ────────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS notes (
      id           TEXT PRIMARY KEY,
      user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title_enc    TEXT NOT NULL,            -- título (criptografado)
      content_enc  TEXT,                     -- conteúdo HTML (criptografado)
      is_pinned    INTEGER NOT NULL DEFAULT 0,
      is_favorite  INTEGER NOT NULL DEFAULT 0,
      created_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Grupos de arquivos ───────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS file_groups (
      id           TEXT PRIMARY KEY,
      user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name_enc     TEXT NOT NULL,            -- nome da categoria (criptografado)
      icon         TEXT NOT NULL DEFAULT 'folder',
      color        TEXT NOT NULL DEFAULT '#6C63FF',
      created_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Arquivos ─────────────────────────────────────────────────────────
    -- Os dados brutos são armazenados no sistema de arquivos (criptografados).
    -- Aqui ficam apenas metadados e o caminho do arquivo criptografado.
    CREATE TABLE IF NOT EXISTS files (
      id             TEXT PRIMARY KEY,
      file_group_id  TEXT NOT NULL REFERENCES file_groups(id) ON DELETE CASCADE,
      user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name_enc       TEXT NOT NULL,          -- nome original (criptografado)
      description_enc TEXT,                  -- descrição (criptografada)
      mime_type      TEXT NOT NULL,
      size           INTEGER NOT NULL DEFAULT 0,
      file_path      TEXT NOT NULL,          -- caminho do arquivo .enc no disco
      thumbnail_enc  TEXT,                   -- thumbnail base64 (criptografado)
      is_favorite    INTEGER NOT NULL DEFAULT 0,
      created_at     INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
      updated_at     INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Configurações ────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS settings (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key      TEXT NOT NULL,
      value    TEXT NOT NULL,
      UNIQUE(user_id, key)
    );

    -- ─── Registros de backup ──────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS backups (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      filename    TEXT NOT NULL,
      file_path   TEXT,
      size        INTEGER NOT NULL DEFAULT 0,
      created_at  INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
    );

    -- ─── Índices para performance ──────────────────────────────────────────
    CREATE INDEX IF NOT EXISTS idx_groups_user    ON groups(user_id);
    CREATE INDEX IF NOT EXISTS idx_passwords_group ON passwords(group_id);
    CREATE INDEX IF NOT EXISTS idx_passwords_user  ON passwords(user_id);
    CREATE INDEX IF NOT EXISTS idx_notes_user      ON notes(user_id);
    CREATE INDEX IF NOT EXISTS idx_files_group     ON files(file_group_id);
    CREATE INDEX IF NOT EXISTS idx_files_user      ON files(user_id);
    CREATE INDEX IF NOT EXISTS idx_settings_user   ON settings(user_id);
    CREATE INDEX IF NOT EXISTS idx_login_attempts  ON login_attempts(identifier, attempted_at);
  `);

  // Migrations seguras para alterar tabelas existentes
  try {
    db.prepare('ALTER TABLE files ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE backups ADD COLUMN file_path TEXT').run();
  } catch (e) {}

  try {
    db.prepare('ALTER TABLE backups ADD COLUMN size INTEGER NOT NULL DEFAULT 0').run();
  } catch (e) {}

  console.log('[DB] Banco de dados inicializado em:', dbPath);
  return db;
}

module.exports = { initDatabase, getDb };
