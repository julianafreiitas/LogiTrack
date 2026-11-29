"use client";

import "./header.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";


export default function Header({ searchPlaceholder = "Buscar entrega ou destino...", onSearchChange, showSearch = true }) {
const [admin, setAdmin] = useState(null);

useEffect(() => {
    try {
        const salvo = window.localStorage.getItem("logitrack:admin");
        if (salvo) setAdmin(JSON.parse(salvo));
    } catch {
        setAdmin(null);
    }
}, []);

const nomeAdmin = admin?.nome?.trim();
const iniciais = nomeAdmin
    ? nomeAdmin.split(/\s+/).slice(0, 2).map((parte) => parte[0]).join("").toUpperCase()
    : "LT";

return(
    <header className={`topbar ${showSearch ? "" : "topbar-no-search"}`}>
    {showSearch && <label className="search-box">
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input type="search" placeholder={searchPlaceholder} aria-label={searchPlaceholder} onChange={onSearchChange} />
    </label>}
    <div className="account">
        <div><strong>{nomeAdmin || "Equipe de operações"}</strong><span>Visão geral</span></div>
        <div className="avatar" aria-label={`Perfil ${iniciais}`}>{iniciais}</div>
    </div>
</header>

)
}
