"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

const TAMANHOS = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-10 w-10 text-sm",
} as const;

/** Foto do integrante; sem foto (ou se ela não carregar), mostra as iniciais. `vazio` = vaga sem ninguém. */
export function AvatarIntegrante({
  nome,
  foto,
  tamanho = "sm",
  vazio,
}: {
  nome: string;
  foto?: string;
  tamanho?: keyof typeof TAMANHOS;
  vazio?: boolean;
}) {
  const [falhou, setFalhou] = useState(false);
  const base = `${TAMANHOS[tamanho]} shrink-0 rounded-full flex items-center justify-center`;

  if (vazio) {
    return (
      <span className={`${base} bg-[hsl(var(--border))]/60`}>
        <UserRound className={tamanho === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"} />
      </span>
    );
  }
  if (foto && !falhou) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={foto}
        alt=""
        loading="lazy"
        onError={() => setFalhou(true)}
        className={`${base} object-cover bg-[hsl(var(--border))]`}
      />
    );
  }
  return (
    <span className={`${base} bg-[hsl(var(--primary))]/15 font-semibold text-[hsl(var(--primary))]`}>
      {iniciais(nome)}
    </span>
  );
}
