const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dataDirectory = path.join(__dirname, "data");

if (!fs.existsSync(dataDirectory)) {
  fs.mkdirSync(dataDirectory, { recursive: true });
}

const databasePath = path.join(dataDirectory, "zenthor.db");
const db = new Database(databasePath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ======================================================
// CONTATOS
// ======================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE,
    email TEXT,
    company TEXT,
    notes TEXT,
    whatsapp_jid TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// ======================================================
// CONVERSAS
// ======================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_id INTEGER NOT NULL,
    status TEXT DEFAULT 'open',
    assigned_agent TEXT,
    ai_enabled INTEGER NOT NULL DEFAULT 0,
    ai_agent_id INTEGER,
    whatsapp_jid TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
  );
`);

// ======================================================
// MENSAGENS
// ======================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    sender TEXT NOT NULL,
    content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text',
    whatsapp_message_id TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id)
  );
`);

// ======================================================
// OPORTUNIDADES
// ======================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS opportunities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    value REAL DEFAULT 0,
    stage TEXT DEFAULT 'lead',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contact_id) REFERENCES contacts(id)
  );
`);

// ======================================================
// AGENTES DE IA
// ======================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS agents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    avatar TEXT DEFAULT '',
    personality TEXT DEFAULT '',
    tone TEXT DEFAULT 'profissional',
    system_prompt TEXT DEFAULT '',
    provider TEXT NOT NULL DEFAULT 'ollama',
    model TEXT NOT NULL DEFAULT 'qwen3.5:4b',
    temperature REAL NOT NULL DEFAULT 0.7,
    rules TEXT DEFAULT '',
    knowledge_base TEXT DEFAULT '',
    welcome_message TEXT DEFAULT '',
    absence_message TEXT DEFAULT '',
    company_name TEXT DEFAULT '',
    business_niche TEXT DEFAULT '',
    business_description TEXT DEFAULT '',
    business_hours TEXT DEFAULT '',
    whatsapp_accounts TEXT DEFAULT '',
    activation_keywords TEXT DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// ======================================================
// CONFIGURAÇÕES DO SISTEMA
// ======================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key TEXT NOT NULL UNIQUE,
    setting_value TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'general',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// ======================================================
// FUNÇÕES DE MIGRAÇÃO
// ======================================================

function getColumns(tableName) {
  return db
    .prepare("PRAGMA table_info(" + tableName + ")")
    .all()
    .map((column) => column.name);
}

function addColumnIfMissing(tableName, columnName, columnDefinition) {
  const columns = getColumns(tableName);

  if (!columns.includes(columnName)) {
    db.exec(
      "ALTER TABLE " +
        tableName +
        " ADD COLUMN " +
        columnName +
        " " +
        columnDefinition
    );
  }
}

// ======================================================
// MIGRAÇÕES DOS CONTATOS
// ======================================================

addColumnIfMissing("contacts", "whatsapp_jid", "TEXT");

// ======================================================
// MIGRAÇÕES DAS CONVERSAS
// ======================================================

addColumnIfMissing("conversations", "whatsapp_jid", "TEXT");

addColumnIfMissing(
  "conversations",
  "ai_enabled",
  "INTEGER NOT NULL DEFAULT 0"
);

addColumnIfMissing("conversations", "ai_agent_id", "INTEGER");

// ======================================================
// MIGRAÇÕES DAS MENSAGENS
// ======================================================

addColumnIfMissing(
  "messages",
  "is_read",
  "INTEGER NOT NULL DEFAULT 0"
);

addColumnIfMissing("messages", "whatsapp_message_id", "TEXT");

// ======================================================
// MIGRAÇÕES DOS AGENTES
// ======================================================

const agentColumns = [
  ["provider", "TEXT NOT NULL DEFAULT 'ollama'"],
  ["company_name", "TEXT DEFAULT ''"],
  ["business_niche", "TEXT DEFAULT ''"],
  ["business_description", "TEXT DEFAULT ''"],
  ["business_hours", "TEXT DEFAULT ''"],
  ["whatsapp_accounts", "TEXT DEFAULT ''"],
  ["activation_keywords", "TEXT DEFAULT ''"],
  ["response_delay", "INTEGER NOT NULL DEFAULT -1"],
  ["response_length", "TEXT NOT NULL DEFAULT 'equilibrada'"],
];

for (const [columnName, columnType] of agentColumns) {
  addColumnIfMissing("agents", columnName, columnType);
}

// ======================================================
// CONFIGURAÇÕES PADRÃO
// ======================================================

const defaultSettings = [
  // Empresa
  ["company_name", "", "company"],
  ["company_description", "", "company"],
  ["company_email", "", "company"],
  ["company_phone", "", "company"],
  ["company_website", "", "company"],
  ["company_address", "", "company"],
  ["company_logo", "", "company"],

  // Sistema
  ["system_language", "pt-BR", "general"],
  ["system_timezone", "America/Sao_Paulo", "general"],
  ["system_date_format", "DD/MM/YYYY", "general"],
  ["system_theme", "dark", "general"],
  ["system_notifications", "true", "general"],

  // Inteligência artificial
  ["ai_global_enabled", "false", "ai"],
  ["ai_default_provider", "ollama", "ai"],
  ["ai_default_model", "qwen3.5:4b", "ai"],
  ["ai_default_temperature", "0.7", "ai"],
  ["ai_response_delay", "3", "ai"],
  ["ai_response_length", "equilibrada", "ai"],
  ["ai_max_history", "20", "ai"],
  ["ai_auto_reply", "true", "ai"],

  // Notificações
  ["notifications_enabled", "true", "notifications"],
  ["notifications_new_message", "true", "notifications"],
  ["notifications_new_contact", "true", "notifications"],
  ["notifications_new_opportunity", "true", "notifications"],
  ["notifications_ai_response", "false", "notifications"],

  // Automações
  ["automation_enabled", "false", "automations"],
  ["automation_welcome_message", "false", "automations"],
  ["automation_out_of_hours", "false", "automations"],
  ["automation_follow_up", "false", "automations"],

  // Integrações
  ["integration_ollama_url", "http://127.0.0.1:11434", "integrations"],
  ["integration_webhook_url", "", "integrations"],

  // Backup
  ["backup_enabled", "false", "backup"],
  ["backup_frequency", "daily", "backup"],
  ["backup_retention", "7", "backup"],
];

const insertDefaultSetting = db.prepare(`
  INSERT OR IGNORE INTO app_settings (
    setting_key,
    setting_value,
    category
  )
  VALUES (?, ?, ?)
`);

const insertDefaultSettingsTransaction = db.transaction(() => {
  for (const setting of defaultSettings) {
    insertDefaultSetting.run(
      setting[0],
      setting[1],
      setting[2]
    );
  }
});

insertDefaultSettingsTransaction();

// Migra o antigo padrão de 1 segundo para 3 segundos sem sobrescrever
// uma preferência que o usuário já tenha alterado manualmente.
db.prepare(`
  UPDATE app_settings
  SET setting_value = '3', updated_at = CURRENT_TIMESTAMP
  WHERE setting_key = 'ai_response_delay' AND setting_value = '1'
`).run();

// ======================================================
// ÍNDICES
// ======================================================

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_agents_active
  ON agents(is_active);

  CREATE INDEX IF NOT EXISTS idx_agents_provider
  ON agents(provider);

  CREATE INDEX IF NOT EXISTS idx_conversations_contact
  ON conversations(contact_id);

  CREATE INDEX IF NOT EXISTS idx_conversations_ai
  ON conversations(ai_enabled);

  CREATE INDEX IF NOT EXISTS idx_conversations_ai_agent
  ON conversations(ai_agent_id);

  CREATE INDEX IF NOT EXISTS idx_contacts_whatsapp_jid
  ON contacts(whatsapp_jid);

  CREATE INDEX IF NOT EXISTS idx_conversations_whatsapp_jid
  ON conversations(whatsapp_jid);

  CREATE INDEX IF NOT EXISTS idx_messages_conversation
  ON messages(conversation_id);

  CREATE INDEX IF NOT EXISTS idx_messages_unread
  ON messages(conversation_id, sender, is_read);

  CREATE INDEX IF NOT EXISTS idx_messages_whatsapp_id
  ON messages(whatsapp_message_id);

  CREATE INDEX IF NOT EXISTS idx_app_settings_category
  ON app_settings(category);
`);

// ======================================================
// INTEGRIDADE DA IA
// ======================================================

db.exec(`
  UPDATE conversations
  SET
    ai_enabled = 0,
    ai_agent_id = NULL
  WHERE ai_enabled = 1
    AND ai_agent_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM agents
      WHERE agents.id = conversations.ai_agent_id
        AND agents.is_active = 1
    );
`);

// ======================================================
// NORMALIZAÇÃO DOS PROVEDORES DOS AGENTES
// ======================================================

db.exec(`
  UPDATE agents
  SET provider = 'ollama'
  WHERE provider IS NULL
    OR TRIM(provider) = ''
    OR provider NOT IN (
      'ollama',
      'openai',
      'claude',
      'gemini',
      'webhook'
    );
`);

// ======================================================
// EXPORTAÇÃO
// ======================================================

module.exports = db;