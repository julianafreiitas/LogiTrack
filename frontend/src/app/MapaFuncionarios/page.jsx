"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Check, Clock3, MapPin, Navigation, Package, PackageX, UserRound, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import Aside from "../components/aside";
import DeliveryBanner from "../components/DeliveryBanner";
import { chamarApi, registrarCancelamentoNotificado, useMotoristaSession } from "../lib/identificacao";
import "../Dash/pageDash.css";
import "./mapa.css";
import "../MinhasEntregas/cancelamento.css";

const TrackingMap = dynamic(() => import("./TrackingMap"), {
  ssr: false,
  loading: () => <div className="tracking-map-loading">Carregando mapa...</div>,
});

const ROTULO_STATUS = { "Em Rota": "Em rota", "Saiu para Entrega": "Saiu para entrega", "A Caminho": "Saiu para entrega", Pendente: "Entrega pendente", Entregue: "Entrega concluída", Cancelado: "Entrega cancelada" };

function MapaFuncionariosConteudo() {
  const searchParams = useSearchParams();
  const codigoSolicitado = searchParams.get("codigo") || "";
  const motorista = useMotoristaSession();
  const [dados, setDados] = useState({ origem: null, entregas: [] });
  const [selecionadaId, setSelecionadaId] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [codigoRota, setCodigoRota] = useState("");
  const [avisoCancelamento, setAvisoCancelamento] = useState(null);

  useEffect(() => { if (motorista.pronto && !motorista.id) window.location.replace("/login"); }, [motorista.pronto, motorista.id]);

  const carregar = useCallback(async (idMotorista, codigoPreferido) => {
    try {
      const filtroCodigo = codigoPreferido ? `?codigo=${encodeURIComponent(codigoPreferido)}` : "";
      const resposta = await chamarApi(`/portal/motorista/${idMotorista}/mapa${filtroCodigo}`);
      setDados(resposta);
      setErro("");
      const entregaSolicitada = codigoPreferido
        ? resposta.entregas.find((entrega) => entrega.codigo === codigoPreferido)
        : null;
      setSelecionadaId(entregaSolicitada?.id ?? null);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!motorista.id) return;
    // "Ver rota" na tela Minhas Entregas manda ?codigo=... para abrir já nessa entrega
    const codigo = codigoSolicitado;
    setCodigoRota(codigo || "");
    if (!codigo) {
      setDados({ origem: null, entregas: [] });
      setSelecionadaId(null);
      setErro("");
      setCarregando(false);
      return;
    }
    setCarregando(true);
    carregar(motorista.id, codigo);
  }, [motorista.id, carregar, codigoSolicitado]);

  useEffect(() => {
    if (!motorista.id || !codigoRota) return undefined;
    let ativo = true;
    const atualizar = async () => {
      try {
        const dados = await chamarApi(`/portal/motorista/${motorista.id}/entregas?status=Cancelado&limite=50`);
        const cancelada = dados.itens.find((entrega) => entrega.codigo === codigoRota);
        if (ativo && cancelada) {
          setCodigoRota("");
          setDados({ origem: null, entregas: [] });
          setSelecionadaId(null);
          if (registrarCancelamentoNotificado(motorista.id, cancelada.codigo)) setAvisoCancelamento(cancelada);
          return;
        }
        if (ativo) await carregar(motorista.id, codigoRota);
      } catch {
        // Tenta novamente no prÃ³ximo ciclo sem fechar o mapa.
      }
    };
    const intervalo = window.setInterval(atualizar, 10000);
    return () => { ativo = false; window.clearInterval(intervalo); };
  }, [motorista.id, codigoRota, carregar]);

  const selecionada = dados.entregas.find((entrega) => entrega.id === selecionadaId) ?? null;

  async function mudarStatus(novoStatus) {
    if (!selecionada) return;
    setSalvando(true);
    try {
      await chamarApi(`/portal/motorista/${motorista.id}/entregas/${encodeURIComponent(selecionada.codigo)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: novoStatus }),
      });
      await carregar(motorista.id, selecionada.codigo);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setSalvando(false);
    }
  }

  const nome = motorista.atual?.nome ?? "Motorista";

  return (
    <div className="dash-container container_mapa">
      <Aside variant="employee" />
      <main className="delivery-map-page">
      <header className="map-topbar">
        <div className="map-topbar-actions">
          <div className="map-user-profile">
            <div className="map-user-avatar">{motorista.atual?.iniciais ?? "--"}</div>
            <div className="map-profile-name"><strong>{nome}</strong></div>
          </div>
        </div>
      </header>

      <DeliveryBanner
        title="Mapa de Entregas"
        subtitle="Visualize suas entregas e acompanhe sua rota em tempo real."
        icon={MapPin}
      />
      {(erro || motorista.erro) && <p className="aviso-erro" role="alert">{erro || motorista.erro}</p>}

      {codigoRota && selecionada && <section className="delivery-map-layout" aria-label="Acompanhamento de entrega">
        <div className="delivery-map-canvas">
          <div className="map-compass" aria-label="Norte">N<span>▲</span></div>
          {dados.origem && (
            <TrackingMap
              layer="satelite"
              origem={dados.origem}
              entregas={dados.entregas}
              selecionadaId={selecionadaId}
              onSelecionar={setSelecionadaId}
            />
          )}
        </div>

        <aside className="delivery-detail-card" aria-label="Detalhes da entrega">
          {selecionada ? (
            <>
              <div className="delivery-card-heading">
                <div className={`delivery-status-pill ${selecionada.status === "Entregue" ? "is-done" : ""}`}>
                  <Package size={18} /> {ROTULO_STATUS[selecionada.status]}
                </div>
                <h2>{selecionada.codigo}</h2>
              </div>

              <div className="delivery-card-information">
                <p className="delivery-section-label">Informações da entrega</p>
                <div className="delivery-detail-row">
                  <MapPin size={21} fill="currentColor" />
                  <p><strong>{selecionada.ruaNumero}</strong><span>{selecionada.localidade}</span></p>
                </div>
                <div className="delivery-detail-row">
                  <UserRound size={21} />
                  <p><span>Cliente</span><strong>{selecionada.cliente}</strong></p>
                </div>
                {selecionada.coleta && <div className="delivery-detail-row"><MapPin size={21} /><p><span>Ponto de coleta</span><strong>{selecionada.coleta}</strong></p></div>}
                {(selecionada.servico || selecionada.tamanho || selecionada.pesoKg != null) && <div className="delivery-detail-row"><Package size={21} /><p><span>Pacote</span><strong>{selecionada.servico || "Entrega"} · {selecionada.tamanho || "Tamanho não informado"}{selecionada.pesoKg != null ? ` · ${selecionada.pesoKg} kg` : ""}</strong></p></div>}
                {selecionada.valorFrete != null && <div className="delivery-detail-row"><Package size={21} /><p><span>Frete</span><strong>{Number(selecionada.valorFrete).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong></p></div>}
              </div>

              <div className="delivery-eta-section">
                <p className="delivery-section-label">Previsão de entrega</p>
                <div className="delivery-eta">
                  <Clock3 size={25} />
                  <p><strong>{selecionada.previsaoHora}</strong></p>
                </div>
              </div>

              <div className="delivery-detail-actions">
                <button type="button" className="detail-route-button" onClick={() => window.dispatchEvent(new Event("tracking-map-focus"))}>
                  <Navigation size={14} fill="currentColor" /> Ver rota
                </button>
                {selecionada.status === "Entregue" ? (
                  <span className="md-complete-label"><Check size={15} /> Entrega concluída</span>
                ) : selecionada.status === "Saiu para Entrega" || selecionada.status === "A Caminho" ? (
                  <button type="button" className="detail-confirm-button" disabled={salvando} onClick={() => mudarStatus("Entregue")}>
                    <Check size={15} /> Marcar como entregue
                  </button>
                ) : selecionada.status === "Em Rota" ? (
                  <button type="button" className="detail-confirm-button" disabled={salvando} onClick={() => mudarStatus("Saiu para Entrega")}>
                    <Navigation size={15} /> Saiu para entrega
                  </button>
                ) : (
                  <span className="md-empty">Aguardando início em Minhas Entregas</span>
                )}
              </div>

              {dados.entregas.length > 1 && (
                <div className="delivery-stops">
                  <p className="delivery-section-label">Suas paradas de hoje</p>
                  {dados.entregas.map((entrega) => (
                    <button
                      key={entrega.id}
                      type="button"
                      className={`delivery-stop ${entrega.id === selecionadaId ? "active" : ""}`}
                      onClick={() => setSelecionadaId(entrega.id)}
                    >
                      <strong>{entrega.codigo}</strong>
                      <span>{entrega.previsaoHora} · {ROTULO_STATUS[entrega.status] || entrega.status}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="delivery-card-heading">
              <h2>{carregando ? "Carregando..." : "Sem entregas para mostrar"}</h2>
              {!carregando && <p className="delivery-section-label">Você não tem entregas abertas nem concluídas hoje.</p>}
            </div>
          )}
        </aside>
      </section>}
      </main>
      {avisoCancelamento && (
        <div className="driver-cancel-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setAvisoCancelamento(null); }}>
          <section className="driver-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="map-driver-cancel-title">
            <button type="button" className="driver-cancel-close" aria-label="Fechar aviso" onClick={() => setAvisoCancelamento(null)}><X size={19} /></button>
            <span className="driver-cancel-icon"><PackageX size={25} /></span>
            <h2 id="map-driver-cancel-title">Pedido cancelado</h2>
            <p>O pedido <strong>{avisoCancelamento.codigo}</strong> foi cancelado pelo cliente.</p>
            <button type="button" className="driver-cancel-confirm" onClick={() => setAvisoCancelamento(null)}>Entendi</button>
          </section>
        </div>
      )}
    </div>
  );
}

export default function MapaFuncionarios() {
  return (
    <Suspense fallback={null}>
      <MapaFuncionariosConteudo />
    </Suspense>
  );
}
