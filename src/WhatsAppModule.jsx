
import { useCallback, useEffect, useState } from "react";

const API = "/local-api/api/whatsapp";

export default function WhatsAppModule() {
  const [status, setStatus] = useState({
    state: "disconnected",
    connected: false,
    qr: null,
    user: null,
    lastError: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch(`${API}/status`);
      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || "Erro ao consultar WhatsApp.");
      }

      setStatus((current) => ({ ...current, ...data }));
      setError(data.lastError || "");
    } catch (err) {
      setError(err.message || "Erro de comunicação com o servidor.");
    }
  }, []);

  useEffect(() => {
    loadStatus();

    const timer = window.setInterval(loadStatus, 2000);

    return () => window.clearInterval(timer);
  }, [loadStatus]);

  async function connectWhatsApp() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || "Não foi possível iniciar.");
      }

      setStatus((current) => ({ ...current, ...data }));
      await loadStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function disconnectWhatsApp() {
    if (!window.confirm("Deseja desconectar o WhatsApp?")) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.error || "Erro ao desconectar.");
      }

      await loadStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const connected =
    Boolean(status.connected) || status.state === "connected";

  const qr = typeof status.qr === "string" ? status.qr : null;

  const userLabel =
    status.user?.name ||
    status.user?.pushName ||
    status.user?.id ||
    "";

  const button = {
    border: "none",
    borderRadius: 10,
    padding: "13px 20px",
    color: "#fff",
    background: "linear-gradient(100deg,#702cff,#9b5cff)",
    fontWeight: 700,
    cursor: "pointer",
  };

  return (
    <section className="module-page">
      <div className="eyebrow">ZENTHOR WHATSAPP OS</div>

      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 15,
        flexWrap: "wrap"
      }}>
        <div>
          <h1>WhatsApp</h1>
          <p className="module-description">
            Gerencie sua conexão do WhatsApp dentro do Zenthor OS.
          </p>
        </div>

        <span style={{
          padding: "9px 15px",
          borderRadius: 30,
          background: connected ? "#123d2b" : "#49351b",
          color: connected ? "#86efac" : "#fcd34d",
          fontWeight: 700
        }}>
          {connected ? "● Conectado" : "● Desconectado"}
        </span>
      </div>

      <div style={{
        marginTop: 25,
        padding: 25,
        maxWidth: 850,
        borderRadius: 18,
        border: "1px solid rgba(160,120,255,.25)",
        background: "#17131f",
        color: "#fff"
      }}>

        {connected ? (
          <>
            <h2>WhatsApp conectado!</h2>

            <p style={{ color: "#bbb" }}>
              {userLabel ? `Conta: ${userLabel}` : "Conexão estabelecida."}
            </p>

            <button
              style={{ ...button, background: "#8f2638" }}
              onClick={disconnectWhatsApp}
              disabled={loading}
            >
              {loading ? "Aguarde..." : "Desconectar WhatsApp"}
            </button>
          </>
        ) : qr ? (
          <div style={{
            display: "flex",
            gap: 25,
            flexWrap: "wrap",
            alignItems: "center"
          }}>
            <div style={{
              background: "#fff",
              padding: 12,
              borderRadius: 12,
              width: 250,
              height: 250
            }}>
              <img
                src={qr}
                alt="QR Code do WhatsApp"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain"
                }}
              />
            </div>

            <div style={{ flex: "1 1 250px" }}>
              <h2>Leia o QR Code</h2>

              <ol style={{ color: "#ccc", lineHeight: 2 }}>
                <li>Abra o WhatsApp no celular.</li>
                <li>Entre em Aparelhos conectados.</li>
                <li>Toque em Conectar aparelho.</li>
                <li>Leia o QR Code exibido nesta tela.</li>
              </ol>
            </div>
          </div>
        ) : (
          <>
            <h2>Conecte seu WhatsApp</h2>

            <p style={{ color: "#bbb", lineHeight: 1.7 }}>
              Clique abaixo para iniciar a conexão.
              O QR Code será exibido automaticamente aqui.
              Você não precisa usar o PowerShell para gerar o código.
            </p>

            <button
              style={button}
              onClick={connectWhatsApp}
              disabled={loading}
            >
              {loading ? "Iniciando conexão..." : "Conectar WhatsApp"}
            </button>

            {status.state === "connecting" && (
              <p style={{ color: "#c4b5fd" }}>
                Aguardando geração do QR Code...
              </p>
            )}
          </>
        )}

        {(error || status.lastError) && (
          <p style={{
            marginTop: 20,
            padding: 12,
            borderRadius: 8,
            color: "#fca5a5",
            background: "#451d28"
          }}>
            {error || status.lastError}
          </p>
        )}

        <div style={{
          marginTop: 22,
          paddingTop: 15,
          borderTop: "1px solid #39313f"
        }}>
          <span style={{ color: "#aaa", fontSize: 12 }}>
            Estado: {status.state}
          </span>

          <button
            onClick={loadStatus}
            disabled={loading}
            style={{
              ...button,
              marginLeft: 15,
              padding: "8px 12px",
              background: "#342b40"
            }}
          >
            Atualizar status
          </button>
        </div>
      </div>

      <p style={{
        color: "#888",
        fontSize: 12,
        marginTop: 15,
        maxWidth: 850
      }}>
        A integração utiliza Baileys, uma biblioteca não oficial.
        Sessões podem ser encerradas ou sofrer alterações conforme
        o funcionamento do WhatsApp.
      </p>
    </section>
  );
}
