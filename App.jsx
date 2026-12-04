import { useState, useEffect } from "react";
import "./App.css";
import WhatsAppModule from "./WhatsAppModule";

const menu = [
  {
    section: "PRINCIPAL",
    items: [
      ["Dashboard", "▦"],
      ["Caixa de entrada", "✉"],
      ["WhatsApp", "◉"],
    ],
  },
  {
    section: "GESTÃO COMERCIAL",
    items: [
      ["Agentes de IA", "✧"],
      ["Contatos", "♙"],
    ],
  },
  {
    section: "SISTEMA",
    items: [
      ["Integrações", "⌘"],
      ["Configurações", "⚙"],
    ],
  },
];

const emptyAgent = {
  name: "",
  description: "",
  avatar: "🤖",
  personality: "",
  tone: "profissional",
  system_prompt: "",
  provider: "ollama",
  model: "qwen3.5:4b",
  temperature: 0.7,
  response_delay: null,
  response_length: "global",
  rules: "",
  welcome_message: "",
  absence_message: "",
  is_active: false,
  company_name: "",
  business_niche: "",
  business_description: "",
  business_hours: "Segunda a sexta-feira, das 09h às 18h.",
  knowledge_base: `ZENTHOR VEYRON — INFORMAÇÕES COMERCIAIS OFICIAIS\n\nServiço: criação de sites profissionais para empresas.\n\nOPÇÃO 1 — R$ 450,00 (pagamento único): site completo, desenvolvido e publicado na internet, com domínio próprio .com.br sujeito à disponibilidade. Pagamento de R$ 225,00 para iniciar e R$ 225,00 quando o site estiver pronto. Não há manutenção mensal obrigatória.\n\nOPÇÃO 2 — R$ 330,00 + R$ 70,00 por mês: site completo com manutenção mensal inclusa. Pagamento de R$ 165,00 para iniciar e R$ 165,00 quando o site estiver pronto. A mensalidade de R$ 70,00 cobre manutenção e atualizações de produtos, fotos e informações.\n\nPORTFÓLIO DEMONSTRATIVO (não afirmar que são clientes pagantes):\nHamburgueria: https://smash-you-burger.vercel.app\nAçaiteria: https://acai-point-sorveteria.vercel.app\nBarbearia: https://black-bart-barbearia.vercel.app\nBeleza e estética: https://the-garden-beauty-hair.vercel.app\nAcademia: https://exclusive-academia.vercel.app\n\nContato: Instagram https://www.instagram.com/zenthorveyronoficial1/ | WhatsApp https://wa.me/5519997668064\n\nREGRAS: não inventar prazos, garantias, funcionalidades, valores ou condições. Ao perguntarem preço, explicar as duas opções com os valores e parcelas exatos. Ao pedirem exemplos, enviar o link do segmento relevante. Responder de forma natural, comercial e concisa, fazendo no máximo uma pergunta por mensagem.`,
};

const defaultSettings = {
  company_name: "Zenthor Veyron",
  company_description: "",
  company_email: "",
  company_phone: "",
  company_website: "",
  company_address: "",
  language: "pt-BR",
  timezone: "America/Sao_Paulo",
  theme: "dark",
  notifications_enabled: "1",
  ai_global_enabled: "0",
  ai_response_delay: "3",
  ai_response_length: "equilibrada",
  ai_default_agent_id: "",
  ollama_url: "http://127.0.0.1:11434",
  ollama_default_model: "qwen3.5:4b",
  whatsapp_auto_reconnect: "1",
  backup_enabled: "1",
  backup_frequency: "daily",
};


const integrationDefaults = {
  ollama: {
    provider: "ollama",
    enabled: true,
    url: "http://127.0.0.1:11434",
    model: "qwen3.5:4b",
    apiKey: "",
    hasApiKey: false,
  },
  openai: {
    provider: "openai",
    enabled: false,
    url: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    apiKey: "",
    hasApiKey: false,
  },
  claude: {
    provider: "claude",
    enabled: false,
    url: "https://api.anthropic.com",
    model: "claude-3-5-haiku-latest",
    apiKey: "",
    hasApiKey: false,
  },
  gemini: {
    provider: "gemini",
    enabled: false,
    url: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-2.0-flash",
    apiKey: "",
    hasApiKey: false,
  },
  webhook: {
    provider: "webhook",
    enabled: false,
    url: "",
    method: "POST",
    headers: {},
    body: '{"message":"{{message}}","system_prompt":"{{system_prompt}}","history":"{{history}}"}',
    apiKey: "",
    hasApiKey: false,
  },
};

const integrationProviders = [
  ["ollama", "Ollama", "IA local", "◉"],
  ["openai", "OpenAI", "Modelos GPT", "✧"],
  ["claude", "Claude", "Anthropic", "✦"],
  ["gemini", "Gemini", "Google AI", "◇"],
  ["webhook", "Webhook", "API externa personalizada", "⌘"],
];

const settingsTabs = [
  ["empresa", "▣", "Empresa e perfil"],
  ["geral", "⚙", "Configurações gerais"],
  ["ia", "✧", "Inteligência artificial"],
  ["whatsapp", "◉", "WhatsApp"],
  ["notificacoes", "♧", "Notificações"],
  ["backup", "▤", "Backup e dados"],
];

const fieldLabelStyle = {
  display: "block",
  color: "#c8bdd6",
  fontSize: "13px",
  marginBottom: "15px",
};

const fieldInputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  marginTop: "7px",
  padding: "12px",
  background: "#201c29",
  border: "1px solid #40334f",
  borderRadius: "8px",
  color: "#fff",
  font: "inherit",
};

function isConversationClosed(conversation) {
  const status = String(conversation.status || "open")
    .trim()
    .toLowerCase();

  return [
    "closed",
    "close",
    "encerrada",
    "encerrado",
    "finalizada",
    "finalizado",
    "resolved",
    "archived",
  ].includes(status);
}

function getUnreadCount(conversation) {
  return Math.max(
    0,
    Number(
      conversation.unread_count ??
        conversation.unread_messages ??
        conversation.unread ??
        0
    ) || 0
  );
}

function isAgentActive(agent) {
  return Number(agent?.is_active) === 1 || agent?.is_active === true;
}

function isEnabled(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function AgentField({
  label,
  field,
  placeholder,
  form,
  setForm,
  textarea = false,
  rows = 3,
  required = false,
}) {
  return (
    <label style={fieldLabelStyle}>
      {label}

      {textarea ? (
        <textarea
          rows={rows}
          value={form[field] ?? ""}
          onChange={(e) =>
            setForm((previous) => ({
              ...previous,
              [field]: e.target.value,
            }))
          }
          placeholder={placeholder}
          required={required}
          style={{ ...fieldInputStyle, resize: "vertical" }}
        />
      ) : (
        <input
          value={form[field] ?? ""}
          onChange={(e) =>
            setForm((previous) => ({
              ...previous,
              [field]: e.target.value,
            }))
          }
          placeholder={placeholder}
          required={required}
          style={fieldInputStyle}
        />
      )}
    </label>
  );
}

function SettingsField({
  label,
  name,
  value,
  onChange,
  placeholder = "",
  type = "text",
  textarea = false,
  rows = 3,
}) {
  return (
    <label style={fieldLabelStyle}>
      {label}
      {textarea ? (
        <textarea
          rows={rows}
          value={value ?? ""}
          onChange={(event) => onChange(name, event.target.value)}
          placeholder={placeholder}
          style={{ ...fieldInputStyle, resize: "vertical" }}
        />
      ) : (
        <input
          type={type}
          value={value ?? ""}
          onChange={(event) => onChange(name, event.target.value)}
          placeholder={placeholder}
          style={fieldInputStyle}
        />
      )}
    </label>
  );
}

function SettingsSwitch({ label, description, checked, onChange }) {
  return (
    <label
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 15,
        padding: "15px",
        marginBottom: 12,
        border: "1px solid #40334f",
        borderRadius: 10,
        background: "#201c29",
        cursor: "pointer",
      }}
    >
      <span>
        <strong style={{ color: "#fff", display: "block", fontSize: 13 }}>
          {label}
        </strong>
        {description && (
          <small
            style={{
              display: "block",
              color: "#a99bbd",
              marginTop: 5,
              lineHeight: 1.5,
            }}
          >
            {description}
          </small>
        )}
      </span>

      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        style={{
          width: 18,
          height: 18,
          accentColor: "#8b5cf6",
          flex: "0 0 auto",
        }}
      />
    </label>
  );
}

function App() {
  const [active, setActive] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // CONFIGURAÇÕES
  const [settings, setSettings] = useState({ ...defaultSettings });
  const [settingsTab, setSettingsTab] = useState("empresa");
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsSuccess, setSettingsSuccess] = useState("");

  // CONTATOS
  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsError, setContactsError] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [contactModal, setContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [savingContact, setSavingContact] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    phone: "",
    email: "",
    company: "",
    notes: "",
  });

  // CONVERSAS
  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [conversationsError, setConversationsError] = useState("");
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageSendError, setMessageSendError] = useState("");
  const [newConversationContact, setNewConversationContact] = useState("");
  const [creatingConversation, setCreatingConversation] = useState(false);
  const [inboxSearch, setInboxSearch] = useState("");

  // CONTROLE DA IA NA CAIXA DE ENTRADA
  const [selectedConversationIds, setSelectedConversationIds] = useState([]);
  const [aiAgentId, setAiAgentId] = useState("");
  const [aiBulkLoading, setAiBulkLoading] = useState(false);
  const [aiControlError, setAiControlError] = useState("");
  const [showAiControls, setShowAiControls] = useState(false);

  // AGENTES
  const [agents, setAgents] = useState([]);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [agentsError, setAgentsError] = useState("");
  const [agentModal, setAgentModal] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);
  const [savingAgent, setSavingAgent] = useState(false);
  const [agentForm, setAgentForm] = useState({ ...emptyAgent });
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [agentChatMessages, setAgentChatMessages] = useState([]);
  const [agentChatInput, setAgentChatInput] = useState("");
  const [agentChatLoading, setAgentChatLoading] = useState(false);
  const [agentTab, setAgentTab] = useState("empresa");

  // INTEGRAÇÕES E PROVEDORES DE IA
  const [integrations, setIntegrations] = useState({ ...integrationDefaults });
  const [integrationProvider, setIntegrationProvider] = useState("ollama");
  const [integrationsLoading, setIntegrationsLoading] = useState(false);
  const [integrationSaving, setIntegrationSaving] = useState(false);
  const [integrationTesting, setIntegrationTesting] = useState(false);
  const [integrationError, setIntegrationError] = useState("");
  const [integrationSuccess, setIntegrationSuccess] = useState("");
  const [integrationTestResult, setIntegrationTestResult] = useState(null);

  const isDashboard = active === "Dashboard";
  const activeAgents = agents.filter(isAgentActive);

  const selectedConversations = conversations.filter((conversation) =>
    selectedConversationIds.includes(String(conversation.id))
  );

  // CARREGAR CONFIGURAÇÕES
  async function loadSettings() {
    setSettingsLoading(true);
    setSettingsError("");
    setSettingsSuccess("");

    try {
      const response = await fetch("/local-api/api/settings");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Erro ao carregar configurações."
        );
      }

      const receivedSettings =
        data.settings && !Array.isArray(data.settings)
          ? data.settings
          : data;

      const normalized = { ...defaultSettings };

      if (Array.isArray(receivedSettings)) {
        receivedSettings.forEach((item) => {
          if (item?.setting_key) {
            normalized[item.setting_key] = item.setting_value;
          }
        });
      } else if (receivedSettings && typeof receivedSettings === "object") {
        Object.entries(receivedSettings).forEach(([key, value]) => {
          if (key !== "success" && key !== "settings") {
            normalized[key] =
              value && typeof value === "object" && "setting_value" in value
                ? value.setting_value
                : value;
          }
        });
      }

      setSettings(normalized);

      if (normalized.ai_default_agent_id) {
        setAiAgentId(String(normalized.ai_default_agent_id));
      }
    } catch (error) {
      setSettingsError(error.message);
    } finally {
      setSettingsLoading(false);
    }
  }

  function updateSetting(name, value) {
    setSettings((previous) => ({
      ...previous,
      [name]: value,
    }));
    setSettingsSuccess("");
  }

  // SALVAR CONFIGURAÇÕES
  async function saveSettings(event) {
    if (event) event.preventDefault();

    setSettingsSaving(true);
    setSettingsError("");
    setSettingsSuccess("");

    try {
      const payload = Object.fromEntries(
        Object.entries(settings).map(([key, value]) => [
          key,
          typeof value === "boolean" ? (value ? "1" : "0") : String(value ?? ""),
        ])
      );

      const response = await fetch("/local-api/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload }),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error || data.message || "Não foi possível salvar as configurações."
        );
      }

      setSettingsSuccess("Configurações salvas com sucesso.");
    } catch (error) {
      setSettingsError(error.message);
    } finally {
      setSettingsSaving(false);
    }
  }

  // CARREGAR CONTATOS
  async function loadContacts() {
    setContactsLoading(true);
    setContactsError("");

    try {
      const response = await fetch("/local-api/api/contacts");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Erro ao carregar contatos."
        );
      }

      setContacts(Array.isArray(data) ? data : data.contacts || []);
    } catch (error) {
      setContactsError(error.message);
    } finally {
      setContactsLoading(false);
    }
  }

  // CARREGAR CONVERSAS
  async function loadConversations() {
    setConversationsLoading(true);
    setConversationsError("");

    try {
      const response = await fetch("/local-api/api/conversations");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao carregar conversas.");
      }

      const list = Array.isArray(data)
        ? data
        : data.conversations || [];

      setConversations(list);

      setSelectedConversation((current) => {
        if (!current) return null;

        return (
          list.find(
            (conversation) =>
              String(conversation.id) === String(current.id)
          ) || current
        );
      });
    } catch (error) {
      setConversationsError(error.message);
    } finally {
      setConversationsLoading(false);
    }
  }

  // MARCAR COMO LIDA NA INTERFACE E NO BANCO
  function markConversationAsRead(conversationId) {
    setConversations((previous) =>
      previous.map((conversation) =>
        String(conversation.id) === String(conversationId)
          ? {
              ...conversation,
              unread_count: 0,
              unread_messages: 0,
              unread: 0,
            }
          : conversation
      )
    );

    fetch(`/local-api/api/conversations/${conversationId}/read`, {
      method: "POST",
    }).catch((error) => {
      console.error("Erro ao marcar conversa como lida:", error);
    });
  }

  // ABRIR CONVERSA
  function openConversation(conversation) {
    setSelectedConversation(conversation);
    setMessages([]);
    setMessageSendError("");
    markConversationAsRead(conversation.id);
    loadMessages(conversation.id);
  }

  // CARREGAR MENSAGENS
  async function loadMessages(id) {
    setMessagesLoading(true);

    try {
      const response = await fetch(
        `/local-api/api/conversations/${id}/messages`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao carregar mensagens.");
      }

      setMessages(Array.isArray(data) ? data : data.messages || []);
    } catch (error) {
      setConversationsError(error.message);
    } finally {
      setMessagesLoading(false);
    }
  }

  // CRIAR CONVERSA
  async function createConversation() {
    if (!newConversationContact) return;

    setCreatingConversation(true);
    setConversationsError("");

    try {
      const response = await fetch("/local-api/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact_id: Number(newConversationContact),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao criar conversa.");
      }

      const conversation = data.conversation || data;

      await loadConversations();
      setSelectedConversation(conversation);
      setMessages([]);
      setNewConversationContact("");
    } catch (error) {
      setConversationsError(error.message);
    } finally {
      setCreatingConversation(false);
    }
  }

  // ENVIAR MENSAGEM PELO WHATSAPP
  async function sendInboxMessage(event) {
    event.preventDefault();

    if (!selectedConversation || !messageInput.trim()) return;

    const conversationId = selectedConversation.id;
    const content = messageInput.trim();

    setSendingMessage(true);
    setMessageSendError("");
    setConversationsError("");

    try {
      const whatsappResponse = await fetch(
        "/local-api/api/whatsapp/send",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId,
            text: content,
          }),
        }
      );

      const whatsappData = await whatsappResponse.json();

      if (!whatsappResponse.ok || whatsappData.success === false) {
        throw new Error(
          whatsappData.error ||
            "Não foi possível enviar pelo WhatsApp."
        );
      }

      setMessageInput("");

      await loadMessages(conversationId);
      await loadConversations();
    } catch (error) {
      setMessageSendError(error.message);
    } finally {
      setSendingMessage(false);
    }
  }

  // ATIVAR / DESATIVAR A IA GLOBALMENTE PELO BOTÃO FIXO DO TOPO
  async function toggleGlobalAI() {
    const nextValue = isEnabled(settings.ai_global_enabled) ? "0" : "1";
    const nextSettings = {
      ...settings,
      ai_global_enabled: nextValue,
    };

    setSettingsSaving(true);
    setSettingsError("");
    setSettingsSuccess("");

    try {
      const payload = Object.fromEntries(
        Object.entries(nextSettings).map(([key, value]) => [
          key,
          typeof value === "boolean" ? (value ? "1" : "0") : String(value ?? ""),
        ])
      );

      const response = await fetch("/local-api/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payload }),
      });
      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || data.message || "Não foi possível alterar o estado global da IA.");
      }

      setSettings(nextSettings);
      setSettingsSuccess(nextValue === "1" ? "Agente de IA ativado globalmente." : "Agente de IA desativado globalmente.");
    } catch (error) {
      setSettingsError(error.message);
    } finally {
      setSettingsSaving(false);
    }
  }

  // CARREGAR AGENTES
  async function loadAgents() {
    setAgentsLoading(true);
    setAgentsError("");

    try {
      const response = await fetch("/local-api/api/agents");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao carregar agentes.");
      }

      const list = Array.isArray(data) ? data : data.agents || [];

      setAgents(list);

      setSelectedAgent((current) => {
        if (!current) return null;

        return (
          list.find(
            (agent) => String(agent.id) === String(current.id)
          ) || null
        );
      });

      setAiAgentId((current) => {
        if (
          current &&
          list.some(
            (agent) =>
              String(agent.id) === String(current) && isAgentActive(agent)
          )
        ) {
          return current;
        }

        const configuredDefault = settings.ai_default_agent_id;
        const configuredAgent = list.find(
          (agent) =>
            String(agent.id) === String(configuredDefault) &&
            isAgentActive(agent)
        );

        if (configuredAgent) return String(configuredAgent.id);

        const firstActive = list.find(isAgentActive);
        return firstActive ? String(firstActive.id) : "";
      });

      return list;
    } catch (error) {
      setAgentsError(error.message);
      return [];
    } finally {
      setAgentsLoading(false);
    }
  }

  // SELECIONAR UMA CONVERSA PARA CONTROLE DA IA
  function toggleConversationSelection(conversationId) {
    const id = String(conversationId);

    setSelectedConversationIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  // SELECIONAR / DESMARCAR TODAS AS CONVERSAS VISÍVEIS
  function toggleSelectAllVisible() {
    const visibleIds = filteredConversations.map((conversation) =>
      String(conversation.id)
    );

    if (allVisibleSelected) {
      setSelectedConversationIds((previous) =>
        previous.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedConversationIds((previous) => [
        ...new Set([...previous, ...visibleIds]),
      ]);
    }
  }

  // ALTERAR IA EM CONVERSAS INDIVIDUAIS OU EM MASSA
  async function updateConversationAI({
    conversationIds,
    enabled,
    agentId,
  }) {
    if (!conversationIds.length) {
      setAiControlError("Selecione pelo menos uma conversa.");
      return;
    }

    if (enabled && !agentId) {
      setAiControlError("Selecione um agente ativo para atender.");
      return;
    }

    setAiBulkLoading(true);
    setAiControlError("");

    try {
      const response = await fetch(
        "/local-api/api/conversations/ai",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_ids: conversationIds,
            enabled,
            agent_id: enabled ? Number(agentId) : null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error || data.message || "Não foi possível alterar a IA."
        );
      }

      setConversations((previous) =>
        previous.map((conversation) =>
          conversationIds.some(
            (id) => String(id) === String(conversation.id)
          )
            ? {
                ...conversation,
                ai_enabled: enabled ? 1 : 0,
                ai_agent_id: enabled ? Number(agentId) : null,
                ai_agent_name: enabled
                  ? activeAgents.find(
                      (agent) => String(agent.id) === String(agentId)
                    )?.name || ""
                  : null,
              }
            : conversation
        )
      );

      setSelectedConversation((previous) => {
        if (
          !previous ||
          !conversationIds.some(
            (id) => String(id) === String(previous.id)
          )
        ) {
          return previous;
        }

        return {
          ...previous,
          ai_enabled: enabled ? 1 : 0,
          ai_agent_id: enabled ? Number(agentId) : null,
          ai_agent_name: enabled
            ? activeAgents.find(
                (agent) => String(agent.id) === String(agentId)
              )?.name || ""
            : null,
        };
      });

      await loadConversations();
      setSelectedConversationIds([]);
    } catch (error) {
      setAiControlError(error.message);
    } finally {
      setAiBulkLoading(false);
    }
  }

  async function enableAIForAll() {
    await updateConversationAI({
      conversationIds: conversations.map((conversation) =>
        String(conversation.id)
      ),
      enabled: true,
      agentId: aiAgentId,
    });
  }

  async function disableAIForAll() {
    await updateConversationAI({
      conversationIds: conversations.map((conversation) =>
        String(conversation.id)
      ),
      enabled: false,
      agentId: null,
    });
  }

  async function enableAIForSelected() {
    await updateConversationAI({
      conversationIds: selectedConversationIds,
      enabled: true,
      agentId: aiAgentId,
    });
  }

  async function disableAIForSelected() {
    await updateConversationAI({
      conversationIds: selectedConversationIds,
      enabled: false,
      agentId: null,
    });
  }

  async function toggleSelectedConversationAI() {
    if (!selectedConversation) return;

    const enabled =
      Number(selectedConversation.ai_enabled) !== 1 &&
      selectedConversation.ai_enabled !== true;

    await updateConversationAI({
      conversationIds: [String(selectedConversation.id)],
      enabled,
      agentId: enabled ? aiAgentId : null,
    });
  }

  function openNewAgent() {
    setEditingAgent(null);
    setAgentForm({ ...emptyAgent });
    setAgentTab("empresa");
    setAgentsError("");
    setAgentModal(true);
  }

  function openEditAgent(agent) {
    setEditingAgent(agent);

    setAgentForm({
      ...emptyAgent,
      ...agent,
      company_name: agent.company_name || "",
      business_niche: agent.business_niche || "",
      business_description: agent.business_description || "",
      business_hours: agent.business_hours || "",
      temperature: Number(agent.temperature ?? 0.7),
      is_active:
        Number(agent.is_active) === 1 || agent.is_active === true,
    });

    setAgentTab("empresa");
    setAgentsError("");
    setAgentModal(true);
  }

  // SALVAR AGENTE
  async function saveAgent(event) {
    event.preventDefault();

    if (!agentForm.name.trim()) {
      setAgentsError("Informe o nome do agente.");
      setAgentTab("agente");
      return;
    }

    setSavingAgent(true);
    setAgentsError("");

    try {
      const editing = Boolean(editingAgent);

      const cleanAgentForm = { ...agentForm };
      delete cleanAgentForm.whatsapp_accounts;
      delete cleanAgentForm.activation_keywords;

      const response = await fetch(
        editing
          ? `/local-api/api/agents/${editingAgent.id}`
          : "/local-api/api/agents",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...cleanAgentForm,
            name: agentForm.name.trim(),
            temperature: Number(agentForm.temperature),
            is_active: Boolean(agentForm.is_active),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error || data.message || "Erro ao salvar agente."
        );
      }

      const savedId =
        data.agent?.id || data.id || editingAgent?.id || null;

      setAgentModal(false);
      setEditingAgent(null);

      const refreshedAgents = await loadAgents();

      if (savedId) {
        const saved = refreshedAgents.find(
          (agent) => String(agent.id) === String(savedId)
        );

        if (saved) {
          setSelectedAgent(saved);
          setAgentChatMessages([]);
        }
      }
    } catch (error) {
      setAgentsError(error.message);
    } finally {
      setSavingAgent(false);
    }
  }

  // ATIVAR / DESATIVAR AGENTE
  async function toggleAgent(agent) {
    const isActive = isAgentActive(agent);

    try {
      const response = await fetch(
        `/local-api/api/agents/${agent.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...agent,
            is_active: !isActive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || "Erro ao alterar agente.");
      }

      await loadAgents();
    } catch (error) {
      setAgentsError(error.message);
    }
  }

  // EXCLUIR AGENTE
  async function deleteAgent(agent) {
    if (!window.confirm(`Deseja excluir o agente "${agent.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(
        `/local-api/api/agents/${agent.id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || "Erro ao excluir agente.");
      }

      if (String(selectedAgent?.id) === String(agent.id)) {
        setSelectedAgent(null);
        setAgentChatMessages([]);
      }

      await loadAgents();
      await loadConversations();
    } catch (error) {
      setAgentsError(error.message);
    }
  }

  // TESTAR AGENTE
  async function sendAgentTest(event) {
    event.preventDefault();

    const message = agentChatInput.trim();

    if (!message || !selectedAgent || agentChatLoading) return;

    setAgentChatInput("");

    setAgentChatMessages((previous) => [
      ...previous,
      { role: "user", content: message },
    ]);

    setAgentChatLoading(true);
    setAgentsError("");

    try {
      const response = await fetch(
        `/local-api/api/agents/${selectedAgent.id}/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "O agente não conseguiu responder."
        );
      }

      setAgentChatMessages((previous) => [
        ...previous,
        { role: "assistant", content: data.response },
      ]);
    } catch (error) {
      setAgentsError(error.message);
    } finally {
      setAgentChatLoading(false);
    }
  }

  async function loadIntegrations() {
    setIntegrationsLoading(true);
    setIntegrationError("");
    setIntegrationSuccess("");
    try {
      const response = await fetch("/local-api/api/integrations");
      const data = await response.json();
      if (!response.ok || data.success === false) {
        throw new Error(data.error || data.message || "Não foi possível carregar as integrações.");
      }
      const list = Array.isArray(data.integrations) ? data.integrations : [];
      setIntegrations((previous) => {
        const next = { ...integrationDefaults, ...previous };
        list.forEach((item) => {
          const provider = String(item.provider || item.name || "").toLowerCase();
          if (integrationDefaults[provider]) {
            next[provider] = {
              ...integrationDefaults[provider],
              ...item,
              provider,
              apiKey: "",
              hasApiKey: Boolean(item.hasApiKey || item.has_api_key || item.configured),
            };
          }
        });
        return next;
      });
    } catch (error) {
      setIntegrationError(error.message);
    } finally {
      setIntegrationsLoading(false);
    }
  }

  function updateIntegration(provider, field, value) {
    setIntegrations((previous) => ({
      ...previous,
      [provider]: { ...previous[provider], [field]: value },
    }));
    setIntegrationSuccess("");
    setIntegrationError("");
    setIntegrationTestResult(null);
  }

  async function saveIntegration(event) {
    if (event) event.preventDefault();
    const provider = integrationProvider;
    const current = integrations[provider] || integrationDefaults[provider];
    setIntegrationSaving(true);
    setIntegrationError("");
    setIntegrationSuccess("");
    setIntegrationTestResult(null);
    try {
      const payload = {
        enabled: Boolean(current.enabled),
        url: String(current.url || "").trim(),
        model: String(current.model || "").trim(),
      };
      if (provider === "webhook") {
        let headers = current.headers || {};
        if (typeof headers === "string") {
          try { headers = headers.trim() ? JSON.parse(headers) : {}; }
          catch { throw new Error("Os cabeçalhos do Webhook precisam estar em JSON válido."); }
        }
        payload.method = current.method || "POST";
        payload.headers = headers;
        payload.body = current.body || "";
      }
      if (String(current.apiKey || "").trim()) {
        payload.apiKey = String(current.apiKey).trim();
      }

      const response = await fetch(`/local-api/api/integrations/${provider}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || data.success === false) {
        throw new Error(data.error || data.message || "Não foi possível salvar a integração.");
      }
      const saved = data.integration || {};
      setIntegrations((previous) => ({
        ...previous,
        [provider]: {
          ...previous[provider],
          ...saved,
          provider,
          apiKey: "",
          hasApiKey: Boolean(saved.hasApiKey || saved.has_api_key || saved.configured || current.apiKey || current.hasApiKey),
        },
      }));
      setIntegrationSuccess(data.message || "Integração salva com sucesso.");
    } catch (error) {
      setIntegrationError(error.message);
    } finally {
      setIntegrationSaving(false);
    }
  }

  async function testIntegration() {
    const provider = integrationProvider;
    setIntegrationTesting(true);
    setIntegrationError("");
    setIntegrationSuccess("");
    setIntegrationTestResult(null);
    try {
      const response = await fetch(`/local-api/api/integrations/${provider}/test`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok || data.success === false) {
        throw new Error(data.error || data.message || "O teste da integração falhou.");
      }
      setIntegrationTestResult(data);
      setIntegrationSuccess(data.message || "Conexão testada com sucesso.");
    } catch (error) {
      setIntegrationError(error.message);
    } finally {
      setIntegrationTesting(false);
    }
  }

  function renderIntegrationsContent() {
    const current = integrations[integrationProvider] || integrationDefaults[integrationProvider];
    const selectedProvider = integrationProviders.find(([id]) => id === integrationProvider);
    const field = (label, name, placeholder, type = "text") => (
      <SettingsField
        label={label}
        name={name}
        value={current[name] ?? ""}
        onChange={(_, value) => updateIntegration(integrationProvider, name, value)}
        placeholder={placeholder}
        type={type}
      />
    );

    return (
      <section className="module-page">
        <div className="eyebrow">SISTEMA · INTELIGÊNCIA ARTIFICIAL</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, flexWrap: "wrap" }}>
          <div>
            <h1>Integrações</h1>
            <p className="module-description">
              Conecte e gerencie os provedores utilizados pelos agentes e pelo atendimento do Zenthor OS.
            </p>
          </div>
          <button type="button" className="back-button" onClick={loadIntegrations} disabled={integrationsLoading}>
            {integrationsLoading ? "Atualizando..." : "Atualizar integrações"}
          </button>
        </div>

        {integrationError && (
          <div style={{ marginTop: 18, padding: 13, color: "#ff9292", background: "#351b25", border: "1px solid #713443", borderRadius: 9 }}>
            {integrationError}
          </div>
        )}
        {integrationSuccess && (
          <div style={{ marginTop: 18, padding: 13, color: "#86efac", background: "#163322", border: "1px solid #286344", borderRadius: 9 }}>
            {integrationSuccess}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(190px, 245px) minmax(0, 1fr)", gap: 18, marginTop: 24, alignItems: "start" }}>
          <aside className="panel" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
            {integrationProviders.map(([id, name, description, icon]) => {
              const item = integrations[id] || integrationDefaults[id];
              const selected = integrationProvider === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setIntegrationProvider(id); setIntegrationError(""); setIntegrationSuccess(""); setIntegrationTestResult(null); }}
                  style={{
                    width: "100%", padding: "13px 12px", display: "flex", alignItems: "center", gap: 10,
                    textAlign: "left", borderRadius: 8,
                    border: selected ? "1px solid #67439a" : "1px solid transparent",
                    background: selected ? "#302044" : "transparent",
                    color: selected ? "#d6baff" : "#c8bdd6", cursor: "pointer", font: "inherit",
                  }}
                >
                  <span style={{ width: 25, height: 25, display: "grid", placeItems: "center", borderRadius: 7, background: "#38234f" }}>{icon}</span>
                  <span style={{ flex: 1 }}>
                    <strong style={{ display: "block", fontSize: 13 }}>{name}</strong>
                    <small style={{ display: "block", color: "#a99bbd", marginTop: 3 }}>{description}</small>
                  </span>
                  <span title={item.enabled ? "Habilitado" : "Desabilitado"} style={{ width: 8, height: 8, borderRadius: "50%", background: item.enabled ? "#4ade80" : "#756b80" }} />
                </button>
              );
            })}
          </aside>

          <form className="panel" onSubmit={saveIntegration} style={{ padding: 22, minWidth: 0 }}>
            <div style={{ paddingBottom: 17, marginBottom: 20, borderBottom: "1px solid #30283d" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <h2 style={{ margin: 0 }}>{selectedProvider?.[1] || integrationProvider}</h2>
                  <p className="module-description" style={{ marginBottom: 0 }}>{selectedProvider?.[2]}</p>
                </div>
                <span style={{ fontSize: 12, color: current.enabled ? "#86efac" : "#a99bbd", padding: "6px 10px", borderRadius: 20, background: current.enabled ? "#163322" : "#201c29", border: "1px solid #40334f" }}>
                  {current.enabled ? "Habilitado" : "Desabilitado"}
                </span>
              </div>
            </div>

            {integrationsLoading ? <div className="empty-state">Carregando integrações...</div> : (
              <>
                <SettingsSwitch
                  label="Ativar este provedor"
                  description="Permite selecionar este provedor nos agentes de IA."
                  checked={Boolean(current.enabled)}
                  onChange={(checked) => updateIntegration(integrationProvider, "enabled", checked)}
                />

                {field(integrationProvider === "ollama" ? "Endereço do Ollama" : "URL da API", "url",
                  integrationProvider === "ollama" ? "http://127.0.0.1:11434" : "https://api.exemplo.com")}

                {integrationProvider !== "webhook" && field("Modelo padrão", "model",
                  integrationProvider === "ollama" ? "qwen3.5:4b" :
                  integrationProvider === "openai" ? "gpt-4o-mini" :
                  integrationProvider === "claude" ? "claude-3-5-haiku-latest" : "gemini-2.0-flash")}

                {integrationProvider !== "ollama" && (
                  <SettingsField
                    label="Chave de API"
                    name="apiKey"
                    value={current.apiKey || ""}
                    onChange={(_, value) => updateIntegration(integrationProvider, "apiKey", value)}
                    placeholder={current.hasApiKey ? "Chave já cadastrada — deixe vazio para manter" : "Cole sua chave de API"}
                    type="password"
                  />
                )}

                {integrationProvider === "webhook" && (
                  <>
                    <label style={fieldLabelStyle}>
                      Método HTTP
                      <select value={current.method || "POST"} onChange={(event) => updateIntegration("webhook", "method", event.target.value)} style={fieldInputStyle}>
                        {["POST", "GET", "PUT", "PATCH"].map((method) => <option key={method} value={method}>{method}</option>)}
                      </select>
                    </label>
                    <SettingsField
                      label="Cabeçalhos (JSON)"
                      name="headers"
                      value={typeof current.headers === "string" ? current.headers : JSON.stringify(current.headers || {}, null, 2)}
                      onChange={(_, value) => updateIntegration("webhook", "headers", value)}
                      placeholder={'{"Authorization":"Bearer SEU_TOKEN"}'}
                      textarea
                      rows={4}
                    />
                    <SettingsField
                      label="Corpo da requisição (JSON/template)"
                      name="body"
                      value={current.body || ""}
                      onChange={(_, value) => updateIntegration("webhook", "body", value)}
                      placeholder='{"message":"{{message}}"}'
                      textarea
                      rows={6}
                    />
                    <p style={{ color: "#a99bbd", fontSize: 12, lineHeight: 1.6 }}>
                      Variáveis disponíveis: {"{{message}}"}, {"{{system_prompt}}"}, {"{{conversation_id}}"}, {"{{agent_id}}"}, {"{{agent_name}}"} e {"{{history}}"}.
                    </p>
                  </>
                )}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20, paddingTop: 18, borderTop: "1px solid #30283d" }}>
                  <button type="submit" className="back-button" disabled={integrationSaving || integrationsLoading}>
                    {integrationSaving ? "Salvando..." : "Salvar integração"}
                  </button>
                  <button type="button" className="back-button" disabled={integrationTesting || integrationSaving} onClick={testIntegration} style={{ background: "#201c29", border: "1px solid #67439a" }}>
                    {integrationTesting ? "Testando..." : "Testar conexão"}
                  </button>
                </div>
                {integrationTestResult && (
                  <div style={{ marginTop: 18, padding: 14, background: "#201c29", border: "1px solid #40334f", borderRadius: 9, color: "#c8bdd6", fontSize: 13 }}>
                    <strong style={{ color: "#86efac" }}>Teste concluído</strong>
                    {Array.isArray(integrationTestResult.models) && (
                      <div style={{ marginTop: 9 }}>
                        <strong style={{ color: "#fff" }}>Modelos encontrados:</strong>
                        <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
                          {integrationTestResult.models.map((model) => <li key={String(model)}>{typeof model === "string" ? model : model.id || model.name || JSON.stringify(model)}</li>)}
                        </ul>
                      </div>
                    )}
                    {integrationTestResult.status && <p>Status HTTP: {integrationTestResult.status}</p>}
                  </div>
                )}
              </>
            )}
          </form>
        </div>
      </section>
    );
  }

  // CARREGAR DADOS AO ABRIR AS ABAS
  useEffect(() => {
    if (active === "Caixa de entrada") {
      loadContacts();
      loadConversations();
      loadAgents();
    }

    if (active === "Contatos") {
      loadContacts();
    }

    if (active === "Agentes de IA") {
      loadAgents();
    }

    if (active === "Configurações") {
      loadSettings();
      loadAgents();
    }

    if (active === "Integrações") {
      loadIntegrations();
    }
  }, [active]);

  // CONTATOS
  function openNewContact() {
    setEditingContact(null);

    setContactForm({
      name: "",
      phone: "",
      email: "",
      company: "",
      notes: "",
    });

    setContactsError("");
    setContactModal(true);
  }

  function openEditContact(contact) {
    setEditingContact(contact);

    setContactForm({
      name: contact.name || "",
      phone: contact.phone || "",
      email: contact.email || "",
      company: contact.company || "",
      notes: contact.notes || "",
    });

    setContactsError("");
    setContactModal(true);
  }

  async function saveContact(event) {
    event.preventDefault();

    if (!contactForm.name.trim()) {
      setContactsError("Informe o nome do contato.");
      return;
    }

    setSavingContact(true);
    setContactsError("");

    try {
      const editing = Boolean(editingContact);

      const response = await fetch(
        editing
          ? `/local-api/api/contacts/${editingContact.id}`
          : "/local-api/api/contacts",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(contactForm),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || data.error || "Erro ao salvar contato."
        );
      }

      setContactModal(false);
      setEditingContact(null);
      await loadContacts();
    } catch (error) {
      setContactsError(error.message);
    } finally {
      setSavingContact(false);
    }
  }

  async function deleteContact(contact) {
    if (!window.confirm(`Deseja excluir o contato ${contact.name}?`)) {
      return;
    }

    try {
      const response = await fetch(
        `/local-api/api/contacts/${contact.id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || data.error || "Erro ao excluir contato."
        );
      }

      await loadContacts();
    } catch (error) {
      setContactsError(error.message);
    }
  }

  const filteredContacts = contacts.filter((contact) => {
    const search = contactSearch.toLowerCase().trim();

    return (
      (contact.name || "").toLowerCase().includes(search) ||
      (contact.phone || "").toLowerCase().includes(search) ||
      (contact.email || "").toLowerCase().includes(search) ||
      (contact.company || "").toLowerCase().includes(search)
    );
  });

  const filteredConversations = conversations.filter((conversation) => {
    const query = inboxSearch.trim().toLowerCase();

    return (
      !query ||
      (conversation.contact_name || "").toLowerCase().includes(query) ||
      (conversation.contact_phone || "").toLowerCase().includes(query)
    );
  });

  const allVisibleSelected =
    filteredConversations.length > 0 &&
    filteredConversations.every((conversation) =>
      selectedConversationIds.includes(String(conversation.id))
    );

  function renderSettingsContent() {
    const sectionTitle = {
      empresa: ["Empresa e perfil", "Informações principais da sua empresa."],
      geral: ["Configurações gerais", "Preferências de funcionamento do Zenthor OS."],
      ia: ["Inteligência artificial", "Configure o funcionamento global dos agentes de inteligência artificial."],
      whatsapp: ["WhatsApp", "Preferências da conexão compartilhada do WhatsApp."],
      notificacoes: ["Notificações", "Controle os avisos e notificações do sistema."],
      backup: ["Backup e dados", "Configure a política de proteção dos seus dados."],
    }[settingsTab];

    return (
      <section className="module-page">
        <div className="eyebrow">SISTEMA</div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 15,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1>Configurações</h1>
            <p className="module-description">
              Gerencie as preferências e os parâmetros do Zenthor WhatsApp OS.
            </p>
          </div>

          <button
            type="button"
            className="back-button"
            onClick={saveSettings}
            disabled={settingsSaving || settingsLoading}
          >
            {settingsSaving ? "Salvando..." : "Salvar configurações"}
          </button>
        </div>

        {settingsError && (
          <div
            style={{
              marginTop: 18,
              padding: 13,
              color: "#ff9292",
              background: "#351b25",
              border: "1px solid #713443",
              borderRadius: 9,
            }}
          >
            {settingsError}
          </div>
        )}

        {settingsSuccess && (
          <div
            style={{
              marginTop: 18,
              padding: 13,
              color: "#86efac",
              background: "#163322",
              border: "1px solid #286344",
              borderRadius: 9,
            }}
          >
            {settingsSuccess}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(190px, 245px) minmax(0, 1fr)",
            gap: 18,
            marginTop: 24,
            alignItems: "start",
          }}
        >
          <aside
            className="panel"
            style={{
              padding: 10,
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            {settingsTabs.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSettingsTab(id)}
                style={{
                  width: "100%",
                  padding: "13px 12px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  textAlign: "left",
                  borderRadius: 8,
                  border:
                    settingsTab === id
                      ? "1px solid #67439a"
                      : "1px solid transparent",
                  background:
                    settingsTab === id ? "#302044" : "transparent",
                  color: settingsTab === id ? "#d6baff" : "#c8bdd6",
                  cursor: "pointer",
                  font: "inherit",
                  fontSize: 13,
                }}
              >
                <span style={{ width: 20, textAlign: "center" }}>{icon}</span>
                {label}
              </button>
            ))}
          </aside>

          <div className="panel" style={{ padding: 22, minWidth: 0 }}>
            <div
              style={{
                paddingBottom: 17,
                marginBottom: 20,
                borderBottom: "1px solid #30283d",
              }}
            >
              <h2 style={{ margin: 0 }}>{sectionTitle[0]}</h2>
              <p className="module-description" style={{ marginBottom: 0 }}>
                {sectionTitle[1]}
              </p>
            </div>

            {settingsLoading ? (
              <div className="empty-state">
                <strong>Carregando configurações...</strong>
              </div>
            ) : (
              <>
                {settingsTab === "empresa" && (
                  <>
                    <SettingsField
                      label="Nome da empresa"
                      name="company_name"
                      value={settings.company_name}
                      onChange={updateSetting}
                      placeholder="Nome da empresa"
                    />

                    <SettingsField
                      label="Descrição da empresa"
                      name="company_description"
                      value={settings.company_description}
                      onChange={updateSetting}
                      placeholder="Descreva sua empresa e suas atividades..."
                      textarea
                      rows={4}
                    />

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                        gap: 15,
                      }}
                    >
                      <SettingsField
                        label="E-mail comercial"
                        name="company_email"
                        value={settings.company_email}
                        onChange={updateSetting}
                        placeholder="contato@empresa.com"
                        type="email"
                      />

                      <SettingsField
                        label="Telefone comercial"
                        name="company_phone"
                        value={settings.company_phone}
                        onChange={updateSetting}
                        placeholder="(11) 99999-9999"
                      />

                      <SettingsField
                        label="Site"
                        name="company_website"
                        value={settings.company_website}
                        onChange={updateSetting}
                        placeholder="https://empresa.com"
                      />

                      <SettingsField
                        label="Endereço"
                        name="company_address"
                        value={settings.company_address}
                        onChange={updateSetting}
                        placeholder="Endereço comercial"
                      />
                    </div>
                  </>
                )}

                {settingsTab === "geral" && (
                  <>
                    <label style={fieldLabelStyle}>
                      Idioma do sistema
                      <select
                        value={settings.language}
                        onChange={(event) =>
                          updateSetting("language", event.target.value)
                        }
                        style={fieldInputStyle}
                      >
                        <option value="pt-BR">Português (Brasil)</option>
                        <option value="en-US">English</option>
                        <option value="es">Español</option>
                      </select>
                    </label>

                    <label style={fieldLabelStyle}>
                      Fuso horário
                      <select
                        value={settings.timezone}
                        onChange={(event) =>
                          updateSetting("timezone", event.target.value)
                        }
                        style={fieldInputStyle}
                      >
                        <option value="America/Sao_Paulo">
                          Brasília (GMT-3)
                        </option>
                        <option value="America/Manaus">Manaus (GMT-4)</option>
                        <option value="America/Rio_Branco">
                          Rio Branco (GMT-5)
                        </option>
                        <option value="UTC">UTC</option>
                      </select>
                    </label>

                    <label style={fieldLabelStyle}>
                      Aparência
                      <select
                        value={settings.theme}
                        onChange={(event) =>
                          updateSetting("theme", event.target.value)
                        }
                        style={fieldInputStyle}
                      >
                        <option value="dark">Escuro</option>
                        <option value="light">Claro</option>
                        <option value="system">Automático</option>
                      </select>
                    </label>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 9,
                        background: "#201c29",
                        border: "1px solid #40334f",
                        color: "#a99bbd",
                        fontSize: 12,
                        lineHeight: 1.6,
                      }}
                    >
                      As preferências são armazenadas no banco de dados local.
                      Algumas opções visuais podem exigir implementação adicional
                      para alterar toda a interface.
                    </div>
                  </>
                )}

                {settingsTab === "ia" && (
                  <>
                    <SettingsSwitch
                      label="Atendimento global por IA"
                      description="Habilita ou bloqueia globalmente as respostas automáticas dos agentes. A IA também precisa estar ativada na conversa."
                      checked={isEnabled(settings.ai_global_enabled)}
                      onChange={(checked) =>
                        updateSetting("ai_global_enabled", checked ? "1" : "0")
                      }
                    />

                    <label style={fieldLabelStyle}>
                      Atraso padrão das respostas (segundos)
                      <input
                        type="number"
                        min="0"
                        max="30"
                        step="1"
                        value={settings.ai_response_delay ?? "3"}
                        onChange={(event) => updateSetting("ai_response_delay", String(Math.min(30, Math.max(0, Number(event.target.value) || 0))))}
                        style={fieldInputStyle}
                      />
                    </label>

                    <label style={fieldLabelStyle}>
                      Tamanho padrão das respostas
                      <select
                        value={settings.ai_response_length || "equilibrada"}
                        onChange={(event) => updateSetting("ai_response_length", event.target.value)}
                        style={fieldInputStyle}
                      >
                        <option value="curta">Curta</option>
                        <option value="equilibrada">Equilibrada</option>
                        <option value="detalhada">Detalhada</option>
                        <option value="personalizada">Personalizada</option>
                      </select>
                    </label>

                    <label style={fieldLabelStyle}>
                      Agente padrão
                      <select
                        value={settings.ai_default_agent_id || ""}
                        onChange={(event) => {
                          updateSetting(
                            "ai_default_agent_id",
                            event.target.value
                          );
                          setAiAgentId(event.target.value);
                        }}
                        style={fieldInputStyle}
                      >
                        <option value="">Selecionar agente padrão</option>
                        {activeAgents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div
                      style={{
                        padding: 13,
                        background: "#351b25",
                        border: "1px solid #713443",
                        borderRadius: 9,
                        color: "#ffb4b4",
                        fontSize: 12,
                        lineHeight: 1.6,
                      }}
                    >
                      Desativar o atendimento global impede respostas automáticas,
                      mesmo que uma conversa individual esteja com IA ativada.
                    </div>
                  </>
                )}

                {settingsTab === "whatsapp" && (
                  <>
                    <div
                      style={{
                        padding: 15,
                        background: "#201c29",
                        border: "1px solid #40334f",
                        borderRadius: 9,
                        marginBottom: 18,
                      }}
                    >
                      <strong style={{ color: "#fff" }}>
                        Conexão compartilhada
                      </strong>
                      <p
                        style={{
                          color: "#a99bbd",
                          fontSize: 12,
                          lineHeight: 1.6,
                          marginBottom: 0,
                        }}
                      >
                        A conexão do WhatsApp é gerenciada no módulo WhatsApp e
                        compartilhada com a Caixa de entrada e o CRM. Não é
                        necessário conectar uma conta separadamente em cada área.
                      </p>
                      <button
                        type="button"
                        className="back-button"
                        style={{ marginTop: 13 }}
                        onClick={() => setActive("WhatsApp")}
                      >
                        Abrir módulo WhatsApp
                      </button>
                    </div>

                    <SettingsSwitch
                      label="Reconexão automática"
                      description="Permite que o sistema tente restaurar a conexão quando o WhatsApp cair."
                      checked={isEnabled(settings.whatsapp_auto_reconnect)}
                      onChange={(checked) =>
                        updateSetting(
                          "whatsapp_auto_reconnect",
                          checked ? "1" : "0"
                        )
                      }
                    />
                  </>
                )}

                {settingsTab === "notificacoes" && (
                  <>
                    <SettingsSwitch
                      label="Notificações do sistema"
                      description="Habilita as notificações gerais da plataforma."
                      checked={isEnabled(settings.notifications_enabled)}
                      onChange={(checked) =>
                        updateSetting(
                          "notifications_enabled",
                          checked ? "1" : "0"
                        )
                      }
                    />
                    <div
                      style={{
                        padding: 14,
                        background: "#201c29",
                        border: "1px solid #40334f",
                        borderRadius: 9,
                        color: "#a99bbd",
                        fontSize: 12,
                        lineHeight: 1.6,
                      }}
                    >
                      A preferência será salva. Os avisos específicos de cada
                      módulo dependem da implementação de seus respectivos
                      eventos.
                    </div>
                  </>
                )}

                {settingsTab === "backup" && (
                  <>
                    <SettingsSwitch
                      label="Habilitar política de backup"
                      description="Mantém habilitada a configuração de backups do sistema."
                      checked={isEnabled(settings.backup_enabled)}
                      onChange={(checked) =>
                        updateSetting("backup_enabled", checked ? "1" : "0")
                      }
                    />

                    <label style={fieldLabelStyle}>
                      Frequência desejada
                      <select
                        value={settings.backup_frequency}
                        onChange={(event) =>
                          updateSetting("backup_frequency", event.target.value)
                        }
                        style={fieldInputStyle}
                      >
                        <option value="daily">Diariamente</option>
                        <option value="weekly">Semanalmente</option>
                        <option value="monthly">Mensalmente</option>
                      </select>
                    </label>

                    <div
                      style={{
                        padding: 14,
                        background: "#351b25",
                        border: "1px solid #713443",
                        borderRadius: 9,
                        color: "#ffb4b4",
                        fontSize: 12,
                        lineHeight: 1.6,
                      }}
                    >
                      Estas opções registram sua preferência de backup. A
                      execução automática e a restauração precisam estar
                      implementadas no serviço de backup. Seus dados atuais não
                      serão apagados por esta configuração.
                    </div>
                  </>
                )}
              </>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 22,
                paddingTop: 18,
                borderTop: "1px solid #30283d",
              }}
            >
              <button
                type="button"
                className="back-button"
                onClick={loadSettings}
                disabled={settingsLoading || settingsSaving}
                style={{
                  background: "#201c29",
                  border: "1px solid #40334f",
                }}
              >
                Recarregar
              </button>

              <button
                type="button"
                className="back-button"
                onClick={saveSettings}
                disabled={settingsSaving || settingsLoading}
              >
                {settingsSaving ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">Z</div>
          <div>
            <div className="brand-name">ZENTHOR</div>
            <div className="brand-subtitle">WHATSAPP OS</div>
          </div>
          <button
            className="close-menu"
            onClick={() => setSidebarOpen(false)}
          >
            ×
          </button>
        </div>

        <div className="workspace">
          <div className="workspace-avatar">Z</div>
          <div className="workspace-info">
            <strong>{settings.company_name || "Zenthor Veyron"}</strong>
            <span>Espaço de trabalho</span>
          </div>
          <span className="workspace-arrow">⌄</span>
        </div>

        <nav className="navigation">
          {menu.map((group) => (
            <div className="nav-group" key={group.section}>
              <div className="nav-heading">{group.section}</div>

              {group.items.map(([name, icon]) => (
                <button
                  key={name}
                  className={`nav-item ${active === name ? "active" : ""}`}
                  onClick={() => {
                    setActive(name);
                    setSidebarOpen(false);
                  }}
                >
                  <span className="nav-icon">{icon}</span>
                  <span>{name}</span>

                  {name === "Caixa de entrada" && (
                    <span className="nav-count">0</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="connection-status">
            <span className="status-dot" />
            <div>
              <strong>WhatsApp desconectado</strong>
              <span>Conecte sua conta para começar</span>
            </div>
          </div>

          <div className="profile">
            <div className="profile-avatar">S</div>
            <div className="profile-info">
              <strong>Administrador</strong>
              <span>{settings.company_name || "Zenthor Veyron"}</span>
            </div>
            <span className="profile-more">•••</span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
            >
              ☰
            </button>

            <div className="breadcrumb">
              Zenthor OS <span>/</span> {active}
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              onClick={toggleGlobalAI}
              disabled={settingsSaving}
              aria-pressed={isEnabled(settings.ai_global_enabled)}
              title={isEnabled(settings.ai_global_enabled) ? "Desativar atendimento global por IA" : "Ativar atendimento global por IA"}
              style={{
                border: isEnabled(settings.ai_global_enabled) ? "1px solid #3b9b68" : "1px solid #67439a",
                background: isEnabled(settings.ai_global_enabled) ? "#163322" : "#302044",
                color: isEnabled(settings.ai_global_enabled) ? "#86efac" : "#e2d2ff",
                borderRadius: 8,
                padding: "9px 13px",
                fontSize: 12,
                fontWeight: 700,
                cursor: settingsSaving ? "wait" : "pointer",
                opacity: settingsSaving ? 0.7 : 1,
                whiteSpace: "nowrap",
              }}
            >
              Ligar agente de IA
            </button>
            <span className="environment-label">
              <span className="status-dot" />
              Ambiente local
            </span>
            <button className="icon-button" title="Notificações">
              ♧
            </button>
            <div className="top-avatar">S</div>
          </div>
        </header>

        <div className="page-content">
          {isDashboard ? (
            <section className="module-page">
              <div className="eyebrow">PAINEL DE CONTROLE</div>
              <h1>Visão geral</h1>
              <p className="module-description">
                Acompanhe a operação comercial da Zenthor em um só lugar.
              </p>

              <div className="stats-grid">
                {[
                  ["Conversas hoje", "0", "Aguardando conexão", "✉"],
                  [
                    "Contatos cadastrados",
                    String(contacts.length),
                    "Clientes no banco de dados",
                    "♙",
                  ],
                  ["Oportunidades", "0", "Nenhuma oportunidade", "◈"],
                  [
                    "Agentes ativos",
                    String(activeAgents.length),
                    "Agentes configurados",
                    "✧",
                  ],
                ].map(([label, value, detail, icon]) => (
                  <article className="stat-card" key={label}>
                    <div className="stat-top">
                      <span>{label}</span>
                      <div className="stat-icon">{icon}</div>
                    </div>
                    <div className="stat-value">{value}</div>
                    <div className="stat-detail">{detail}</div>
                  </article>
                ))}
              </div>

              <section className="panel quick-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Acesso rápido</h2>
                    <p>Atalhos para as principais áreas</p>
                  </div>
                </div>

                <div className="quick-grid">
                  {[
                    ["Caixa de entrada", "✉", "Gerencie suas conversas"],
                    ["WhatsApp", "◉", "Configure seu número"],
                    ["Agentes de IA", "✧", "Configure seus agentes"],
                    ["Contatos", "♙", "Organize seus clientes"],
                  ].map(([name, icon, description]) => (
                    <button
                      className="quick-action"
                      key={name}
                      onClick={() => setActive(name)}
                    >
                      <span className="quick-icon">{icon}</span>
                      <span className="quick-text">
                        <strong>{name}</strong>
                        <small>{description}</small>
                      </span>
                      <span className="quick-arrow">↗</span>
                    </button>
                  ))}
                </div>
              </section>
            </section>
          ) : active === "Configurações" ? (
            renderSettingsContent()
          ) : active === "Caixa de entrada" ? (
            <section
              className="module-page"
              style={{
                padding: 0,
                height: "calc(100vh - 112px)",
                minHeight: "620px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  display: "grid",
                  gridTemplateColumns:
                    "minmax(280px, 350px) minmax(0, 1fr)",
                  background: "#111111",
                  border: "1px solid #292929",
                  borderRadius: "14px",
                  overflow: "hidden",
                  boxShadow: "0 18px 50px rgba(0,0,0,.22)",
                }}
              >
                {/* LISTA DE CONVERSAS */}
                <aside
                  style={{
                    minWidth: 0,
                    minHeight: 0,
                    display: "flex",
                    flexDirection: "column",
                    background: "#101010",
                    borderRight: "1px solid #303030",
                  }}
                >
                  <div
                    style={{
                      height: "62px",
                      flex: "0 0 62px",
                      padding: "0 18px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderBottom: "1px solid #292929",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <span style={{ color: "#a78bfa", fontSize: 22 }}>
                        ●
                      </span>
                      <strong style={{ color: "#f4f4f5", fontSize: 16 }}>
                        Conversas
                      </strong>
                    </div>

                    <button
                      type="button"
                      title="Nova conversa"
                      onClick={() => {
                        if (contacts.length === 0) loadContacts();
                        setNewConversationContact("");
                      }}
                      style={{
                        border: 0,
                        background: "transparent",
                        color: "#a78bfa",
                        fontSize: 25,
                        cursor: "pointer",
                      }}
                    >
                      +
                    </button>
                  </div>

                  <div style={{ padding: "12px" }}>
                    <div style={{ position: "relative" }}>
                      <span
                        style={{
                          position: "absolute",
                          left: 13,
                          top: 10,
                          color: "#8b8b8b",
                        }}
                      >
                        ⌕
                      </span>

                      <input
                        value={inboxSearch}
                        onChange={(e) => setInboxSearch(e.target.value)}
                        placeholder="Pesquisar conversa ou contato"
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "11px 12px 11px 36px",
                          borderRadius: 9,
                          border: "1px solid #393939",
                          outline: "none",
                          background: "#202020",
                          color: "#f5f5f5",
                          font: "inherit",
                          fontSize: 13,
                        }}
                      />
                    </div>
                  </div>

                  {/* CONTROLES DE IA */}
                  <div
                    style={{
                      padding: "0 12px 12px",
                      borderBottom: "1px solid #292929",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiControls((previous) => !previous);
                        if (agents.length === 0) loadAgents();
                      }}
                      style={{
                        width: "100%",
                        padding: "11px 12px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        border: "1px solid #594078",
                        borderRadius: 9,
                        background: "#241a32",
                        color: "#d8bdff",
                        cursor: "pointer",
                        fontWeight: 700,
                      }}
                    >
                      <span>✧ Atendimento por IA</span>
                      <span>{showAiControls ? "⌃" : "⌄"}</span>
                    </button>

                    {showAiControls && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: 12,
                          background: "#17131f",
                          border: "1px solid #393044",
                          borderRadius: 9,
                        }}
                      >
                        <label
                          style={{
                            display: "block",
                            color: "#c8bdd6",
                            fontSize: 12,
                            marginBottom: 7,
                          }}
                        >
                          Agente responsável
                        </label>

                        <select
                          value={aiAgentId}
                          onChange={(e) => setAiAgentId(e.target.value)}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: 10,
                            borderRadius: 7,
                            border: "1px solid #514264",
                            background: "#201c29",
                            color: "#fff",
                            marginBottom: 10,
                          }}
                        >
                          <option value="">Selecione um agente ativo</option>
                          {activeAgents.map((agent) => (
                            <option key={agent.id} value={agent.id}>
                              {agent.name}
                            </option>
                          ))}
                        </select>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 7,
                          }}
                        >
                          <button
                            type="button"
                            disabled={
                              aiBulkLoading ||
                              !aiAgentId ||
                              conversations.length === 0
                            }
                            onClick={enableAIForAll}
                            style={{
                              padding: "9px 7px",
                              border: 0,
                              borderRadius: 7,
                              background: "#246b43",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: 11,
                              fontWeight: 700,
                              opacity:
                                aiBulkLoading ||
                                !aiAgentId ||
                                conversations.length === 0
                                  ? 0.5
                                  : 1,
                            }}
                          >
                            {aiBulkLoading ? "Aguarde..." : "Ativar em todas"}
                          </button>

                          <button
                            type="button"
                            disabled={
                              aiBulkLoading || conversations.length === 0
                            }
                            onClick={disableAIForAll}
                            style={{
                              padding: "9px 7px",
                              border: 0,
                              borderRadius: 7,
                              background: "#713443",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: 11,
                              fontWeight: 700,
                              opacity:
                                aiBulkLoading || conversations.length === 0
                                  ? 0.5
                                  : 1,
                            }}
                          >
                            Desativar todas
                          </button>

                          <button
                            type="button"
                            disabled={
                              aiBulkLoading ||
                              !aiAgentId ||
                              selectedConversationIds.length === 0
                            }
                            onClick={enableAIForSelected}
                            style={{
                              padding: "9px 7px",
                              border: 0,
                              borderRadius: 7,
                              background: "#49306c",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: 11,
                              fontWeight: 700,
                              opacity:
                                aiBulkLoading ||
                                !aiAgentId ||
                                selectedConversationIds.length === 0
                                  ? 0.5
                                  : 1,
                            }}
                          >
                            Ativar selecionadas
                          </button>

                          <button
                            type="button"
                            disabled={
                              aiBulkLoading ||
                              selectedConversationIds.length === 0
                            }
                            onClick={disableAIForSelected}
                            style={{
                              padding: "9px 7px",
                              border: 0,
                              borderRadius: 7,
                              background: "#713443",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: 11,
                              fontWeight: 700,
                              opacity:
                                aiBulkLoading ||
                                selectedConversationIds.length === 0
                                  ? 0.5
                                  : 1,
                            }}
                          >
                            Desativar selecionadas
                          </button>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: 10,
                            color: "#aaa",
                            fontSize: 11,
                          }}
                        >
                          <span>
                            {selectedConversationIds.length} selecionada(s)
                          </span>
                          <button
                            type="button"
                            onClick={toggleSelectAllVisible}
                            style={{
                              border: 0,
                              background: "transparent",
                              color: "#c4a2ff",
                              cursor: "pointer",
                              fontSize: 11,
                            }}
                          >
                            {allVisibleSelected
                              ? "Desmarcar visíveis"
                              : "Selecionar visíveis"}
                          </button>
                        </div>

                        {aiControlError && (
                          <p
                            style={{
                              color: "#ff8585",
                              fontSize: 11,
                              margin: "9px 0 0",
                            }}
                          >
                            {aiControlError}
                          </p>
                        )}

                        {activeAgents.length === 0 && (
                          <p
                            style={{
                              color: "#fbbf24",
                              fontSize: 11,
                              lineHeight: 1.5,
                              margin: "9px 0 0",
                            }}
                          >
                            Nenhum agente ativo. Crie ou ative um agente na
                            área Agentes de IA.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ROLAGEM INDEPENDENTE DA LISTA */}
                  <div
                    style={{
                      overflowY: "auto",
                      overflowX: "hidden",
                      flex: 1,
                      minHeight: 0,
                      overscrollBehavior: "contain",
                    }}
                  >
                    {conversationsLoading ? (
                      <p style={{ color: "#999", padding: 18 }}>
                        Carregando conversas...
                      </p>
                    ) : conversationsError ? (
                      <p style={{ color: "#ff8585", padding: 18 }}>
                        {conversationsError}
                      </p>
                    ) : filteredConversations.length === 0 ? (
                      <div
                        style={{
                          padding: 22,
                          color: "#858585",
                          fontSize: 13,
                        }}
                      >
                        Nenhuma conversa encontrada.
                      </div>
                    ) : (
                      filteredConversations.map((conversation) => {
                        const selected =
                          String(selectedConversation?.id) ===
                          String(conversation.id);

                        const unreadCount = selected
                          ? 0
                          : getUnreadCount(conversation);

                        const aiEnabled =
                          Number(conversation.ai_enabled) === 1 ||
                          conversation.ai_enabled === true;

                        const checked = selectedConversationIds.includes(
                          String(conversation.id)
                        );

                        const initials = (
                          conversation.contact_name || "C"
                        )
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join("")
                          .toUpperCase();

                        return (
                          <div
                            key={conversation.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              borderBottom: "1px solid #252525",
                              background: selected ? "#202c30" : "transparent",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleConversationSelection(conversation.id)
                              }
                              title="Selecionar conversa para controle da IA"
                              style={{
                                margin: "0 0 0 11px",
                                accentColor: "#8b5cf6",
                                cursor: "pointer",
                              }}
                            />

                            <button
                              type="button"
                              onClick={() => openConversation(conversation)}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                display: "flex",
                                alignItems: "center",
                                gap: 12,
                                padding: "13px 12px",
                                textAlign: "left",
                                border: 0,
                                borderLeft: selected
                                  ? "3px solid #8b5cf6"
                                  : "3px solid transparent",
                                background: "transparent",
                                color: "#f4f4f5",
                                cursor: "pointer",
                              }}
                            >
                              <span
                                style={{
                                  width: 46,
                                  height: 46,
                                  flex: "0 0 46px",
                                  borderRadius: "50%",
                                  display: "grid",
                                  placeItems: "center",
                                  background:
                                    "linear-gradient(145deg,#8b5cf6,#512b91)",
                                  color: "#fff",
                                  fontWeight: 700,
                                }}
                              >
                                {initials}
                              </span>

                              <span style={{ minWidth: 0, flex: 1 }}>
                                <span
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: 8,
                                    alignItems: "center",
                                  }}
                                >
                                  <strong
                                    style={{
                                      fontSize: 14,
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {conversation.contact_name || "Contato"}
                                  </strong>

                                  <small
                                    style={{
                                      color: "#82909b",
                                      fontSize: 10,
                                      flex: "0 0 auto",
                                    }}
                                  >
                                    {conversation.updated_at
                                      ? new Date(
                                          conversation.updated_at.replace(
                                            " ",
                                            "T"
                                          ) + "Z"
                                        ).toLocaleDateString("pt-BR", {
                                          day: "2-digit",
                                          month: "2-digit",
                                        })
                                      : ""}
                                  </small>
                                </span>

                                <span
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 8,
                                    marginTop: 5,
                                  }}
                                >
                                  <span
                                    style={{
                                      color: "#8795a3",
                                      fontSize: 12,
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {conversation.contact_phone ||
                                      "Sem telefone cadastrado"}
                                  </span>

                                  {unreadCount > 0 && (
                                    <span
                                      title={`${unreadCount} mensagem(ns) não lida(s)`}
                                      style={{
                                        flex: "0 0 auto",
                                        minWidth: 20,
                                        height: 20,
                                        padding: "0 6px",
                                        boxSizing: "border-box",
                                        borderRadius: 20,
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        background: "#8b5cf6",
                                        color: "#fff",
                                        fontSize: 11,
                                        fontWeight: 800,
                                      }}
                                    >
                                      {unreadCount > 99 ? "99+" : unreadCount}
                                    </span>
                                  )}
                                </span>

                                <span
                                  style={{
                                    display: "flex",
                                    gap: 7,
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    marginTop: 5,
                                  }}
                                >
                                  {aiEnabled && (
                                    <small
                                      style={{
                                        color: "#86efac",
                                        fontSize: 10,
                                        fontWeight: 700,
                                      }}
                                    >
                                      ✧ IA ATIVA
                                    </small>
                                  )}

                                  {isConversationClosed(conversation) && (
                                    <small
                                      style={{
                                        color: "#fbbf24",
                                        fontSize: 10,
                                      }}
                                    >
                                      Conversa encerrada
                                    </small>
                                  )}
                                </span>
                              </span>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div
                    style={{
                      flex: "0 0 auto",
                      padding: 12,
                      borderTop: "1px solid #292929",
                      color: "#858585",
                      fontSize: 11,
                    }}
                  >
                    {filteredConversations.length} conversa(s) exibida(s)
                    {" · "}
                    {conversations.length} no sistema
                  </div>
                </aside>

                {/* CONVERSA ABERTA */}
                <div
                  style={{
                    minWidth: 0,
                    minHeight: 0,
                    display: "flex",
                    flexDirection: "column",
                    background: "#292622",
                  }}
                >
                  {selectedConversation ? (
                    <>
                      <header
                        style={{
                          minHeight: 62,
                          flex: "0 0 auto",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "10px 18px",
                          background: "#111111",
                          borderBottom: "1px solid #303030",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            minWidth: 0,
                          }}
                        >
                          <span
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: "50%",
                              display: "grid",
                              placeItems: "center",
                              background: "#3b3b3b",
                              color: "#fff",
                              fontWeight: 700,
                            }}
                          >
                            {(selectedConversation.contact_name || "C")
                              .slice(0, 1)
                              .toUpperCase()}
                          </span>

                          <span style={{ minWidth: 0 }}>
                            <strong
                              style={{
                                display: "block",
                                color: "#f5f5f5",
                                fontSize: 15,
                              }}
                            >
                              {selectedConversation.contact_name ||
                                "Conversa"}
                            </strong>

                            <small
                              style={{
                                color: "#8b9aaa",
                                fontSize: 11,
                              }}
                            >
                              {selectedConversation.contact_phone ||
                                "Contato do CRM"}
                            </small>

                            {isConversationClosed(selectedConversation) && (
                              <small
                                style={{
                                  display: "block",
                                  color: "#fbbf24",
                                  fontSize: 10,
                                  marginTop: 3,
                                }}
                              >
                                Conversa encerrada
                              </small>
                            )}

                            {(Number(selectedConversation.ai_enabled) === 1 ||
                              selectedConversation.ai_enabled === true) && (
                              <small
                                style={{
                                  display: "block",
                                  color: "#86efac",
                                  fontSize: 10,
                                  marginTop: 3,
                                }}
                              >
                                ✧ Atendimento por IA ativo
                                {selectedConversation.ai_agent_name
                                  ? ` · ${selectedConversation.ai_agent_name}`
                                  : ""}
                              </small>
                            )}
                          </span>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                            flexWrap: "wrap",
                            justifyContent: "flex-end",
                          }}
                        >
                          <button
                            type="button"
                            onClick={toggleSelectedConversationAI}
                            disabled={aiBulkLoading}
                            style={{
                              padding: "8px 11px",
                              borderRadius: 7,
                              border: "1px solid #594078",
                              background:
                                Number(selectedConversation.ai_enabled) === 1 ||
                                selectedConversation.ai_enabled === true
                                  ? "#263d30"
                                  : "#241a32",
                              color:
                                Number(selectedConversation.ai_enabled) === 1 ||
                                selectedConversation.ai_enabled === true
                                  ? "#86efac"
                                  : "#d8bdff",
                              cursor: "pointer",
                              fontSize: 11,
                              fontWeight: 700,
                            }}
                          >
                            {Number(selectedConversation.ai_enabled) === 1 ||
                            selectedConversation.ai_enabled === true
                              ? "Desativar IA"
                              : "Ativar IA"}
                          </button>

                          <button
                            type="button"
                            title="Atualizar mensagens"
                            onClick={() =>
                              loadMessages(selectedConversation.id)
                            }
                            style={{
                              background: "transparent",
                              border: 0,
                              color: "#9ca3af",
                              fontSize: 19,
                              cursor: "pointer",
                            }}
                          >
                            ↻
                          </button>

                          <button
                            type="button"
                            title="Atualizar conversas"
                            onClick={loadConversations}
                            style={{
                              background: "transparent",
                              border: 0,
                              color: "#9ca3af",
                              fontSize: 19,
                              cursor: "pointer",
                            }}
                          >
                            ⋮
                          </button>
                        </div>
                      </header>

                      {/* ROLAGEM INDEPENDENTE DO HISTÓRICO */}
                      <div
                        style={{
                          flex: 1,
                          minHeight: 0,
                          overflowY: "auto",
                          overflowX: "hidden",
                          overscrollBehavior: "contain",
                          padding: "26px clamp(16px, 6vw, 70px)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 9,
                        }}
                      >
                        <div
                          style={{
                            alignSelf: "center",
                            marginBottom: 8,
                          }}
                        >
                          <span
                            style={{
                              background: "#171717",
                              color: "#9ca3af",
                              borderRadius: 18,
                              padding: "6px 13px",
                              fontSize: 10,
                              fontWeight: 700,
                              letterSpacing: ".04em",
                            }}
                          >
                            HISTÓRICO DA CONVERSA
                          </span>
                        </div>

                        {messagesLoading ? (
                          <p
                            style={{
                              color: "#aaa",
                              textAlign: "center",
                            }}
                          >
                            Carregando mensagens...
                          </p>
                        ) : messages.length === 0 ? (
                          <div
                            style={{
                              textAlign: "center",
                              color: "#a8a29e",
                              margin: "auto",
                            }}
                          >
                            <div
                              style={{
                                fontSize: 34,
                                marginBottom: 8,
                              }}
                            >
                              ☏
                            </div>

                            <strong style={{ color: "#e7e5e4" }}>
                              Conversa iniciada
                            </strong>

                            <p style={{ fontSize: 13 }}>
                              Envie a primeira mensagem para registrar o
                              atendimento.
                            </p>
                          </div>
                        ) : (
                          messages.map((message) => {
                            const outgoing =
                              message.sender === "agent" ||
                              message.sender === "assistant" ||
                              message.sender === "me" ||
                              message.sender === "user";

                            return (
                              <div
                                key={message.id}
                                style={{
                                  display: "flex",
                                  justifyContent: outgoing
                                    ? "flex-end"
                                    : "flex-start",
                                }}
                              >
                                <div
                                  style={{
                                    maxWidth: "min(78%, 620px)",
                                    padding: "10px 13px",
                                    borderRadius: outgoing
                                      ? "13px 13px 3px 13px"
                                      : "13px 13px 13px 3px",
                                    background: outgoing
                                      ? "#49306c"
                                      : "#171717",
                                    color: "#f5f5f4",
                                    fontSize: 13,
                                    lineHeight: 1.5,
                                    overflowWrap: "anywhere",
                                    boxShadow:
                                      "0 1px 2px rgba(0,0,0,.15)",
                                  }}
                                >
                                  {message.content}

                                  <small
                                    style={{
                                      display: "block",
                                      textAlign: "right",
                                      color: "#aaa2b5",
                                      fontSize: 9,
                                      marginTop: 4,
                                    }}
                                  >
                                    {message.created_at
                                      ? new Date(
                                          message.created_at.replace(
                                            " ",
                                            "T"
                                          ) + "Z"
                                        ).toLocaleTimeString("pt-BR", {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })
                                      : ""}
                                  </small>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* CAMPO DE ENVIO DISPONÍVEL TAMBÉM NAS ENCERRADAS */}
                      <div
                        style={{
                          flex: "0 0 auto",
                          background: "#111111",
                          borderTop: "1px solid #393939",
                        }}
                      >
                        {messageSendError && (
                          <p
                            style={{
                              color: "#ff8585",
                              fontSize: 12,
                              margin: "10px 16px 0",
                            }}
                          >
                            {messageSendError}
                          </p>
                        )}

                        <form
                          onSubmit={sendInboxMessage}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            padding: "14px 16px",
                            width: "100%",
                            boxSizing: "border-box",
                          }}
                        >
                          <input
                            value={messageInput}
                            onChange={(e) => {
                              setMessageInput(e.target.value);
                              if (messageSendError) {
                                setMessageSendError("");
                              }
                            }}
                            placeholder="Digite sua mensagem..."
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: 46,
                              padding: "0 16px",
                              borderRadius: 25,
                              border: "1px solid #514264",
                              outline: "none",
                              background: "#202020",
                              color: "#fff",
                              font: "inherit",
                              fontSize: 14,
                            }}
                          />

                          <button
                            type="submit"
                            disabled={
                              sendingMessage || !messageInput.trim()
                            }
                            style={{
                              width: 48,
                              height: 48,
                              minWidth: 48,
                              border: "none",
                              borderRadius: "50%",
                              background: sendingMessage
                                ? "#51465f"
                                : "linear-gradient(135deg,#8b5cf6,#652db4)",
                              color: "#fff",
                              cursor: sendingMessage ? "wait" : "pointer",
                              fontSize: 21,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              visibility: "visible",
                              opacity: 1,
                            }}
                            title="Enviar mensagem"
                          >
                            {sendingMessage ? "…" : "➤"}
                          </button>
                        </form>
                      </div>
                    </>
                  ) : (
                    <div
                      style={{
                        flex: 1,
                        minHeight: 0,
                        display: "grid",
                        placeItems: "center",
                        padding: 30,
                        textAlign: "center",
                        color: "#a8a29e",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 48,
                            marginBottom: 12,
                          }}
                        >
                          ✉
                        </div>

                        <h2
                          style={{
                            color: "#f5f5f5",
                            margin: "0 0 8px",
                          }}
                        >
                          Sua central de atendimento
                        </h2>

                        <p
                          style={{
                            fontSize: 13,
                            maxWidth: 360,
                            lineHeight: 1.6,
                          }}
                        >
                          Selecione uma conversa à esquerda ou inicie um
                          novo atendimento.
                        </p>

                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            justifyContent: "center",
                            flexWrap: "wrap",
                            marginTop: 18,
                          }}
                        >
                          <select
                            value={newConversationContact}
                            onChange={(e) =>
                              setNewConversationContact(e.target.value)
                            }
                            style={{
                              minWidth: 190,
                              padding: 11,
                              borderRadius: 8,
                              border: "1px solid #4b3b60",
                              background: "#171717",
                              color: "#eee",
                            }}
                          >
                            <option value="">Escolha um contato</option>

                            {contacts.map((contact) => (
                              <option key={contact.id} value={contact.id}>
                                {contact.name}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={
                              !newConversationContact ||
                              creatingConversation
                            }
                            onClick={createConversation}
                            style={{
                              padding: "11px 16px",
                              border: 0,
                              borderRadius: 8,
                              background: "#7541b8",
                              color: "#fff",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {creatingConversation
                              ? "Criando..."
                              : "+ Nova conversa"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : active === "Contatos" ? (
            <section className="module-page">
              <div className="eyebrow">GESTÃO COMERCIAL</div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "15px",
                }}
              >
                <div>
                  <h1>Contatos</h1>
                  <p className="module-description">
                    Gerencie seus clientes e informações comerciais.
                  </p>
                </div>

                <button className="back-button" onClick={openNewContact}>
                  + Novo contato
                </button>
              </div>

              <div
                className="panel"
                style={{ marginTop: "25px", padding: "20px" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "15px",
                    flexWrap: "wrap",
                    alignItems: "center",
                    marginBottom: "20px",
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0 }}>Sua base de clientes</h2>
                    <p className="module-description">
                      {contacts.length} contato(s) cadastrado(s)
                    </p>
                  </div>

                  <input
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    placeholder="Pesquisar nome, telefone ou empresa..."
                    style={{
                      flex: 1,
                      minWidth: "220px",
                      maxWidth: "380px",
                      padding: "12px",
                      background: "#201c29",
                      border: "1px solid #40334f",
                      borderRadius: "9px",
                      color: "#fff",
                      font: "inherit",
                    }}
                  />
                </div>

                {contactsError && (
                  <p style={{ color: "#ff7777" }}>{contactsError}</p>
                )}

                {contactsLoading ? (
                  <div className="empty-state">
                    <strong>Carregando contatos...</strong>
                  </div>
                ) : filteredContacts.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">♙</div>
                    <strong>
                      {contactSearch
                        ? "Nenhum contato encontrado"
                        : "Nenhum contato cadastrado"}
                    </strong>
                    <span>
                      {contactSearch
                        ? "Tente pesquisar por outro termo."
                        : "Clique em Novo contato para cadastrar seu primeiro cliente."}
                    </span>
                  </div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        textAlign: "left",
                        minWidth: "650px",
                      }}
                    >
                      <thead>
                        <tr style={{ color: "#a99bbd", fontSize: "12px" }}>
                          {[
                            "NOME",
                            "TELEFONE",
                            "E-MAIL",
                            "EMPRESA",
                            "AÇÕES",
                          ].map((heading) => (
                            <th
                              key={heading}
                              style={{
                                padding: "13px 10px",
                                borderBottom: "1px solid #30283d",
                              }}
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {filteredContacts.map((contact) => (
                          <tr key={contact.id}>
                            <td
                              style={{
                                padding: "15px 10px",
                                color: "#fff",
                              }}
                            >
                              <strong>{contact.name}</strong>
                            </td>

                            <td
                              style={{
                                padding: "15px 10px",
                                color: "#c8bdd6",
                              }}
                            >
                              {contact.phone || "—"}
                            </td>

                            <td
                              style={{
                                padding: "15px 10px",
                                color: "#c8bdd6",
                              }}
                            >
                              {contact.email || "—"}
                            </td>

                            <td
                              style={{
                                padding: "15px 10px",
                                color: "#c8bdd6",
                              }}
                            >
                              {contact.company || "—"}
                            </td>

                            <td style={{ padding: "15px 10px" }}>
                              <div style={{ display: "flex", gap: "8px" }}>
                                <button
                                  type="button"
                                  onClick={() => openEditContact(contact)}
                                  style={{
                                    background: "#302044",
                                    color: "#c9a7ff",
                                    border: "1px solid #593b7e",
                                    borderRadius: "7px",
                                    padding: "7px 10px",
                                    cursor: "pointer",
                                  }}
                                >
                                  Editar
                                </button>

                                <button
                                  type="button"
                                  onClick={() => deleteContact(contact)}
                                  style={{
                                    background: "#351b25",
                                    color: "#ff9292",
                                    border: "1px solid #713443",
                                    borderRadius: "7px",
                                    padding: "7px 10px",
                                    cursor: "pointer",
                                  }}
                                >
                                  Excluir
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {contactModal && (
                <div
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setContactModal(false);
                    }
                  }}
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 1000,
                    background: "rgba(0,0,0,0.75)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "20px",
                  }}
                >
                  <form
                    onSubmit={saveContact}
                    style={{
                      width: "100%",
                      maxWidth: "500px",
                      maxHeight: "90vh",
                      overflowY: "auto",
                      background: "#15121d",
                      border: "1px solid #40334f",
                      borderRadius: "15px",
                      padding: "24px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "20px",
                      }}
                    >
                      <h2 style={{ margin: 0, color: "#fff" }}>
                        {editingContact ? "Editar contato" : "Novo contato"}
                      </h2>

                      <button
                        type="button"
                        onClick={() => setContactModal(false)}
                        style={{
                          background: "transparent",
                          color: "#fff",
                          border: "none",
                          fontSize: "25px",
                          cursor: "pointer",
                        }}
                      >
                        ×
                      </button>
                    </div>

                    {[
                      ["name", "Nome *", "Nome completo"],
                      ["phone", "Telefone", "5511999999999"],
                      ["email", "E-mail", "cliente@email.com"],
                      ["company", "Empresa", "Nome da empresa"],
                    ].map(([field, label, placeholder]) => (
                      <label
                        key={field}
                        style={{
                          display: "block",
                          color: "#c8bdd6",
                          fontSize: "13px",
                        }}
                      >
                        {label}
                        <input
                          value={contactForm[field]}
                          onChange={(e) =>
                            setContactForm((p) => ({
                              ...p,
                              [field]: e.target.value,
                            }))
                          }
                          placeholder={placeholder}
                          required={field === "name"}
                          style={{
                            display: "block",
                            width: "100%",
                            boxSizing: "border-box",
                            marginTop: "7px",
                            padding: "12px",
                            background: "#201c29",
                            border: "1px solid #40334f",
                            borderRadius: "8px",
                            color: "#fff",
                            font: "inherit",
                          }}
                        />
                      </label>
                    ))}

                    <label
                      style={{
                        display: "block",
                        color: "#c8bdd6",
                        fontSize: "13px",
                        marginBottom: "18px",
                      }}
                    >
                      Observações
                      <textarea
                        rows={3}
                        value={contactForm.notes}
                        onChange={(e) =>
                          setContactForm((p) => ({
                            ...p,
                            notes: e.target.value,
                          }))
                        }
                        placeholder="Informações adicionais sobre o cliente..."
                        style={{
                          display: "block",
                          width: "100%",
                          boxSizing: "border-box",
                          marginTop: "7px",
                          padding: "12px",
                          background: "#201c29",
                          border: "1px solid #40334f",
                          borderRadius: "8px",
                          color: "#fff",
                          font: "inherit",
                          resize: "vertical",
                        }}
                      />
                    </label>

                    {contactsError && (
                      <p style={{ color: "#ff7777", fontSize: "13px" }}>
                        {contactsError}
                      </p>
                    )}

                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={() => setContactModal(false)}
                        style={{
                          flex: 1,
                          padding: "12px",
                          borderRadius: "8px",
                          border: "1px solid #40334f",
                          background: "#201c29",
                          color: "#fff",
                          cursor: "pointer",
                        }}
                      >
                        Cancelar
                      </button>

                      <button
                        type="submit"
                        disabled={savingContact}
                        style={{
                          flex: 1,
                          padding: "12px",
                          borderRadius: "8px",
                          border: "none",
                          background: "#782bff",
                          color: "#fff",
                          fontWeight: "bold",
                          cursor: "pointer",
                          opacity: savingContact ? 0.6 : 1,
                        }}
                      >
                        {savingContact
                          ? "Salvando..."
                          : editingContact
                            ? "Salvar alterações"
                            : "Cadastrar contato"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </section>
          ) : active === "Agentes de IA" ? (
            <section className="module-page">
              <div className="eyebrow">INTELIGÊNCIA ARTIFICIAL</div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "15px",
                }}
              >
                <div>
                  <h1>Agentes de IA</h1>
                  <p className="module-description">
                    Crie, configure e teste seus agentes inteligentes.
                  </p>
                </div>

                <button className="back-button" onClick={openNewAgent}>
                  + Criar agente
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginTop: "20px",
                }}
              >
                <div className="panel" style={{ padding: "18px", flex: 1 }}>
                  <span style={{ color: "#aaa" }}>Total de agentes</span>
                  <h2 style={{ fontSize: "28px", margin: "8px 0" }}>
                    {agents.length}
                  </h2>
                </div>

                <div className="panel" style={{ padding: "18px", flex: 1 }}>
                  <span style={{ color: "#aaa" }}>Agentes ativos</span>
                  <h2
                    style={{
                      fontSize: "28px",
                      margin: "8px 0",
                      color: "#4ade80",
                    }}
                  >
                    {activeAgents.length}
                  </h2>
                </div>

                <div className="panel" style={{ padding: "18px", flex: 1 }}>
                  <span style={{ color: "#aaa" }}>Modelo padrão</span>
                  <h2 style={{ fontSize: "19px", margin: "8px 0" }}>
                    Qwen 3.5 4B
                  </h2>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginTop: "18px",
                }}
              >
                <button
                  type="button"
                  onClick={loadAgents}
                  className="back-button"
                  disabled={agentsLoading}
                >
                  {agentsLoading ? "Atualizando..." : "↻ Atualizar agentes"}
                </button>
              </div>

              {agentsError && (
                <div
                  style={{
                    color: "#ff8585",
                    background: "#351b25",
                    border: "1px solid #713443",
                    borderRadius: "9px",
                    padding: "12px",
                    marginTop: "15px",
                  }}
                >
                  {agentsError}
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: "15px",
                  marginTop: "22px",
                }}
              >
                {agentsLoading ? (
                  <div className="panel" style={{ padding: "25px" }}>
                    Carregando agentes...
                  </div>
                ) : agents.length === 0 ? (
                  <div
                    className="panel"
                    style={{
                      padding: "35px",
                      textAlign: "center",
                      gridColumn: "1 / -1",
                    }}
                  >
                    <div style={{ fontSize: "38px" }}>✧</div>
                    <h2>Nenhum agente criado</h2>
                    <p className="module-description">
                      Crie seu primeiro agente para começar.
                    </p>
                    <button
                      className="back-button"
                      onClick={openNewAgent}
                    >
                      + Criar primeiro agente
                    </button>
                  </div>
                ) : (
                  agents.map((agent) => {
                    const activeAgent = isAgentActive(agent);

                    return (
                      <article
                        key={agent.id}
                        className="panel"
                        style={{
                          padding: "20px",
                          border:
                            String(selectedAgent?.id) ===
                            String(agent.id)
                              ? "1px solid #914dff"
                              : "1px solid #30283d",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                          }}
                        >
                          <div
                            style={{
                              width: "48px",
                              height: "48px",
                              borderRadius: "13px",
                              display: "grid",
                              placeItems: "center",
                              fontSize: "25px",
                              background: "#302044",
                            }}
                          >
                            {agent.avatar || "🤖"}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <h3 style={{ margin: 0 }}>{agent.name}</h3>
                            <span
                              style={{
                                color: activeAgent ? "#4ade80" : "#aaa",
                                fontSize: "12px",
                              }}
                            >
                              ● {activeAgent ? "Ativo" : "Desativado"}
                            </span>
                          </div>
                        </div>

                        <p
                          style={{
                            color: "#aaa",
                            fontSize: "13px",
                            minHeight: "38px",
                            marginTop: "15px",
                          }}
                        >
                          {agent.description || "Sem descrição cadastrada."}
                        </p>

                        <p style={{ color: "#b99aff", fontSize: "12px" }}>
                          Modelo: {agent.model || "qwen3.5:4b"}
                        </p>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "7px",
                            marginTop: "15px",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAgent(agent);
                              setAgentChatMessages([]);
                              setAgentChatInput("");
                            }}
                            style={{
                              flex: 1,
                              padding: "9px",
                              background: "#302044",
                              color: "#d6baff",
                              border: "1px solid #593b7e",
                              borderRadius: "7px",
                              cursor: "pointer",
                            }}
                          >
                            Testar
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditAgent(agent)}
                            style={{
                              flex: 1,
                              padding: "9px",
                              background: "#201c29",
                              color: "#fff",
                              border: "1px solid #40334f",
                              borderRadius: "7px",
                              cursor: "pointer",
                            }}
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleAgent(agent)}
                            style={{
                              padding: "9px",
                              background: activeAgent ? "#352a1b" : "#163322",
                              color: activeAgent ? "#facc15" : "#4ade80",
                              border: "1px solid #51412b",
                              borderRadius: "7px",
                              cursor: "pointer",
                            }}
                          >
                            {activeAgent ? "Desativar" : "Ativar"}
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteAgent(agent)}
                            style={{
                              padding: "9px",
                              background: "#351b25",
                              color: "#ff9292",
                              border: "1px solid #713443",
                              borderRadius: "7px",
                              cursor: "pointer",
                            }}
                          >
                            Excluir
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              {/* TESTE DO AGENTE */}
              {selectedAgent && (
                <div
                  className="panel"
                  style={{ padding: "20px", marginTop: "25px" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <h2 style={{ margin: 0 }}>
                        Testar: {selectedAgent.name}
                      </h2>
                      <p className="module-description">
                        Conversa de teste com as configurações deste agente.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAgent(null);
                        setAgentChatMessages([]);
                      }}
                      style={{
                        background: "transparent",
                        color: "#aaa",
                        border: "none",
                        fontSize: "23px",
                        cursor: "pointer",
                      }}
                    >
                      ×
                    </button>
                  </div>

                  <div
                    style={{
                      background: "#0b0a10",
                      borderRadius: "10px",
                      padding: "15px",
                      minHeight: "180px",
                      maxHeight: "350px",
                      overflowY: "auto",
                      marginTop: "15px",
                    }}
                  >
                    {agentChatMessages.length === 0 ? (
                      <p style={{ color: "#aaa" }}>
                        Envie uma mensagem para testar este agente.
                      </p>
                    ) : (
                      agentChatMessages.map((message, index) => (
                        <div
                          key={index}
                          style={{
                            display: "flex",
                            justifyContent:
                              message.role === "user"
                                ? "flex-end"
                                : "flex-start",
                            marginBottom: "12px",
                          }}
                        >
                          <div
                            style={{
                              maxWidth: "85%",
                              padding: "12px",
                              borderRadius: "10px",
                              background:
                                message.role === "user"
                                  ? "#5422a5"
                                  : "#211b2c",
                              color: "#fff",
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                            }}
                          >
                            <strong
                              style={{
                                display: "block",
                                fontSize: "10px",
                                marginBottom: "5px",
                                opacity: 0.7,
                              }}
                            >
                              {message.role === "user"
                                ? "VOCÊ"
                                : selectedAgent.name}
                            </strong>
                            {message.content}
                          </div>
                        </div>
                      ))
                    )}

                    {agentChatLoading && (
                      <p style={{ color: "#b99aff" }}>
                        {selectedAgent.name} está respondendo...
                      </p>
                    )}
                  </div>

                  <form
                    onSubmit={sendAgentTest}
                    style={{
                      display: "flex",
                      gap: "10px",
                      marginTop: "12px",
                    }}
                  >
                    <input
                      value={agentChatInput}
                      onChange={(e) => setAgentChatInput(e.target.value)}
                      placeholder="Digite uma mensagem para testar..."
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: "12px",
                        borderRadius: "8px",
                        background: "#201c29",
                        border: "1px solid #40334f",
                        color: "#fff",
                      }}
                    />

                    <button
                      type="submit"
                      className="back-button"
                      disabled={
                        agentChatLoading || !agentChatInput.trim()
                      }
                    >
                      {agentChatLoading ? "Aguarde..." : "Enviar"}
                    </button>
                  </form>
                </div>
              )}

              {/* FORMULÁRIO DO AGENTE */}
              {agentModal && (
                <div
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setAgentModal(false);
                    }
                  }}
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 1000,
                    background: "rgba(0,0,0,0.85)",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    padding: "15px",
                  }}
                >
                  <form
                    onSubmit={saveAgent}
                    style={{
                      width: "100%",
                      maxWidth: "850px",
                      maxHeight: "92vh",
                      overflowY: "auto",
                      padding: "25px",
                      borderRadius: "16px",
                      border: "1px solid #40334f",
                      background: "#15121d",
                      color: "#fff",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "8px",
                      }}
                    >
                      <div>
                        <h2 style={{ margin: 0 }}>
                          {editingAgent ? "Editar agente" : "Criar agente"}
                        </h2>
                        <p style={{ color: "#a99bbd", fontSize: "13px" }}>
                          Configure a empresa, o comportamento e o
                          atendimento.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setAgentModal(false)}
                        style={{
                          background: "transparent",
                          color: "#fff",
                          border: "none",
                          fontSize: "26px",
                          cursor: "pointer",
                        }}
                      >
                        ×
                      </button>
                    </div>

                    {/* ABAS */}
                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        borderBottom: "1px solid #30283d",
                        paddingBottom: "15px",
                        marginBottom: "22px",
                      }}
                    >
                      {[
                        ["empresa", "▣ Empresa"],
                        ["agente", "✧ Agente"],
                        ["conhecimento", "▤ Conhecimento"],
                        ["atendimento", "◉ Atendimento"],
                        ["ativacao", "✓ Ativação"],
                      ].map(([tab, label]) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setAgentTab(tab)}
                          style={{
                            padding: "10px 13px",
                            borderRadius: "8px",
                            border:
                              agentTab === tab
                                ? "1px solid #914dff"
                                : "1px solid #40334f",
                            background:
                              agentTab === tab ? "#302044" : "#201c29",
                            color: agentTab === tab ? "#d6baff" : "#aaa",
                            cursor: "pointer",
                            fontWeight:
                              agentTab === tab ? "bold" : "normal",
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div style={{ minHeight: "340px" }}>
                      {agentTab === "empresa" && (
                        <>
                          <h3>Informações da empresa</h3>
                          <p style={{ color: "#a99bbd", fontSize: "13px" }}>
                            Dados que o agente deverá conhecer sobre o
                            negócio.
                          </p>

                          <AgentField
                            label="Nome da empresa"
                            field="company_name"
                            placeholder="Ex: Zenthor Veyron"
                            form={agentForm}
                            setForm={setAgentForm}
                          />

                          <AgentField
                            label="Nicho de atuação"
                            field="business_niche"
                            placeholder="Ex: Criação de sites e automações"
                            form={agentForm}
                            setForm={setAgentForm}
                          />

                          <AgentField
                            label="Descrição da empresa"
                            field="business_description"
                            placeholder="Descreva os serviços, diferenciais e público atendido..."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={5}
                          />
                        </>
                      )}

                      {agentTab === "agente" && (
                        <>
                          <h3>Identidade do agente</h3>
                          <p style={{ color: "#a99bbd", fontSize: "13px" }}>
                            Defina como o agente se apresenta e se comunica.
                          </p>

                          <AgentField
                            label="Nome do agente"
                            field="name"
                            placeholder="Ex: Assistente Comercial"
                            form={agentForm}
                            setForm={setAgentForm}
                            required
                          />

                          <AgentField
                            label="Descrição"
                            field="description"
                            placeholder="Qual é a função deste agente?"
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                          />

                          <AgentField
                            label="Avatar / Emoji"
                            field="avatar"
                            placeholder="🤖"
                            form={agentForm}
                            setForm={setAgentForm}
                          />

                          <AgentField
                            label="Personalidade"
                            field="personality"
                            placeholder="Ex: Atencioso, consultivo e especialista em vendas..."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={3}
                          />

                          <label style={fieldLabelStyle}>
                            Tom de comunicação
                            <select
                              value={agentForm.tone}
                              onChange={(e) =>
                                setAgentForm((p) => ({
                                  ...p,
                                  tone: e.target.value,
                                }))
                              }
                              style={fieldInputStyle}
                            >
                              <option value="profissional">
                                Profissional
                              </option>
                              <option value="amigável">Amigável</option>
                              <option value="formal">Formal</option>
                              <option value="persuasivo">Persuasivo</option>
                              <option value="descontraído">
                                Descontraído
                              </option>
                            </select>
                          </label>

                          <label style={fieldLabelStyle}>
                            Provedor de inteligência artificial
                            <select
                              value={agentForm.provider || "ollama"}
                              onChange={(e) =>
                                setAgentForm((p) => ({
                                  ...p,
                                  provider: e.target.value,
                                  model:
                                    e.target.value === "ollama"
                                      ? p.model || "qwen3.5:4b"
                                      : e.target.value === "openai"
                                        ? p.model || "gpt-4o-mini"
                                        : e.target.value === "claude"
                                          ? p.model || "claude-3-5-haiku-latest"
                                          : e.target.value === "gemini"
                                            ? p.model || "gemini-2.0-flash"
                                            : p.model || "",
                                }))
                              }
                              style={fieldInputStyle}
                            >
                              <option value="ollama">Ollama (local)</option>
                              <option value="openai">OpenAI</option>
                              <option value="claude">Claude (Anthropic)</option>
                              <option value="gemini">Google Gemini</option>
                              <option value="webhook">Webhook personalizado</option>
                            </select>
                          </label>

                          <AgentField
                            label="Modelo do provedor selecionado"
                            field="model"
                            placeholder={
                              agentForm.provider === "openai"
                                ? "gpt-4o-mini"
                                : agentForm.provider === "claude"
                                  ? "claude-3-5-haiku-latest"
                                  : agentForm.provider === "gemini"
                                    ? "gemini-2.0-flash"
                                    : agentForm.provider === "webhook"
                                      ? "Nome/identificador esperado pelo webhook"
                                      : "qwen3.5:4b"
                            }
                            form={agentForm}
                            setForm={setAgentForm}
                          />

                          <label style={fieldLabelStyle}>
                            Temperatura: {agentForm.temperature}
                            <input
                              type="range"
                              min="0"
                              max="2"
                              step="0.1"
                              value={agentForm.temperature}
                              onChange={(e) =>
                                setAgentForm((p) => ({
                                  ...p,
                                  temperature: Number(e.target.value),
                                }))
                              }
                              style={{
                                display: "block",
                                width: "100%",
                                marginTop: "10px",
                              }}
                            />
                          </label>

                          <label style={fieldLabelStyle}>
                            Atraso deste agente (segundos)
                            <input
                              type="number"
                              min="0"
                              max="30"
                              step="1"
                              value={agentForm.response_delay ?? ""}
                              placeholder={`Padrão global: ${settings.ai_response_delay ?? 3}s`}
                              onChange={(e) => setAgentForm((p) => ({ ...p, response_delay: e.target.value === "" ? null : Math.min(30, Math.max(0, Number(e.target.value) || 0)) }))}
                              style={fieldInputStyle}
                            />
                          </label>

                          <label style={fieldLabelStyle}>
                            Tamanho das respostas
                            <select
                              value={agentForm.response_length || "global"}
                              onChange={(e) => setAgentForm((p) => ({ ...p, response_length: e.target.value }))}
                              style={fieldInputStyle}
                            >
                              <option value="global">Usar padrão global</option>
                              <option value="curta">Curta</option>
                              <option value="equilibrada">Equilibrada</option>
                              <option value="detalhada">Detalhada</option>
                              <option value="personalizada">Personalizada</option>
                            </select>
                          </label>
                        </>
                      )}

                      {agentTab === "conhecimento" && (
                        <>
                          <h3>Inteligência e conhecimento</h3>
                          <p style={{ color: "#a99bbd", fontSize: "13px" }}>
                            Ensine ao agente como trabalhar e quais
                            informações utilizar.
                          </p>

                          <AgentField
                            label="Instruções principais"
                            field="system_prompt"
                            placeholder="Explique detalhadamente como o agente deve agir..."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={6}
                          />

                          <AgentField
                            label="Regras de atendimento"
                            field="rules"
                            placeholder="Ex: Nunca inventar preços. Sempre confirmar informações..."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={5}
                          />

                          <AgentField
                            label="Base de conhecimento"
                            field="knowledge_base"
                            placeholder="Produtos, serviços, preços, perguntas frequentes..."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={6}
                          />
                        </>
                      )}

                      {agentTab === "atendimento" && (
                        <>
                          <h3>Configuração do atendimento</h3>
                          <p style={{ color: "#a99bbd", fontSize: "13px" }}>
                            Configure horários e mensagens do atendimento.
                            A conexão da conta WhatsApp é feita no módulo
                            próprio do sistema.
                          </p>

                          <AgentField
                            label="Horário de atendimento"
                            field="business_hours"
                            placeholder="Ex: Segunda a sexta, das 09h às 18h."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={2}
                          />

                          <AgentField
                            label="Mensagem de boas-vindas"
                            field="welcome_message"
                            placeholder="Olá! Seja bem-vindo. Como posso ajudar?"
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={3}
                          />

                          <AgentField
                            label="Mensagem de ausência"
                            field="absence_message"
                            placeholder="No momento estamos fora do horário de atendimento..."
                            form={agentForm}
                            setForm={setAgentForm}
                            textarea
                            rows={3}
                          />
                        </>
                      )}

                      {agentTab === "ativacao" && (
                        <>
                          <h3>Ativação do agente</h3>
                          <p style={{ color: "#a99bbd", fontSize: "13px" }}>
                            Controle se este agente está disponível para ser
                            selecionado no atendimento da Caixa de entrada.
                          </p>

                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "12px",
                              padding: "18px",
                              background: "#201c29",
                              border: "1px solid #40334f",
                              borderRadius: "10px",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(agentForm.is_active)}
                              onChange={(e) =>
                                setAgentForm((p) => ({
                                  ...p,
                                  is_active: e.target.checked,
                                }))
                              }
                            />

                            <span>
                              <strong>Ativar agente após salvar</strong>
                              <span
                                style={{
                                  display: "block",
                                  color: "#aaa",
                                  fontSize: "12px",
                                  marginTop: "4px",
                                }}
                              >
                                {agentForm.is_active
                                  ? "O agente ficará disponível para atendimento."
                                  : "O agente ficará desativado e não poderá ser selecionado."}
                              </span>
                            </span>
                          </label>

                          <div
                            style={{
                              padding: "15px",
                              marginTop: "18px",
                              background: "#201c29",
                              borderRadius: "10px",
                              color: "#c8bdd6",
                              fontSize: "13px",
                              lineHeight: 1.6,
                            }}
                          >
                            <strong style={{ color: "#fff" }}>
                              Como funciona
                            </strong>
                            <p>
                              A ativação do atendimento automático é
                              controlada na Caixa de entrada. Você escolhe
                              quais conversas receberão respostas deste agente.
                            </p>
                          </div>
                        </>
                      )}
                    </div>

                    {agentsError && (
                      <p style={{ color: "#ff8585", fontSize: "13px" }}>
                        {agentsError}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                        marginTop: "22px",
                        paddingTop: "18px",
                        borderTop: "1px solid #30283d",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setAgentModal(false)}
                        style={{
                          flex: 1,
                          padding: "13px",
                          borderRadius: "8px",
                          border: "1px solid #40334f",
                          background: "#201c29",
                          color: "#fff",
                          cursor: "pointer",
                        }}
                      >
                        Cancelar
                      </button>

                      <button
                        type="submit"
                        disabled={savingAgent}
                        className="back-button"
                        style={{ flex: 1 }}
                      >
                        {savingAgent
                          ? "Salvando..."
                          : editingAgent
                            ? "Salvar alterações"
                            : "Criar agente"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </section>
          ) : active === "Integrações" ? (
            renderIntegrationsContent()
          ) : active === "WhatsApp" ? (
            <WhatsAppModule />
          ) : (
            <section className="module-page">
              <div className="eyebrow">ZENTHOR WHATSAPP OS</div>
              <h1>{active}</h1>
              <p className="module-description">
                Esta área faz parte da estrutura da plataforma e será
                implementada nas próximas etapas.
              </p>

              <div className="panel module-placeholder">
                <div className="empty-icon">✧</div>
                <h2>Área preparada para desenvolvimento</h2>
                <p>
                  Vamos implementar esta funcionalidade e conectar seus dados
                  reais durante as próximas etapas.
                </p>
                <button
                  className="back-button"
                  onClick={() => setActive("Dashboard")}
                >
                  Voltar ao dashboard
                </button>
              </div>
            </section>
          )}

          <footer className="footer">
            <span>ZENTHOR WHATSAPP OS</span>
            <span>Desenvolvido para Zenthor Veyron</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;