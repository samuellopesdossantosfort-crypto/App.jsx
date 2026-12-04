
const path = require("path");
const fs = require("fs");
const QRCode = require("qrcode");
const db = require("./database.cjs");

const AUTH_DIR = path.join(__dirname, "data", "whatsapp-auth");

let socket = null;
let state = "disconnected";
let qrDataUrl = null;
let lastError = null;
let connectedUser = null;
let reconnectTimer = null;
let connecting = false;
let intentionalDisconnect = false;
let baileysModule = null;

// Callback configurado pelo server.cjs para executar o atendimento de IA.
let autoReplyHandler = null;

// Evita execuções simultâneas de IA na mesma conversa.
const conversationQueues = new Map();

function setAutoReplyHandler(handler) {
  if (typeof handler !== "function") {
    autoReplyHandler = null;
    return;
  }

  autoReplyHandler = handler;
}

function ensureSchema() {
  const addColumn = (table, name, definition) => {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all();

    if (!columns.some((column) => column.name === name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  };

  addColumn("contacts", "whatsapp_jid", "TEXT");
  addColumn("conversations", "whatsapp_jid", "TEXT");
  addColumn("conversations", "ai_enabled", "INTEGER NOT NULL DEFAULT 0");
  addColumn("conversations", "ai_agent_id", "INTEGER");
  addColumn("messages", "whatsapp_message_id", "TEXT");
  addColumn("messages", "is_read", "INTEGER NOT NULL DEFAULT 0");

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_whatsapp_jid
      ON contacts(whatsapp_jid)
      WHERE whatsapp_jid IS NOT NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_whatsapp_message_id
      ON messages(whatsapp_message_id)
      WHERE whatsapp_message_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_conversations_whatsapp_jid
      ON conversations(whatsapp_jid);

    CREATE INDEX IF NOT EXISTS idx_conversations_ai
      ON conversations(ai_enabled);

    CREATE INDEX IF NOT EXISTS idx_conversations_ai_agent
      ON conversations(ai_agent_id);

    CREATE INDEX IF NOT EXISTS idx_messages_unread
      ON messages(conversation_id, sender, is_read);
  `);
}

function getStatus() {
  return {
    success: true,
    state,
    connected: state === "connected",
    qr: qrDataUrl,
    user: connectedUser,
    lastError,
  };
}

function extractMessageText(message) {
  if (!message) return "";

  if (typeof message === "string") {
    return message.trim();
  }

  const content =
    message.conversation ||
    message.extendedTextMessage?.text ||
    message.imageMessage?.caption ||
    message.videoMessage?.caption ||
    message.documentMessage?.caption ||
    message.buttonsResponseMessage?.selectedDisplayText ||
    message.templateButtonReplyMessage?.selectedDisplayText ||
    message.listResponseMessage?.title ||
    message.listResponseMessage?.singleSelectReply?.selectedRowId ||
    message.interactiveResponseMessage?.body?.text ||
    message.documentWithCaptionMessage?.message?.documentMessage?.caption ||
    message.editedMessage?.message?.protocolMessage?.editedMessage?.conversation ||
    message.ephemeralMessage?.message?.conversation ||
    message.ephemeralMessage?.message?.extendedTextMessage?.text ||
    message.viewOnceMessage?.message?.imageMessage?.caption ||
    message.viewOnceMessage?.message?.videoMessage?.caption ||
    message.viewOnceMessageV2?.message?.imageMessage?.caption ||
    message.viewOnceMessageV2?.message?.videoMessage?.caption;

  return typeof content === "string" ? content.trim() : "";
}

function jidToPhone(jid) {
  if (!jid || !jid.endsWith("@s.whatsapp.net")) {
    return null;
  }

  const value = jid.split("@")[0].split(":")[0].replace(/\D/g, "");

  return value || null;
}

function isValidIndividualJid(jid) {
  if (!jid || typeof jid !== "string") {
    return false;
  }

  if (
    jid === "status@broadcast" ||
    jid.endsWith("@g.us") ||
    jid.endsWith("@broadcast") ||
    jid.endsWith("@newsletter")
  ) {
    return false;
  }

  return (
    jid.endsWith("@s.whatsapp.net") ||
    jid.endsWith("@lid")
  );
}

function getOrCreateContact(jid, pushName) {
  const phone = jidToPhone(jid);

  let contact = db.prepare(`
    SELECT *
    FROM contacts
    WHERE whatsapp_jid = ?
       OR (? IS NOT NULL AND phone = ?)
    LIMIT 1
  `).get(jid, phone, phone);

  if (!contact) {
    const result = db.prepare(`
      INSERT INTO contacts (
        name,
        phone,
        whatsapp_jid
      )
      VALUES (?, ?, ?)
    `).run(
      pushName || phone || "Contato WhatsApp",
      phone,
      jid
    );

    contact = db.prepare(
      "SELECT * FROM contacts WHERE id = ?"
    ).get(result.lastInsertRowid);
  } else {
    db.prepare(`
      UPDATE contacts
      SET
        whatsapp_jid = ?,
        name = CASE
          WHEN (name IS NULL OR name = '' OR name = phone)
            AND ? IS NOT NULL
            AND ? <> ''
          THEN ?
          ELSE name
        END,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      jid,
      pushName,
      pushName,
      pushName,
      contact.id
    );

    contact = db.prepare(
      "SELECT * FROM contacts WHERE id = ?"
    ).get(contact.id);
  }

  return contact;
}

function getOrCreateConversation(jid, pushName) {
  const contact = getOrCreateContact(jid, pushName);

  let conversation = db.prepare(`
    SELECT *
    FROM conversations
    WHERE contact_id = ?
      AND whatsapp_jid = ?
    ORDER BY id DESC
    LIMIT 1
  `).get(contact.id, jid);

  if (!conversation) {
    const result = db.prepare(`
      INSERT INTO conversations (
        contact_id,
        status,
        whatsapp_jid,
        ai_enabled
      )
      VALUES (?, 'open', ?, 0)
    `).run(contact.id, jid);

    conversation = db.prepare(
      "SELECT * FROM conversations WHERE id = ?"
    ).get(result.lastInsertRowid);
  }

  return {
    contact,
    conversation,
  };
}

// Persiste uma mensagem e retorna informações para o processamento da IA.
// Esta função não executa a IA por conta própria.
function persistIncomingMessage(message) {
  const key = message?.key || {};
  const jid = key.remoteJid;

  if (!isValidIndividualJid(jid)) {
    return {
      inserted: false,
      reason: "invalid_jid",
    };
  }

  const text = extractMessageText(message.message);

  if (!text) {
    return {
      inserted: false,
      reason: "empty_message",
    };
  }

  const remoteId = key.id || null;

  if (remoteId) {
    const exists = db.prepare(`
      SELECT id
      FROM messages
      WHERE whatsapp_message_id = ?
      LIMIT 1
    `).get(remoteId);

    if (exists) {
      return {
        inserted: false,
        reason: "duplicate",
        messageId: exists.id,
      };
    }
  }

  const pushName =
    message.pushName ||
    jidToPhone(jid) ||
    "Contato WhatsApp";

  const { conversation } = getOrCreateConversation(
    jid,
    pushName
  );

  const sender = key.fromMe ? "agent" : "contact";
  const isRead = key.fromMe ? 1 : 0;

  let result;

  try {
    result = db.prepare(`
      INSERT INTO messages (
        conversation_id,
        sender,
        content,
        message_type,
        whatsapp_message_id,
        is_read
      )
      VALUES (?, ?, ?, 'text', ?, ?)
    `).run(
      conversation.id,
      sender,
      text,
      remoteId,
      isRead
    );
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return {
        inserted: false,
        reason: "duplicate",
      };
    }

    throw error;
  }

  db.prepare(`
    UPDATE conversations
    SET updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(conversation.id);

  return {
    inserted: true,
    conversationId: conversation.id,
    messageId: Number(result.lastInsertRowid),
    whatsappMessageId: remoteId,
    text,
    sender,
    fromMe: Boolean(key.fromMe),
    jid,
  };
}

// Processa respostas automáticas em sequência por conversa.
function queueAutoReply(incoming) {
  if (!autoReplyHandler || !incoming?.inserted) {
    return;
  }

  if (incoming.fromMe || incoming.sender !== "contact") {
    return;
  }

  const conversationId = incoming.conversationId;

  if (!conversationId) {
    return;
  }

  const previous = conversationQueues.get(conversationId) ||
    Promise.resolve();

  const next = previous
    .catch(() => {})
    .then(async () => {
      if (!autoReplyHandler) {
        return;
      }

      const conversation = db.prepare(`
        SELECT
          id,
          ai_enabled,
          ai_agent_id,
          status
        FROM conversations
        WHERE id = ?
      `).get(conversationId);

      if (
        !conversation ||
        Number(conversation.ai_enabled) !== 1 ||
        !conversation.ai_agent_id
      ) {
        return;
      }

      const agent = db.prepare(`
        SELECT id, is_active
        FROM agents
        WHERE id = ?
      `).get(conversation.ai_agent_id);

      if (!agent || Number(agent.is_active) !== 1) {
        return;
      }

      if (state !== "connected" || !socket) {
        console.warn(
          `IA não respondeu à conversa ${conversationId}: WhatsApp desconectado.`
        );

        return;
      }

      try {
        await autoReplyHandler({
          conversationId,
          messageId: incoming.messageId,
          text: incoming.text,
          jid: incoming.jid,
          whatsappMessageId: incoming.whatsappMessageId,
        });
      } catch (error) {
        console.error(
          `Erro no atendimento automático da conversa ${conversationId}:`,
          error.message
        );
      }
    });

  conversationQueues.set(conversationId, next);

  next.finally(() => {
    if (conversationQueues.get(conversationId) === next) {
      conversationQueues.delete(conversationId);
    }
  });
}

async function loadBaileys() {
  if (!baileysModule) {
    baileysModule = await import("@whiskeysockets/baileys");
  }

  return baileysModule;
}

async function connect() {
  if (connecting) {
    return getStatus();
  }

  if (state === "connected") {
    return getStatus();
  }

  connecting = true;
  intentionalDisconnect = false;
  lastError = null;
  state = "connecting";

  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const baileys = await loadBaileys();

    const makeWASocket =
      baileys.default || baileys.makeWASocket;

    const {
      state: authState,
      saveCreds,
    } = await baileys.useMultiFileAuthState(AUTH_DIR);

    socket = makeWASocket({
      auth: authState,
      printQRInTerminal: false,
      browser: ["Zenthor OS", "Chrome", "1.0.0"],
      markOnlineOnConnect: false,
      syncFullHistory: true,
    });

    socket.ev.on("creds.update", saveCreds);

    socket.ev.on("connection.update", async (update) => {
      const {
        connection,
        lastDisconnect,
        qr,
      } = update;

      if (qr) {
        try {
          qrDataUrl = await QRCode.toDataURL(qr);
          state = "qr";
        } catch (error) {
          lastError =
            "Não foi possível gerar o QR Code: " +
            error.message;
        }
      }

      if (connection === "open") {
        state = "connected";
        qrDataUrl = null;
        lastError = null;

        connectedUser = socket?.user
          ? {
              id: socket.user.id || null,
              name: socket.user.name || null,
            }
          : null;

        console.log(
          "WhatsApp conectado:",
          connectedUser?.id || "conta conectada"
        );
      }

      if (connection === "close") {
        state = "disconnected";
        connectedUser = null;
        socket = null;

        const statusCode =
          lastDisconnect?.error?.output?.statusCode ||
          lastDisconnect?.error?.statusCode;

        const loggedOut =
          statusCode === 401 ||
          statusCode === baileys.DisconnectReason?.loggedOut;

        if (!intentionalDisconnect && !loggedOut) {
          lastError =
            lastDisconnect?.error?.message ||
            "Conexão encerrada. Tentando reconectar.";

          if (!reconnectTimer) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;

              connect().catch((error) => {
                lastError = error.message;
                state = "error";
              });
            }, 4000);
          }
        } else if (loggedOut) {
          lastError =
            "A sessão foi encerrada pelo WhatsApp. Conecte novamente pelo QR Code.";
        }
      }
    });

    // Somente mensagens novas recebidas acionam a IA.
    // Mensagens do próprio número e importações de histórico não acionam.
    socket.ev.on("messages.upsert", ({ messages, type }) => {
      for (const message of messages || []) {
        try {
          const incoming = persistIncomingMessage(message);

          if (
            type === "notify" &&
            !message.key?.fromMe &&
            incoming.inserted
          ) {
            queueAutoReply(incoming);
          }
        } catch (error) {
          console.error(
            "Erro ao salvar mensagem WhatsApp:",
            error.message
          );
        }
      }
    });

    // Importação de histórico: salva mensagens, mas nunca dispara IA.
    socket.ev.on(
      "messaging-history.set",
      ({ messages, contacts }) => {
        for (const item of contacts || []) {
          const jid = item.id;

          if (!isValidIndividualJid(jid)) {
            continue;
          }

          try {
            getOrCreateContact(
              jid,
              item.name || item.notify || item.verifiedName
            );
          } catch (error) {
            console.error(
              "Erro ao importar contato do histórico:",
              error.message
            );
          }
        }

        for (const message of messages || []) {
          try {
            persistIncomingMessage(message);
          } catch (error) {
            console.error(
              "Erro ao importar mensagem do histórico:",
              error.message
            );
          }
        }
      }
    );

    socket.ev.on("contacts.upsert", (contacts) => {
      for (const item of contacts || []) {
        const jid = item.id;

        if (!isValidIndividualJid(jid)) {
          continue;
        }

        try {
          getOrCreateContact(
            jid,
            item.name || item.notify || item.verifiedName
          );
        } catch (error) {
          console.error(
            "Erro ao sincronizar contato WhatsApp:",
            error.message
          );
        }
      }
    });

    return getStatus();
  } catch (error) {
    state = "error";
    lastError = error.message;
    socket = null;

    throw error;
  } finally {
    connecting = false;
  }
}

async function restoreSession() {
  ensureSchema();

  const credsFile = path.join(AUTH_DIR, "creds.json");

  if (fs.existsSync(credsFile)) {
    console.log(
      "Sessão WhatsApp encontrada. Tentando reconectar..."
    );

    try {
      await connect();
    } catch (error) {
      console.error(
        "Falha ao restaurar WhatsApp:",
        error.message
      );
    }
  } else {
    console.log(
      "Nenhuma sessão WhatsApp salva. Aguardando conexão por QR Code."
    );
  }
}

// Desconecta sem apagar as credenciais salvas.
// Assim, a sessão poderá ser restaurada posteriormente.
async function disconnect() {
  intentionalDisconnect = true;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const currentSocket = socket;

  socket = null;
  state = "disconnected";
  qrDataUrl = null;
  connectedUser = null;

  try {
    if (currentSocket) {
      if (typeof currentSocket.end === "function") {
        currentSocket.end(
          new Error("Desconexão solicitada pelo Zenthor OS.")
        );
      } else if (currentSocket.ws?.close) {
        currentSocket.ws.close();
      }
    }
  } catch (error) {
    console.warn(
      "Aviso ao encerrar conexão WhatsApp:",
      error.message
    );
  }

  lastError = null;

  return getStatus();
}

async function sendText(conversationId, text) {
  if (state !== "connected" || !socket) {
    throw new Error("WhatsApp não está conectado.");
  }

  const normalizedConversationId = Number(conversationId);
  const normalizedText = String(text || "").trim();

  if (
    !Number.isInteger(normalizedConversationId) ||
    normalizedConversationId <= 0
  ) {
    throw new Error("ID da conversa inválido.");
  }

  if (!normalizedText) {
    throw new Error("A mensagem não pode estar vazia.");
  }

  const conversation = db.prepare(`
    SELECT
      conversations.*,
      contacts.whatsapp_jid AS contact_jid,
      contacts.phone AS contact_phone
    FROM conversations
    JOIN contacts
      ON contacts.id = conversations.contact_id
    WHERE conversations.id = ?
  `).get(normalizedConversationId);

  if (!conversation) {
    throw new Error("Conversa não encontrada.");
  }

  const jid =
    conversation.whatsapp_jid ||
    conversation.contact_jid ||
    (
      conversation.contact_phone
        ? `${conversation.contact_phone.replace(/\D/g, "")}@s.whatsapp.net`
        : null
    );

  if (!isValidIndividualJid(jid)) {
    throw new Error(
      "Esta conversa não possui um endereço WhatsApp individual válido."
    );
  }

  const activeSocket = socket;

  if (!activeSocket || state !== "connected") {
    throw new Error("WhatsApp desconectado durante o envio.");
  }

  const result = await activeSocket.sendMessage(jid, {
    text: normalizedText,
  });

  const remoteId = result?.key?.id || null;

  db.prepare(`
    INSERT INTO messages (
      conversation_id,
      sender,
      content,
      message_type,
      whatsapp_message_id,
      is_read
    )
    VALUES (?, 'agent', ?, 'text', ?, 1)
  `).run(
    normalizedConversationId,
    normalizedText,
    remoteId
  );

  db.prepare(`
    UPDATE conversations
    SET updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(normalizedConversationId);

  return {
    success: true,
    message_id: remoteId,
    conversation_id: normalizedConversationId,
  };
}

module.exports = {
  ensureSchema,
  getStatus,
  connect,
  disconnect,
  restoreSession,
  sendText,
  setAutoReplyHandler,
};
