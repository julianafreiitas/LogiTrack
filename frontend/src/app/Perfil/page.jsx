"use client";

import { useEffect, useState } from "react";
import { IdCard, Mail, MapPin, Pencil, Phone, Save, ShieldCheck, Truck, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import Aside from "../components/aside";
import DeliveryBanner from "../components/DeliveryBanner";
import { chamarApi, useMotoristaSession } from "../lib/identificacao";
import "../Dash/pageDash.css";
import "./perfil.css";

const CAMPOS_PESSOAIS = [
  { id: "nome", label: "Nome completo", icon: UserRound },
  { id: "email", label: "E-mail", icon: Mail },
  { id: "telefone", label: "Telefone", icon: Phone },
  { id: "cpf", label: "CPF", icon: IdCard },
];

const CAMPOS_PROFISSIONAIS = [
  { id: "matricula", label: "Matrícula", icon: IdCard },
  { id: "cidade", label: "Cidade base", icon: MapPin },
  { id: "veiculo", label: "Veículo", icon: Truck },
  { id: "cnh", label: "CNH", icon: ShieldCheck },
  { id: "categoria", label: "Categoria da CNH", icon: ShieldCheck },
];

export default function Perfil() {
  const router = useRouter();
  const sessao = useMotoristaSession();
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [modoEdicao, setModoEdicao] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (sessao.pronto && !sessao.id) router.replace("/login");
  }, [sessao.pronto, sessao.id, router]);

  useEffect(() => {
    if (!sessao.id) return;
    let cancelado = false;
    chamarApi("/portal/motorista/perfil")
      .then((perfil) => { if (!cancelado) setDados({ ...perfil, matricula: `MOT-${String(perfil.id).padStart(5, "0")}` }); })
      .catch((falha) => { if (!cancelado) setErro(falha.message); })
      .finally(() => { if (!cancelado) setCarregando(false); });
    return () => { cancelado = true; };
  }, [sessao.id]);

  const iniciais = (dados?.nome || sessao.atual?.nome || "")
    .trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]?.toUpperCase()).join("");

  function atualizarCampo(event) {
    const { name, value } = event.target;
    setDados((atual) => ({ ...atual, [name]: value }));
    setErro("");
  }

  async function salvar(event) {
    event.preventDefault();
    setSalvando(true);
    setErro("");
    try {
      const perfil = await chamarApi("/portal/motorista/perfil", {
        method: "PUT",
        body: JSON.stringify(dados),
      });
      setDados({ ...perfil, matricula: `MOT-${String(perfil.id).padStart(5, "0")}` });
      setModoEdicao(false);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setSalvando(false);
    }
  }

  function descartar() {
    setCarregando(true);
    setErro("");
    setModoEdicao(false);
    chamarApi("/portal/motorista/perfil")
      .then((perfil) => setDados({ ...perfil, matricula: `MOT-${String(perfil.id).padStart(5, "0")}` }))
      .catch((falha) => setErro(falha.message))
      .finally(() => setCarregando(false));
  }

  function renderCampos(campos) {
    return campos.map(({ id, label, icon: Icon }) => (
      <label className="profile-field" key={id} htmlFor={`profile-${id}`}>
        <span>{label}</span>
        <div className="profile-input-wrap">
          <Icon size={18} aria-hidden="true" />
          <input
            id={`profile-${id}`}
            name={id}
            type={id === "email" ? "email" : id === "telefone" ? "tel" : "text"}
            value={id === "categoria" ? String(dados?.[id] ?? "").split(",").map((item) => item.trim()).join(", ") : (dados?.[id] ?? "")}
            placeholder="Não informado"
            readOnly={!modoEdicao || id === "matricula" || id === "categoria"}
            onChange={atualizarCampo}
            required={modoEdicao && ["nome", "email", "telefone", "cidade", "veiculo"].includes(id)}
          />
        </div>
      </label>
    ));
  }

  return (
    <div className="dash-container profile-page-shell">
      <Aside variant="employee" />
      <main className="profile-page">
        <header className="profile-topbar">
          <div className="profile-breadcrumb">ÁREA DO MOTORISTA <span>/</span> PERFIL</div>
          <div className="profile-top-user"><span>{iniciais || "--"}</span><strong>{dados?.nome || sessao.atual?.nome || "Motorista"}</strong></div>
        </header>

        <DeliveryBanner title="Meu Perfil" subtitle="Consulte suas informações pessoais e profissionais." icon={UserRound} />
        {erro && <p className="aviso-erro" role="alert">{erro}</p>}

        <section className="profile-content" aria-label="Perfil do motorista">
          <article className="profile-summary-card">
            <div className="profile-large-avatar">{iniciais || "--"}</div>
            <span className="profile-online"><i /> {dados?.situacao === "Ativo" ? "Motorista ativo" : "Perfil do motorista"}</span>
            <h2>{dados?.nome || (carregando ? "Carregando..." : "Motorista")}</h2>
            <p className="profile-role">Motorista LogiTrack</p>
            <div className="profile-summary-divider" />
            <div className="profile-summary-row"><Mail size={17} /><span>{dados?.email || "E-mail não informado"}</span></div>
            <div className="profile-summary-row"><Phone size={17} /><span>{dados?.telefone || "Telefone não informado"}</span></div>
            <div className="profile-summary-row"><MapPin size={17} /><span>{dados?.cidade || "Cidade base não informada"}</span></div>
            <div className="profile-summary-row"><Truck size={17} /><span>{dados?.veiculo || "Veículo não informado"}</span></div>
            <div className="profile-summary-row"><IdCard size={17} /><span>Matrícula: {dados?.matricula || "—"}</span></div>
          </article>

          <div className="profile-form-card">
            <div className="profile-form-heading">
              <div>
                <p className="profile-section-kicker">MINHA CONTA</p>
                <h2>Informações do perfil</h2>
                <p>{carregando ? "Carregando seus dados..." : "Dados registrados no cadastro de motoristas."}</p>
              </div>
              <div className="profile-heading-actions">
                {!carregando && dados && !modoEdicao && <button className="profile-save-button" type="button" onClick={() => setModoEdicao(true)}><Pencil size={16} /> Editar</button>}
              </div>
            </div>
            <form onSubmit={salvar}>
              <div className="profile-fields-section">
                <h3>Dados pessoais</h3>
                <div className="profile-fields-grid">{renderCampos(CAMPOS_PESSOAIS)}</div>
              </div>
              <div className="profile-fields-section professional">
                <h3>Informações profissionais</h3>
                <div className="profile-fields-grid">{renderCampos(CAMPOS_PROFISSIONAIS)}</div>
              </div>
              <div className="profile-form-footer">
                <p>{modoEdicao ? "A matrícula é gerenciada pelo sistema." : "Você pode editar e salvar seus dados neste perfil."}</p>
                {modoEdicao && <div>
                  <button className="profile-cancel-button" type="button" onClick={descartar} disabled={salvando}><X size={16} /> Cancelar</button>
                  <button className="profile-save-button" type="submit" disabled={salvando}>{salvando ? "Salvando..." : <><Save size={16} /> Salvar alterações</>}</button>
                </div>}
              </div>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
