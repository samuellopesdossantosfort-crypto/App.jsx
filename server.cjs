const http = require("http");
const { spawn } = require("child_process");
const crypto = require("crypto");
const db = require("./database.cjs");
const whatsapp = require("./whatsapp.cjs");

const OLLAMA_URL = "http://127.0.0.1:11434";
const HOST = "127.0.0.1";
const PORT = 3001;

let ollamaProcess = null;
let starting = false;

const ENCRYPTION_KEY = process.env.ZENTHOR_ENCRYPTION_KEY || "";

function getEncryptionKey() {
  if (!/^[a-fA-F0-9]{64}$/.test(ENCRYPTION_KEY)) {
    throw new Error(
      "Chave de criptografia ausente ou inválida. Configure ZENTHOR_ENCRYPTION_KEY com uma chave hexadecimal de 64 caracteres."
    );
  }

  return Buffer.from(ENCRYPTION_KEY, "hex");
}

function encryptSecret(value) {
  if (!value) return "";

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([
    cipher.update(String(value), "utf8"),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return [
    "enc:v1",
    iv.toString("hex"),
    tag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

function decryptSecret(value) {
  if (!value) return "";

  const stored = String(value);

  // Compatibilidade com chaves antigas salvas antes da criptografia.
  if (!stored.startsWith("enc:v1:")) {
    return stored;
  }

  const parts = stored.split(":");

  if (parts.length !== 4) {
    throw new Error("Formato da chave de integração inválido.");
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(parts[1], "hex");
  const tag = Buffer.from(parts[2], "hex");
  const encrypted = Buffer.from(parts[3], "hex");

  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);

    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error(
      "Não foi possível descriptografar uma chave de integração. Verifique se ZENTHOR_ENCRYPTION_KEY é a mesma chave usada quando ela foi salva."
    );
  }
}

function ensureAgentProviderColumn() {
  const columns = db.prepare("PRAGMA table_info(agents)").all();
  const exists = columns.some((column) => column.name === "provider");

  if (!exists) {
    db.exec(`
      ALTER TABLE agents
      ADD COLUMN provider TEXT NOT NULL DEFAULT 'ollama'
    `);
  }
}

ensureAgentProviderColumn();

// ======================================================
// OLLAMA
// ======================================================

async function isOllamaRunning() {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    return response.ok;
  } catch {
    return false;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startOllama() {
  if (await isOllamaRunning()) {
    return {
      success: true,
      message: "Ollama já está funcionando.",
    };
  }

  if (starting) {
    return {
      success: true,
      message: "O Ollama já está sendo iniciado.",
    };
  }

  starting = true;

  try {
    const child = spawn("ollama", ["serve"], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });

    ollamaProcess = child;

    child.on("error", (error) => {
      console.error("Erro ao iniciar Ollama:", error.message);
      ollamaProcess = null;
    });

    child.on("exit", () => {
      ollamaProcess = null;
    });

    child.unref();

    for (let i = 0; i < 20; i++) {
      await wait(1000);

      if (await isOllamaRunning()) {
        return {
          success: true,
          message: "Ollama iniciado e conectado!",
        };
      }
    }

    return {
      success: false,
      message:
        "O Ollama não respondeu. Verifique se está instalado e acessível pelo Windows.",
    };
  } catch (error) {
    return {
      success: false,
      message: "Falha ao iniciar o Ollama: " + error.message,
    };
  } finally {
    starting = false;
  }
}

// ======================================================
// RESPOSTAS HTTP
// ======================================================

function sendJson(res, status, data) {
  if (res.writableEnded) return;

  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "http://localhost:5173",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  });

  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    let rejected = false;

    req.on("data", (chunk) => {
      if (rejected) return;

      body += chunk;

      if (Buffer.byteLength(body, "utf8") > 1024 * 1024) {
        rejected = true;
        reject(new Error("Dados enviados excedem o limite permitido."));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (rejected) return;

      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("JSON inválido."));
      }
    });

    req.on("error", reject);
  });
}

function toBoolean(value, fallback = false) {
  if (value === undefined || value === null) return fallback;

  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    value === "true"
  );
}

function safeJsonParse(value, fallback = {}) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

// ======================================================
// CONFIGURAÇÕES DO SISTEMA
// ======================================================

function getSetting(key, fallback = "") {
  const setting = db.prepare(`
    SELECT setting_value
    FROM app_settings
    WHERE setting_key = ?
  `).get(key);

  return setting ? setting.setting_value : fallback;
}

function isSensitiveSettingKey(key) {
  return /^integration_(ollama|openai|claude|gemini|webhook)$/i.test(
    String(key)
  );
}

function redactSettingValue(key, value) {
  if (!isSensitiveSettingKey(key)) return value;

  const config = safeJsonParse(value, {});

  return JSON.stringify({
    ...config,
    apiKey: "",
    hasApiKey: Boolean(config.apiKey),
  });
}

function getAllSettings() {
  const rows = db.prepare(`
    SELECT setting_key, setting_value, category, updated_at
    FROM app_settings
    ORDER BY category ASC, setting_key ASC
  `).all();

  const settings = {};

  const safeRows = rows.map((row) => {
    const safeValue = redactSettingValue(
      row.setting_key,
      row.setting_value
    );

    settings[row.setting_key] = safeValue;

    return {
      ...row,
      setting_value: safeValue,
    };
  });

  return {
    settings,
    items: safeRows,
  };
}

function saveSettings(settings) {
  if (
    !settings ||
    typeof settings !== "object" ||
    Array.isArray(settings)
  ) {
    throw new Error("Formato de configurações inválido.");
  }

  const updateSetting = db.prepare(`
    UPDATE app_settings
    SET
      setting_value = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE setting_key = ?
  `);

  const transaction = db.transaction((entries) => {
    let updated = 0;
    const unknownKeys = [];

    for (const [key, value] of entries) {
      if (isSensitiveSettingKey(key)) {
        throw new Error(
          "As integrações devem ser salvas pela área Integrações e APIs."
        );
      }

      const exists = db.prepare(`
        SELECT setting_key
        FROM app_settings
        WHERE setting_key = ?
      `).get(key);

      if (!exists) {
        unknownKeys.push(key);
        continue;
      }

      let normalizedValue;

      if (typeof value === "string") {
        normalizedValue = value;
      } else if (
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        normalizedValue = String(value);
      } else if (value === null) {
        normalizedValue = "";
      } else {
        normalizedValue = JSON.stringify(value);
      }

      const result = updateSetting.run(normalizedValue, key);
      updated += result.changes;
    }

    return {
      updated,
      unknownKeys,
    };
  });

  return transaction(Object.entries(settings));
}

function getSettingsByCategory(category) {
  return db.prepare(`
    SELECT setting_key, setting_value, category, updated_at
    FROM app_settings
    WHERE category = ?
    ORDER BY setting_key ASC
  `).all(category).map((row) => ({
    ...row,
    setting_value: redactSettingValue(
      row.setting_key,
      row.setting_value
    ),
  }));
}

// ======================================================
// INTEGRAÇÕES E APIS
// ======================================================

const INTEGRATION_PROVIDERS = [
  "ollama",
  "openai",
  "claude",
  "gemini",
  "webhook",
];

const INTEGRATION_DEFAULTS = {
  ollama: {
    enabled: false,
    url: OLLAMA_URL,
    model: "qwen3.5:4b",
    apiKey: "",
  },
  openai: {
    enabled: false,
    url: "https://api.openai.com/v1",
    model: "gpt-4.1-mini",
    apiKey: "",
  },
  claude: {
    enabled: false,
    url: "https://api.anthropic.com",
    model: "claude-sonnet-4-20250514",
    apiKey: "",
  },
  gemini: {
    enabled: false,
    url: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-2.5-flash",
    apiKey: "",
  },
  webhook: {
    enabled: false,
    url: "",
    method: "POST",
    headers: {},
    body: {
      message: "{{message}}",
      conversation_id: "{{conversation_id}}",
    },
    apiKey: "",
  },
};

function integrationSettingKey(provider) {
  return `integration_${provider}`;
}

function normalizeIntegration(provider, body = {}, current = {}) {
  const defaults = INTEGRATION_DEFAULTS[provider];

  if (!defaults) {
    throw new Error("Integração não reconhecida.");
  }

  const normalized = {
    ...defaults,
    ...current,
    ...body,
  };

  normalized.enabled = toBoolean(
    body.enabled,
    toBoolean(current.enabled, defaults.enabled)
  );

  if (
    body.apiKey !== undefined &&
    String(body.apiKey).trim()
  ) {
    normalized.apiKey = String(body.apiKey).trim();
  } else {
    normalized.apiKey = current.apiKey || "";
  }

  if (provider === "webhook") {
    normalized.url = String(normalized.url || "").trim();
    normalized.method = String(
      normalized.method || "POST"
    ).toUpperCase();

    if (!["GET", "POST", "PUT", "PATCH"].includes(normalized.method)) {
      throw new Error("Método HTTP inválido para o webhook.");
    }

    if (
      !normalized.headers ||
      typeof normalized.headers !== "object" ||
      Array.isArray(normalized.headers)
    ) {
      normalized.headers = {};
    }

    if (
      !normalized.body ||
      typeof normalized.body !== "object" ||
      Array.isArray(normalized.body)
    ) {
      normalized.body = {};
    }
  } else {
    normalized.url = String(
      normalized.url || defaults.url
    ).trim().replace(/\/+$/, "");

    normalized.model = String(
      normalized.model || defaults.model
    ).trim();
  }

  return normalized;
}

function getIntegrationConfig(provider) {
  if (!INTEGRATION_PROVIDERS.includes(provider)) {
    throw new Error("Integração não reconhecida.");
  }

  const raw = getSetting(
    integrationSettingKey(provider),
    ""
  );

  const saved = safeJsonParse(raw, {});
  const config = normalizeIntegration(provider, saved, saved);

  config.apiKey = decryptSecret(config.apiKey);

  return config;
}

function saveIntegrationConfig(provider, body) {
  if (!INTEGRATION_PROVIDERS.includes(provider)) {
    throw new Error("Integração não reconhecida.");
  }

  const current = getIntegrationConfig(provider);
  const config = normalizeIntegration(provider, body, current);

  if (config.apiKey) {
    config.apiKey = encryptSecret(config.apiKey);
  }

  db.prepare(`
    INSERT INTO app_settings (
      setting_key,
      setting_value,
      category,
      updated_at
    )
    VALUES (?, ?, 'integrations', CURRENT_TIMESTAMP)
    ON CONFLICT(setting_key)
    DO UPDATE SET
      setting_value = excluded.setting_value,
      category = 'integrations',
      updated_at = CURRENT_TIMESTAMP
  `).run(
    integrationSettingKey(provider),
    JSON.stringify(config)
  );

  return getIntegrationConfig(provider);
}

function publicIntegrationConfig(provider) {
  const config = getIntegrationConfig(provider);

  return {
    provider,
    enabled: config.enabled,
    url: config.url,
    model: config.model || "",
    method: config.method || "",
    headers: provider === "webhook" ? config.headers : undefined,
    body: provider === "webhook" ? config.body : undefined,
    configured: Boolean(
      config.apiKey ||
      (provider === "ollama" && config.url)
    ),
    hasApiKey: Boolean(config.apiKey),
    apiKey: "",
  };
}

function getAllIntegrations() {
  return INTEGRATION_PROVIDERS.map((provider) =>
    publicIntegrationConfig(provider)
  );
}

async function fetchWithTimeout(url, options = {}, timeout = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Tempo limite de conexão excedido.");
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function readProviderResponse(response) {
  return response.json().catch(() => ({}));
}

async function testOllamaIntegration(config) {
  const response = await fetchWithTimeout(
    `${config.url}/api/tags`
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error || "Não foi possível conectar ao Ollama."
    );
  }

  return {
    success: true,
    message: "Conexão com Ollama estabelecida.",
    models: (data.models || []).map((item) => item.name),
  };
}

async function testOpenAIIntegration(config) {
  if (!config.apiKey) {
    throw new Error("Informe a chave API da OpenAI.");
  }

  const response = await fetchWithTimeout(
    `${config.url}/models`,
    {
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
      },
    }
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Falha ao autenticar na OpenAI."
    );
  }

  return {
    success: true,
    message: "Conexão com OpenAI estabelecida.",
    models: (data.data || []).map((item) => item.id),
  };
}

async function testClaudeIntegration(config) {
  if (!config.apiKey) {
    throw new Error("Informe a chave API da Anthropic.");
  }

  const response = await fetchWithTimeout(
    `${config.url}/v1/models`,
    {
      headers: {
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
    }
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Falha ao autenticar na Anthropic."
    );
  }

  return {
    success: true,
    message: "Conexão com Claude estabelecida.",
    models: (data.data || []).map((item) => item.id),
  };
}

async function testGeminiIntegration(config) {
  if (!config.apiKey) {
    throw new Error("Informe a chave API do Google Gemini.");
  }

  const response = await fetchWithTimeout(
    `${config.url}/models?key=${encodeURIComponent(config.apiKey)}`
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Falha ao autenticar no Gemini."
    );
  }

  return {
    success: true,
    message: "Conexão com Gemini estabelecida.",
    models: (data.models || []).map((item) =>
      String(item.name || "").replace(/^models\//, "")
    ),
  };
}

async function testWebhookIntegration(config) {
  if (!config.url) {
    throw new Error("Informe a URL do webhook.");
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(config.url);
  } catch {
    throw new Error("A URL do webhook é inválida.");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("O webhook deve utilizar HTTP ou HTTPS.");
  }

  const headers = {
    "Content-Type": "application/json",
  };

  for (const [key, value] of Object.entries(config.headers || {})) {
    headers[String(key)] = String(value);
  }

  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  const options = {
    method: config.method || "POST",
    headers,
  };

  if (options.method !== "GET") {
    options.body = JSON.stringify({
      ...(config.body || {}),
      test: true,
      source: "Zenthor OS",
      message: "Teste de conexão do Zenthor OS.",
      timestamp: new Date().toISOString(),
    });
  }

  const response = await fetchWithTimeout(
    config.url,
    options,
    15000
  );

  if (!response.ok) {
    throw new Error(
      `O webhook respondeu com status HTTP ${response.status}.`
    );
  }

  return {
    success: true,
    message: `Webhook respondeu corretamente (HTTP ${response.status}).`,
    status: response.status,
  };
}

async function testIntegration(provider) {
  const config = getIntegrationConfig(provider);

  switch (provider) {
    case "ollama":
      return testOllamaIntegration(config);
    case "openai":
      return testOpenAIIntegration(config);
    case "claude":
      return testClaudeIntegration(config);
    case "gemini":
      return testGeminiIntegration(config);
    case "webhook":
      return testWebhookIntegration(config);
    default:
      throw new Error("Provedor de integração não reconhecido.");
  }
}

// ======================================================
// AGENTES
// ======================================================

function normalizeAgent(body, current = {}) {
  const textField = (field, fallback = "") => {
    if (body[field] === undefined) {
      return current[field] ?? fallback;
    }

    return String(body[field] ?? "").trim();
  };

  const temperatureValue =
    body.temperature === undefined
      ? Number(current.temperature ?? 0.7)
      : Number(body.temperature);

  const provider = String(
    body.provider ?? current.provider ?? "ollama"
  ).toLowerCase();

  if (!INTEGRATION_PROVIDERS.includes(provider)) {
    throw new Error("Selecione um provedor de IA válido.");
  }

  return {
    name: textField("name", "Novo agente"),
    description: textField("description"),
    avatar: textField("avatar"),
    personality: textField("personality"),
    tone: textField("tone", "profissional"),
    system_prompt: textField("system_prompt"),
    provider,
    model: textField(
      "model",
      provider === "ollama"
        ? "qwen3.5:4b"
        : INTEGRATION_DEFAULTS[provider].model
    ) || INTEGRATION_DEFAULTS[provider].model,

    temperature: Number.isFinite(temperatureValue)
      ? Math.min(2, Math.max(0, temperatureValue))
      : 0.7,

    rules: textField("rules"),
    knowledge_base: textField("knowledge_base"),
    response_delay: body.response_delay === undefined
      ? (current.response_delay === undefined || current.response_delay === null ? -1 : Math.min(30, Math.max(-1, Number(current.response_delay) || 0)))
      : (body.response_delay === null || body.response_delay === "" ? -1 : Math.min(30, Math.max(0, Number(body.response_delay) || 0))),
    response_length: ["global", "curta", "equilibrada", "detalhada", "personalizada"].includes(String(body.response_length ?? current.response_length ?? "global"))
      ? String(body.response_length ?? current.response_length ?? "global")
      : "global",
    welcome_message: textField("welcome_message"),
    absence_message: textField("absence_message"),

    company_name: textField("company_name"),
    business_niche: textField("business_niche"),
    business_description: textField("business_description"),
    business_hours: textField("business_hours"),

    is_active:
      body.is_active === undefined
        ? Number(current.is_active ?? 0)
        : toBoolean(body.is_active)
          ? 1
          : 0,
  };
}

function buildAgentSystemPrompt(agent) {
  return [
    "Você é um assistente virtual que atende clientes pelo WhatsApp.",
    "Responda em português brasileiro, de maneira natural, clara e objetiva.",
    "Não invente informações, preços, prazos ou condições que não estejam disponíveis.",
    "Não diga que realizou ações que não realizou.",
    agent.response_length === "curta"
      ? "TAMANHO DAS RESPOSTAS: seja breve, responda em poucas frases e vá direto ao ponto."
      : agent.response_length === "detalhada"
        ? "TAMANHO DAS RESPOSTAS: explique com detalhes úteis, mas sem repetir informações nem criar textos desnecessariamente longos."
        : agent.response_length === "personalizada"
          ? "TAMANHO DAS RESPOSTAS: siga exatamente as instruções personalizadas de tamanho e estilo definidas nas instruções principais e regras do agente."
          : "TAMANHO DAS RESPOSTAS: use respostas equilibradas, claras e objetivas, com contexto suficiente sem exagerar.",
    "Quando não souber responder, seja transparente e solicite as informações necessárias.",
    agent.system_prompt,

    agent.company_name
      ? `EMPRESA:\n${agent.company_name}`
      : "",

    agent.business_niche
      ? `NICHO DE ATUAÇÃO:\n${agent.business_niche}`
      : "",

    agent.business_description
      ? `SOBRE A EMPRESA:\n${agent.business_description}`
      : "",

    agent.business_hours
      ? `HORÁRIO DE ATENDIMENTO:\n${agent.business_hours}`
      : "",

    agent.personality
      ? `PERSONALIDADE DO AGENTE:\n${agent.personality}`
      : "",

    agent.tone
      ? `TOM DE VOZ:\n${agent.tone}`
      : "",

    agent.rules
      ? `REGRAS DO ATENDIMENTO:\n${agent.rules}`
      : "",

    agent.knowledge_base
      ? `BASE DE CONHECIMENTO:\n${agent.knowledge_base}`
      : "",
  ].filter(Boolean).join("\n\n");
}

// ======================================================
// GERAÇÃO DE RESPOSTAS POR PROVEDOR
// ======================================================

function buildChatMessages(agent, message, history = []) {
  const messages = [];

  for (const item of history) {
    const role = item.sender === "contact" ? "user" : "assistant";

    if (item.content) {
      messages.push({
        role,
        content: String(item.content),
      });
    }
  }

  messages.push({
    role: "user",
    content: String(message),
  });

  return messages;
}

function getAgentProvider(agent) {
  const provider = String(agent.provider || "ollama").toLowerCase();

  if (!INTEGRATION_PROVIDERS.includes(provider)) {
    throw new Error(`O provedor "${provider}" não é válido.`);
  }

  return provider;
}

function assertProviderEnabled(provider, config) {
  if (!config.enabled) {
    throw new Error(
      `A integração ${provider} está desativada em Integrações e APIs.`
    );
  }

  if (
    provider !== "ollama" &&
    provider !== "webhook" &&
    !config.apiKey
  ) {
    throw new Error(
      `Configure a chave API do provedor ${provider} em Integrações e APIs.`
    );
  }

  if (provider === "webhook" && !config.url) {
    throw new Error("Configure a URL do webhook em Integrações e APIs.");
  }
}

async function generateWithOllama(config, agent, systemPrompt, messages) {
  const url = `${config.url || OLLAMA_URL}/api/chat`;

  const response = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: agent.model || config.model || "qwen3.5:4b",
        stream: false,
        think: false,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          ...messages,
        ],
        options: {
          temperature: Number(agent.temperature ?? 0.7),
          num_predict: 512,
        },
      }),
    },
    120000
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error || "O Ollama não conseguiu gerar uma resposta."
    );
  }

  return String(data.message?.content || "").trim();
}

async function generateWithOpenAI(config, agent, systemPrompt, messages) {
  const response = await fetchWithTimeout(
    `${config.url}/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: agent.model || config.model,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          ...messages,
        ],
        temperature: Number(agent.temperature ?? 0.7),
        max_tokens: 700,
      }),
    },
    60000
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "A OpenAI não conseguiu gerar uma resposta."
    );
  }

  return String(data.choices?.[0]?.message?.content || "").trim();
}

async function generateWithClaude(config, agent, systemPrompt, messages) {
  const response = await fetchWithTimeout(
    `${config.url}/v1/messages`,
    {
      method: "POST",
      headers: {
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: agent.model || config.model,
        system: systemPrompt,
        messages,
        temperature: Number(agent.temperature ?? 0.7),
        max_tokens: 700,
      }),
    },
    60000
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "O Claude não conseguiu gerar uma resposta."
    );
  }

  return (data.content || [])
    .filter((item) => item.type === "text")
    .map((item) => item.text)
    .join("\n")
    .trim();
}

async function generateWithGemini(config, agent, systemPrompt, messages) {
  const model = agent.model || config.model;
  const endpoint =
    `${config.url}/models/${encodeURIComponent(model)}:generateContent` +
    `?key=${encodeURIComponent(config.apiKey)}`;

  const contents = messages.map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }],
  }));

  const response = await fetchWithTimeout(
    endpoint,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: Number(agent.temperature ?? 0.7),
          maxOutputTokens: 700,
        },
      }),
    },
    60000
  );

  const data = await readProviderResponse(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "O Gemini não conseguiu gerar uma resposta."
    );
  }

  return (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();
}

function replaceWebhookVariables(value, variables) {
  if (typeof value === "string") {
    return value.replace(
      /\{\{([a-zA-Z0-9_]+)\}\}/g,
      (_, key) => String(variables[key] ?? "")
    );
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      replaceWebhookVariables(item, variables)
    );
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        replaceWebhookVariables(item, variables),
      ])
    );
  }

  return value;
}

async function generateWithWebhook(
  config,
  agent,
  systemPrompt,
  message,
  history,
  context = {}
) {
  const variables = {
    message: String(message),
    system_prompt: systemPrompt,
    conversation_id: String(context.conversationId || ""),
    agent_id: String(agent.id || ""),
    agent_name: agent.name || "",
    history: JSON.stringify(history || []),
  };

  const headers = {
    "Content-Type": "application/json",
  };

  for (const [key, value] of Object.entries(config.headers || {})) {
    headers[String(key)] = String(value);
  }

  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  const method = config.method || "POST";
  const options = {
    method,
    headers,
  };

  if (method !== "GET") {
    options.body = JSON.stringify(
      replaceWebhookVariables(config.body || {}, variables)
    );
  }

  const response = await fetchWithTimeout(
    config.url,
    options,
    60000
  );

  const responseText = await response.text();
  let data = {};

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { response: responseText };
    }
  }

  if (!response.ok) {
    const errorMessage =
      typeof data.error === "string"
        ? data.error
        : data.error?.message || data.message || data.response;

    throw new Error(
      errorMessage || `O webhook respondeu com HTTP ${response.status}.`
    );
  }

  const result =
    data.response ??
    data.message ??
    data.content ??
    data.text ??
    data.output ??
    data.answer;

  if (typeof result !== "string" || !result.trim()) {
    throw new Error(
      "O webhook respondeu, mas não retornou um texto reconhecível. Use os campos response, message, content, text, output ou answer."
    );
  }

  return result.trim();
}

async function generateAgentResponse(
  agent,
  message,
  history = [],
  context = {}
) {
  const provider = getAgentProvider(agent);
  const config = getIntegrationConfig(provider);

  assertProviderEnabled(provider, config);

  const systemPrompt = buildAgentSystemPrompt(agent);
  const messages = buildChatMessages(agent, message, history);

  let content = "";

  switch (provider) {
    case "ollama":
      content = await generateWithOllama(
        config,
        agent,
        systemPrompt,
        messages
      );
      break;

    case "openai":
      content = await generateWithOpenAI(
        config,
        agent,
        systemPrompt,
        messages
      );
      break;

    case "claude":
      content = await generateWithClaude(
        config,
        agent,
        systemPrompt,
        messages
      );
      break;

    case "gemini":
      content = await generateWithGemini(
        config,
        agent,
        systemPrompt,
        messages
      );
      break;

    case "webhook":
      content = await generateWithWebhook(
        config,
        agent,
        systemPrompt,
        message,
        history,
        context
      );
      break;

    default:
      throw new Error("Provedor de IA não suportado.");
  }

  if (!content) {
    throw new Error("O agente não gerou uma resposta.");
  }

  return content;
}

// ======================================================
// ATENDIMENTO AUTOMÁTICO POR CONVERSA
// ======================================================

const conversationsProcessing = new Set();

async function handleAutomaticAIReply(payload, legacyIncomingMessage) {
  // whatsapp.cjs envia um objeto com conversationId, messageId e text.
  // Mantém compatibilidade com chamadas antigas que enviem dois argumentos.
  const isPayloadObject = payload && typeof payload === "object";
  const conversationId = isPayloadObject ? payload.conversationId : payload;
  const incomingMessage = isPayloadObject ? payload.text : legacyIncomingMessage;
  const incomingMessageId = isPayloadObject ? Number(payload.messageId) : NaN;
  const id = Number(conversationId);

  if (!Number.isInteger(id) || id <= 0) return;
  if (typeof incomingMessage !== "string" || !incomingMessage.trim()) return;
  if (conversationsProcessing.has(id)) return;

  conversationsProcessing.add(id);

  try {
    if (!toBoolean(getSetting("ai_global_enabled", "false"))) return;
    if (!toBoolean(getSetting("ai_auto_reply", "true"))) return;

    const conversation = db.prepare(`
      SELECT
        conversations.id,
        conversations.ai_enabled,
        conversations.ai_agent_id,
        conversations.status,
        contacts.name AS contact_name,
        contacts.phone AS contact_phone
      FROM conversations
      JOIN contacts
        ON contacts.id = conversations.contact_id
      WHERE conversations.id = ?
    `).get(id);

    if (!conversation) return;
    if (Number(conversation.ai_enabled) !== 1) return;
    if (!conversation.ai_agent_id) return;

    const agent = db.prepare(`
      SELECT *
      FROM agents
      WHERE id = ?
        AND is_active = 1
    `).get(conversation.ai_agent_id);

    if (!agent) return;

    const configuredGlobalDelay = Number(getSetting("ai_response_delay", "3"));
    const globalDelay = Math.min(30, Math.max(0, Number.isFinite(configuredGlobalDelay) ? configuredGlobalDelay : 3));
    const configuredAgentDelay = Number(agent.response_delay);
    const delayMs = !Number.isFinite(configuredAgentDelay) || configuredAgentDelay < 0
      ? globalDelay * 1000
      : Math.min(30, Math.max(0, configuredAgentDelay)) * 1000;

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    // Confere novamente se o atendimento continua habilitado após a espera.
    if (!toBoolean(getSetting("ai_global_enabled", "false")) || !toBoolean(getSetting("ai_auto_reply", "true"))) return;

    const stillEnabled = db.prepare(`
      SELECT ai_enabled, ai_agent_id
      FROM conversations
      WHERE id = ?
    `).get(id);
    if (!stillEnabled || Number(stillEnabled.ai_enabled) !== 1 || Number(stillEnabled.ai_agent_id) !== Number(agent.id)) return;

    const historyLimit = Math.min(
      100,
      Math.max(1, Number(getSetting("ai_max_history", "20")) || 20)
    );

    const latestMessages = Number.isInteger(incomingMessageId) && incomingMessageId > 0
      ? db.prepare(`
          SELECT sender, content
          FROM messages
          WHERE conversation_id = ?
            AND id <= ?
          ORDER BY id DESC
          LIMIT ?
        `).all(id, incomingMessageId, historyLimit).reverse()
      : db.prepare(`
          SELECT sender, content
          FROM messages
          WHERE conversation_id = ?
          ORDER BY id DESC
          LIMIT ?
        `).all(id, historyLimit).reverse();

    const history = latestMessages.slice(0, -1);

    const effectiveAgent = {
      ...agent,
      response_length: agent.response_length === "global"
        ? getSetting("ai_response_length", "equilibrada")
        : agent.response_length,
    };

    const responseText = await generateAgentResponse(
      effectiveAgent,
      incomingMessage,
      history,
      { conversationId: id }
    );

    if (!toBoolean(getSetting("ai_global_enabled", "false"))) return;

    const currentConversation = db.prepare(`
      SELECT ai_enabled, ai_agent_id
      FROM conversations
      WHERE id = ?
    `).get(id);

    if (
      !currentConversation ||
      Number(currentConversation.ai_enabled) !== 1 ||
      Number(currentConversation.ai_agent_id) !== Number(agent.id)
    ) {
      return;
    }

    const result = await whatsapp.sendText(id, responseText);

    if (!result || result.success === false) {
      console.error(
        `Falha ao enviar resposta automática da conversa ${id}:`,
        result?.error || "Erro desconhecido."
      );
    }
  } catch (error) {
    console.error(
      `Erro no atendimento automático da conversa ${id}:`,
      error.message
    );
  } finally {
    conversationsProcessing.delete(id);
  }
}

if (typeof whatsapp.setAutoReplyHandler === "function") {
  whatsapp.setAutoReplyHandler(handleAutomaticAIReply);
}

// ======================================================
// CONVERSAS: CONFIGURAÇÃO DA IA
// ======================================================

function getConversationAI(conversationId) {
  return db.prepare(`
    SELECT
      conversations.id,
      conversations.ai_enabled,
      conversations.ai_agent_id,
      agents.name AS ai_agent_name
    FROM conversations
    LEFT JOIN agents
      ON agents.id = conversations.ai_agent_id
    WHERE conversations.id = ?
  `).get(conversationId);
}

function validateActiveAgent(agentId) {
  if (agentId === null || agentId === undefined || agentId === "") {
    return null;
  }

  const id = Number(agentId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Selecione um agente válido.");
  }

  const agent = db.prepare(`
    SELECT id, name
    FROM agents
    WHERE id = ?
      AND is_active = 1
  `).get(id);

  if (!agent) {
    throw new Error("O agente selecionado não existe ou está inativo.");
  }

  return agent;
}

function updateConversationAI(conversationIds, enabled, agentId) {
  const update = db.prepare(`
    UPDATE conversations
    SET
      ai_enabled = ?,
      ai_agent_id = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);

  const transaction = db.transaction((ids) => {
    let updated = 0;

    for (const id of ids) {
      const result = update.run(
        enabled ? 1 : 0,
        enabled ? agentId : null,
        id
      );

      updated += result.changes;
    }

    return updated;
  });

  return transaction(conversationIds);
}

// ======================================================
// SERVIDOR HTTP
// ======================================================

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  // Aceita chamadas diretas (/api/...) e chamadas via proxy do frontend (/local-api/api/...).
  const route = url.pathname.replace(/^\/local-api(?=\/|$)/, "") || "/";

  console.log("REQUISIÇÃO:", req.method, route);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "http://localhost:5173",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });

    return res.end();
  }

  try {
    // ==================================================
    // STATUS DO BANCO
    // ==================================================

    if (route === "/api/db/status" && req.method === "GET") {
      const result = db.prepare("SELECT 1 AS connected").get();

      return sendJson(res, 200, {
        success: true,
        connected: result.connected === 1,
        message: "Banco de dados conectado.",
      });
    }

    // ==================================================
    // CONFIGURAÇÕES
    // ==================================================

    if (route === "/api/settings" && req.method === "GET") {
      return sendJson(res, 200, {
        success: true,
        ...getAllSettings(),
      });
    }

    const settingsCategoryMatch = route.match(
      /^\/api\/settings\/([a-zA-Z0-9_-]+)$/
    );

    if (settingsCategoryMatch && req.method === "GET") {
      const category = settingsCategoryMatch[1];
      const items = getSettingsByCategory(category);
      const settings = {};

      for (const item of items) {
        settings[item.setting_key] = item.setting_value;
      }

      return sendJson(res, 200, {
        success: true,
        category,
        settings,
        items,
      });
    }

    if (route === "/api/settings" && req.method === "PUT") {
      const body = await readBody(req);

      const settings =
        body.settings &&
        typeof body.settings === "object" &&
        !Array.isArray(body.settings)
          ? body.settings
          : body.key !== undefined
            ? { [body.key]: body.value }
            : null;

      if (!settings) {
        return sendJson(res, 400, {
          success: false,
          error: "Envie as configurações no campo settings.",
        });
      }

      const result = saveSettings(settings);

      return sendJson(res, 200, {
        success: true,
        message: "Configurações salvas com sucesso.",
        updated: result.updated,
        unknownKeys: result.unknownKeys,
        ...getAllSettings(),
      });
    }

    // ==================================================
    // INTEGRAÇÕES E APIS
    // ==================================================

    if (route === "/api/integrations" && req.method === "GET") {
      return sendJson(res, 200, {
        success: true,
        integrations: getAllIntegrations(),
      });
    }

    const integrationMatch = route.match(
      /^\/api\/integrations\/(ollama|openai|claude|gemini|webhook)$/
    );

    if (integrationMatch && req.method === "GET") {
      const provider = integrationMatch[1];

      return sendJson(res, 200, {
        success: true,
        integration: publicIntegrationConfig(provider),
      });
    }

    if (integrationMatch && req.method === "PUT") {
      const provider = integrationMatch[1];
      const body = await readBody(req);

      saveIntegrationConfig(provider, body);

      return sendJson(res, 200, {
        success: true,
        message: "Integração salva com sucesso.",
        integration: publicIntegrationConfig(provider),
      });
    }

    const integrationTestMatch = route.match(
      /^\/api\/integrations\/(ollama|openai|claude|gemini|webhook)\/test$/
    );

    if (integrationTestMatch && req.method === "POST") {
      const provider = integrationTestMatch[1];

      try {
        const result = await testIntegration(provider);

        return sendJson(res, 200, {
          success: true,
          provider,
          ...result,
        });
      } catch (error) {
        return sendJson(res, 502, {
          success: false,
          provider,
          error: error.message,
        });
      }
    }

    // ==================================================
    // AGENTES IA
    // ==================================================

    if (route === "/api/agents" && req.method === "GET") {
      const agents = db.prepare(`
        SELECT *
        FROM agents
        ORDER BY id DESC
      `).all();

      return sendJson(res, 200, {
        success: true,
        agents,
      });
    }

    if (route === "/api/agents" && req.method === "POST") {
      const body = await readBody(req);

      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, {
          success: false,
          error: "O nome do agente é obrigatório.",
        });
      }

      const agent = normalizeAgent(body);

      const result = db.prepare(`
        INSERT INTO agents (
          name,
          description,
          avatar,
          personality,
          tone,
          system_prompt,
          model,
          temperature,
          rules,
          knowledge_base,
          welcome_message,
          absence_message,
          company_name,
          business_niche,
          business_description,
          business_hours,
          whatsapp_accounts,
          activation_keywords,
          is_active,
          provider,
          response_delay,
          response_length
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        agent.name,
        agent.description,
        agent.avatar,
        agent.personality,
        agent.tone,
        agent.system_prompt,
        agent.model,
        agent.temperature,
        agent.rules,
        agent.knowledge_base,
        agent.welcome_message,
        agent.absence_message,
        agent.company_name,
        agent.business_niche,
        agent.business_description,
        agent.business_hours,
        "",
        "",
        agent.is_active,
        agent.provider,
        agent.response_delay,
        agent.response_length
      );

      const createdAgent = db.prepare(
        "SELECT * FROM agents WHERE id = ?"
      ).get(result.lastInsertRowid);

      return sendJson(res, 201, {
        success: true,
        message: "Agente criado com sucesso.",
        agent: createdAgent,
      });
    }

    const agentMatch = route.match(/^\/api\/agents\/(\d+)$/);

    if (agentMatch && req.method === "GET") {
      const id = Number(agentMatch[1]);

      const agent = db.prepare(
        "SELECT * FROM agents WHERE id = ?"
      ).get(id);

      if (!agent) {
        return sendJson(res, 404, {
          success: false,
          error: "Agente não encontrado.",
        });
      }

      return sendJson(res, 200, {
        success: true,
        agent,
      });
    }

    if (agentMatch && req.method === "PUT") {
      const id = Number(agentMatch[1]);
      const body = await readBody(req);

      const current = db.prepare(
        "SELECT * FROM agents WHERE id = ?"
      ).get(id);

      if (!current) {
        return sendJson(res, 404, {
          success: false,
          error: "Agente não encontrado.",
        });
      }

      const agent = normalizeAgent(body, current);

      if (!agent.name) {
        return sendJson(res, 400, {
          success: false,
          error: "O nome do agente é obrigatório.",
        });
      }

      const updateAgent = db.transaction(() => {
        db.prepare(`
          UPDATE agents
          SET
            name = ?,
            description = ?,
            avatar = ?,
            personality = ?,
            tone = ?,
            system_prompt = ?,
            model = ?,
            temperature = ?,
            rules = ?,
            knowledge_base = ?,
            welcome_message = ?,
            absence_message = ?,
            company_name = ?,
            business_niche = ?,
            business_description = ?,
            business_hours = ?,
            provider = ?,
            is_active = ?,
            response_delay = ?,
            response_length = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(
          agent.name,
          agent.description,
          agent.avatar,
          agent.personality,
          agent.tone,
          agent.system_prompt,
          agent.model,
          agent.temperature,
          agent.rules,
          agent.knowledge_base,
          agent.welcome_message,
          agent.absence_message,
          agent.company_name,
          agent.business_niche,
          agent.business_description,
          agent.business_hours,
          agent.provider,
          agent.is_active,
          agent.response_delay,
          agent.response_length,
          id
        );

        if (!agent.is_active) {
          db.prepare(`
            UPDATE conversations
            SET
              ai_enabled = 0,
              ai_agent_id = NULL,
              updated_at = CURRENT_TIMESTAMP
            WHERE ai_agent_id = ?
          `).run(id);
        }
      });

      updateAgent();

      const updatedAgent = db.prepare(
        "SELECT * FROM agents WHERE id = ?"
      ).get(id);

      return sendJson(res, 200, {
        success: true,
        message: "Agente atualizado com sucesso.",
        agent: updatedAgent,
      });
    }

    if (agentMatch && req.method === "DELETE") {
      const id = Number(agentMatch[1]);

      const deleteAgent = db.transaction(() => {
        db.prepare(`
          UPDATE conversations
          SET
            ai_enabled = 0,
            ai_agent_id = NULL,
            updated_at = CURRENT_TIMESTAMP
          WHERE ai_agent_id = ?
        `).run(id);

        return db.prepare(
          "DELETE FROM agents WHERE id = ?"
        ).run(id);
      });

      const result = deleteAgent();

      if (result.changes === 0) {
        return sendJson(res, 404, {
          success: false,
          error: "Agente não encontrado.",
        });
      }

      return sendJson(res, 200, {
        success: true,
        message: "Agente excluído com sucesso.",
      });
    }

    const agentChatMatch = route.match(
      /^\/api\/agents\/(\d+)\/chat$/
    );

    if (agentChatMatch && req.method === "POST") {
      const id = Number(agentChatMatch[1]);
      const body = await readBody(req);
      const message = String(body.message || "").trim();

      if (!message) {
        return sendJson(res, 400, {
          success: false,
          error: "Digite uma mensagem para testar o agente.",
        });
      }

      const agent = db.prepare(
        "SELECT * FROM agents WHERE id = ?"
      ).get(id);

      if (!agent) {
        return sendJson(res, 404, {
          success: false,
          error: "Agente não encontrado.",
        });
      }

      try {
        const response = await generateAgentResponse(agent, message);

        return sendJson(res, 200, {
          success: true,
          agent_id: id,
          provider: agent.provider || "ollama",
          model: agent.model,
          response,
        });
      } catch (error) {
        return sendJson(res, 503, {
          success: false,
          error: error.message,
        });
      }
    }

    // ==================================================
    // IA DA CAIXA DE ENTRADA
    // ==================================================

    if (route === "/api/conversations/ai" && req.method === "GET") {
      const conversations = db.prepare(`
        SELECT
          conversations.id,
          conversations.ai_enabled,
          conversations.ai_agent_id,
          agents.name AS ai_agent_name
        FROM conversations
        LEFT JOIN agents
          ON agents.id = conversations.ai_agent_id
        ORDER BY conversations.id DESC
      `).all();

      const agents = db.prepare(`
        SELECT id, name, avatar, model, provider
        FROM agents
        WHERE is_active = 1
        ORDER BY name ASC
      `).all();

      return sendJson(res, 200, {
        success: true,
        conversations,
        agents,
        global_enabled: toBoolean(
          getSetting("ai_global_enabled", "false")
        ),
      });
    }

    if (route === "/api/conversations/ai" && req.method === "POST") {
      const body = await readBody(req);
      const enabled = toBoolean(body.enabled, false);
      const all = toBoolean(body.all, false);

      let conversationIds = [];

      if (all) {
        conversationIds = db.prepare(`
          SELECT id
          FROM conversations
          ORDER BY id ASC
        `).all().map((item) => item.id);
      } else {
        const receivedIds = Array.isArray(body.conversation_ids)
          ? body.conversation_ids
          : Array.isArray(body.conversationIds)
            ? body.conversationIds
            : [];

        conversationIds = [
          ...new Set(
            receivedIds
              .map(Number)
              .filter((id) => Number.isInteger(id) && id > 0)
          ),
        ];
      }

      if (conversationIds.length === 0) {
        return sendJson(res, 400, {
          success: false,
          error: all
            ? "Não existem conversas cadastradas."
            : "Selecione pelo menos uma conversa.",
        });
      }

      let agent = null;

      if (enabled) {
        try {
          agent = validateActiveAgent(
            body.agent_id ?? body.agentId
          );
        } catch (error) {
          return sendJson(res, 400, {
            success: false,
            error: error.message,
          });
        }

        if (!agent) {
          return sendJson(res, 400, {
            success: false,
            error: "Selecione um agente ativo para o atendimento.",
          });
        }
      }

      const existingIds = db.prepare(`
        SELECT id
        FROM conversations
        WHERE id IN (${conversationIds.map(() => "?").join(",")})
      `).all(...conversationIds).map((item) => item.id);

      if (existingIds.length === 0) {
        return sendJson(res, 404, {
          success: false,
          error: "Nenhuma conversa válida foi encontrada.",
        });
      }

      const updated = updateConversationAI(
        existingIds,
        enabled,
        agent?.id ?? null
      );

      const updatedConversations = db.prepare(`
        SELECT
          conversations.id,
          conversations.ai_enabled,
          conversations.ai_agent_id,
          agents.name AS ai_agent_name
        FROM conversations
        LEFT JOIN agents
          ON agents.id = conversations.ai_agent_id
        WHERE conversations.id IN (
          ${existingIds.map(() => "?").join(",")}
        )
      `).all(...existingIds);

      return sendJson(res, 200, {
        success: true,
        message: enabled
          ? "Atendimento com IA ativado."
          : "Atendimento com IA desativado.",
        enabled,
        updated,
        conversations: updatedConversations,
      });
    }

    const conversationAIMatch = route.match(
      /^\/api\/conversations\/(\d+)\/ai$/
    );

    if (conversationAIMatch && req.method === "GET") {
      const id = Number(conversationAIMatch[1]);
      const settings = getConversationAI(id);

      if (!settings) {
        return sendJson(res, 404, {
          success: false,
          error: "Conversa não encontrada.",
        });
      }

      return sendJson(res, 200, {
        success: true,
        settings,
      });
    }

    if (conversationAIMatch && req.method === "PUT") {
      const id = Number(conversationAIMatch[1]);
      const body = await readBody(req);

      const conversation = db.prepare(
        "SELECT id FROM conversations WHERE id = ?"
      ).get(id);

      if (!conversation) {
        return sendJson(res, 404, {
          success: false,
          error: "Conversa não encontrada.",
        });
      }

      const enabled = toBoolean(body.enabled, false);
      let agent = null;

      if (enabled) {
        try {
          agent = validateActiveAgent(
            body.agent_id ?? body.agentId
          );
        } catch (error) {
          return sendJson(res, 400, {
            success: false,
            error: error.message,
          });
        }

        if (!agent) {
          return sendJson(res, 400, {
            success: false,
            error: "Selecione um agente ativo.",
          });
        }
      }

      updateConversationAI(
        [id],
        enabled,
        agent?.id ?? null
      );

      return sendJson(res, 200, {
        success: true,
        message: enabled
          ? "IA ativada nesta conversa."
          : "IA desativada nesta conversa.",
        settings: getConversationAI(id),
      });
    }

    // ==================================================
    // CONTATOS
    // ==================================================

    if (route === "/api/contacts" && req.method === "GET") {
      const contacts = db.prepare(`
        SELECT *
        FROM contacts
        ORDER BY id DESC
      `).all();

      return sendJson(res, 200, {
        success: true,
        contacts,
      });
    }

    if (route === "/api/contacts" && req.method === "POST") {
      const body = await readBody(req);

      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, {
          success: false,
          error: "O nome do contato é obrigatório.",
        });
      }

      const result = db.prepare(`
        INSERT INTO contacts (
          name,
          phone,
          email,
          company,
          notes
        )
        VALUES (?, ?, ?, ?, ?)
      `).run(
        String(body.name).trim(),
        body.phone || null,
        body.email || null,
        body.company || null,
        body.notes || null
      );

      const contact = db.prepare(
        "SELECT * FROM contacts WHERE id = ?"
      ).get(result.lastInsertRowid);

      return sendJson(res, 201, {
        success: true,
        contact,
      });
    }

    const contactMatch = route.match(/^\/api\/contacts\/(\d+)$/);

    if (contactMatch && req.method === "PUT") {
      const id = Number(contactMatch[1]);
      const body = await readBody(req);

      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, {
          success: false,
          error: "O nome do contato é obrigatório.",
        });
      }

      const result = db.prepare(`
        UPDATE contacts
        SET
          name = ?,
          phone = ?,
          email = ?,
          company = ?,
          notes = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        String(body.name).trim(),
        body.phone || null,
        body.email || null,
        body.company || null,
        body.notes || null,
        id
      );

      if (result.changes === 0) {
        return sendJson(res, 404, {
          success: false,
          error: "Contato não encontrado.",
        });
      }

      const contact = db.prepare(
        "SELECT * FROM contacts WHERE id = ?"
      ).get(id);

      return sendJson(res, 200, {
        success: true,
        contact,
      });
    }

    if (contactMatch && req.method === "DELETE") {
      const id = Number(contactMatch[1]);

      const contact = db.prepare(
        "SELECT id FROM contacts WHERE id = ?"
      ).get(id);

      if (!contact) {
        return sendJson(res, 404, {
          success: false,
          error: "Contato não encontrado.",
        });
      }

      const remove = db.transaction(() => {
        const conversations = db.prepare(
          "SELECT id FROM conversations WHERE contact_id = ?"
        ).all(id);

        const deleteMessages = db.prepare(
          "DELETE FROM messages WHERE conversation_id = ?"
        );

        for (const conversation of conversations) {
          deleteMessages.run(conversation.id);
        }

        db.prepare(
          "DELETE FROM conversations WHERE contact_id = ?"
        ).run(id);

        db.prepare(
          "DELETE FROM opportunities WHERE contact_id = ?"
        ).run(id);

        db.prepare(
          "DELETE FROM contacts WHERE id = ?"
        ).run(id);
      });

      remove();

      return sendJson(res, 200, {
        success: true,
        message: "Contato excluído com sucesso.",
      });
    }

    // ==================================================
    // CONVERSAS
    // ==================================================

    if (route === "/api/conversations" && req.method === "GET") {
      const conversations = db.prepare(`
        SELECT
          conversations.*,
          contacts.name AS contact_name,
          contacts.phone AS contact_phone,
          agents.name AS ai_agent_name,
          (
            SELECT COUNT(*)
            FROM messages
            WHERE messages.conversation_id = conversations.id
              AND messages.sender = 'contact'
              AND COALESCE(messages.is_read, 0) = 0
          ) AS unread_count
        FROM conversations
        JOIN contacts
          ON contacts.id = conversations.contact_id
        LEFT JOIN agents
          ON agents.id = conversations.ai_agent_id
        ORDER BY conversations.id DESC
      `).all();

      return sendJson(res, 200, {
        success: true,
        conversations,
      });
    }

    if (route === "/api/conversations" && req.method === "POST") {
      const body = await readBody(req);
      const contactId = Number(body.contact_id ?? body.contactId);

      if (!Number.isInteger(contactId) || contactId <= 0) {
        return sendJson(res, 400, {
          success: false,
          error: "Informe um contato válido.",
        });
      }

      const contact = db.prepare(
        "SELECT id FROM contacts WHERE id = ?"
      ).get(contactId);

      if (!contact) {
        return sendJson(res, 404, {
          success: false,
          error: "Contato não encontrado.",
        });
      }

      const result = db.prepare(`
        INSERT INTO conversations (
          contact_id,
          status,
          assigned_agent
        )
        VALUES (?, ?, ?)
      `).run(
        contactId,
        "open",
        body.assigned_agent || body.assignedAgent || null
      );

      const conversation = db.prepare(
        "SELECT * FROM conversations WHERE id = ?"
      ).get(result.lastInsertRowid);

      return sendJson(res, 201, {
        success: true,
        conversation,
      });
    }

    // ==================================================
    // MENSAGENS
    // ==================================================

    const messagesMatch = route.match(
      /^\/api\/conversations\/(\d+)\/messages$/
    );

    if (messagesMatch && req.method === "GET") {
      const conversationId = Number(messagesMatch[1]);

      const conversation = db.prepare(
        "SELECT id FROM conversations WHERE id = ?"
      ).get(conversationId);

      if (!conversation) {
        return sendJson(res, 404, {
          success: false,
          error: "Conversa não encontrada.",
        });
      }

      db.prepare(`
        UPDATE messages
        SET is_read = 1
        WHERE conversation_id = ?
          AND sender = 'contact'
          AND COALESCE(is_read, 0) = 0
      `).run(conversationId);

      const messages = db.prepare(`
        SELECT *
        FROM messages
        WHERE conversation_id = ?
        ORDER BY id ASC
      `).all(conversationId);

      return sendJson(res, 200, {
        success: true,
        messages,
      });
    }

    if (messagesMatch && req.method === "POST") {
      const conversationId = Number(messagesMatch[1]);
      const body = await readBody(req);

      if (!body.sender || body.content === undefined) {
        return sendJson(res, 400, {
          success: false,
          error: "Remetente e conteúdo são obrigatórios.",
        });
      }

      const conversation = db.prepare(
        "SELECT id FROM conversations WHERE id = ?"
      ).get(conversationId);

      if (!conversation) {
        return sendJson(res, 404, {
          success: false,
          error: "Conversa não encontrada.",
        });
      }

      const sender = String(body.sender);
      const isRead = sender === "contact" ? 0 : 1;

      const result = db.prepare(`
        INSERT INTO messages (
          conversation_id,
          sender,
          content,
          message_type,
          is_read
        )
        VALUES (?, ?, ?, ?, ?)
      `).run(
        conversationId,
        sender,
        String(body.content),
        body.message_type || body.messageType || "text",
        isRead
      );

      db.prepare(`
        UPDATE conversations
        SET updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(conversationId);

      const message = db.prepare(
        "SELECT * FROM messages WHERE id = ?"
      ).get(result.lastInsertRowid);

      return sendJson(res, 201, {
        success: true,
        message,
      });
    }

    // ==================================================
    // WHATSAPP
    // ==================================================

    if (route === "/api/whatsapp/status" && req.method === "GET") {
      return sendJson(res, 200, whatsapp.getStatus());
    }

    if (route === "/api/whatsapp/connect" && req.method === "POST") {
      const result = await whatsapp.connect();
      return sendJson(res, 200, result);
    }

    if (route === "/api/whatsapp/disconnect" && req.method === "POST") {
      const result = await whatsapp.disconnect();
      return sendJson(res, 200, result);
    }

    if (route === "/api/whatsapp/send" && req.method === "POST") {
      const body = await readBody(req);

      const conversationId = Number(
        body.conversation_id ?? body.conversationId
      );

      const message = String(
        body.message ?? body.text ?? ""
      ).trim();

      if (
        !Number.isInteger(conversationId) ||
        conversationId <= 0 ||
        !message
      ) {
        return sendJson(res, 400, {
          success: false,
          error: "Informe uma conversa válida e o texto da mensagem.",
        });
      }

      const result = await whatsapp.sendText(
        conversationId,
        message
      );

      return sendJson(res, 200, result);
    }

    // ==================================================
    // OLLAMA
    // ==================================================

    if (route === "/api/ollama/status" && req.method === "GET") {
      const running = await isOllamaRunning();

      return sendJson(res, 200, {
        running,
        model: "qwen3.5:4b",
      });
    }

    if (route === "/api/ollama/start" && req.method === "POST") {
      const result = await startOllama();

      return sendJson(
        res,
        result.success ? 200 : 500,
        result
      );
    }

    // ==================================================
    // ROTA NÃO ENCONTRADA
    // ==================================================

    return sendJson(res, 404, {
      success: false,
      error: "Rota não encontrada.",
    });
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);

    const status =
      error.code === "SQLITE_CONSTRAINT_UNIQUE"
        ? 409
        : 500;

    return sendJson(res, status, {
      success: false,
      error:
        status === 409
          ? "Já existe um registro com esse dado."
          : error.message,
    });
  }
});

// ======================================================
// INICIALIZAÇÃO
// ======================================================

server.listen(PORT, HOST, () => {
  console.log(
    `Servidor local Zenthor iniciado em http://${HOST}:${PORT}`
  );

  console.log("Banco SQLite carregado.");
  console.log("Configurações do sistema carregadas.");
  console.log("Sistema de gerenciamento de IA por conversa carregado.");
  console.log("Sistema de integrações e APIs carregado.");
  console.log("Provedores de IA: Ollama, OpenAI, Claude, Gemini e Webhook.");

  if (!/^[a-fA-F0-9]{64}$/.test(ENCRYPTION_KEY)) {
    console.warn(
      "ATENÇÃO: ZENTHOR_ENCRYPTION_KEY não está configurada corretamente. O sistema não poderá salvar novas chaves de API."
    );
  }

  whatsapp.restoreSession().catch((error) => {
    console.error(
      "Erro ao preparar integração WhatsApp:",
      error.message
    );
  });
});

server.on("error", (error) => {
  console.error("Erro no servidor local:", error.message);
});