"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { desenhar } from "@/lib/animacoesTema";
import { chaveDaAbertura, temaDoMes, textosDoTema, TemaId } from "@/lib/datasComemorativas";

const CHAVE_ARMAZENAMENTO = "louvor:aberturaTema";
const DURACAO_S = 5.2; // tempo da animação antes de sumir
const DURACAO_REDUZIDA_S = 2.8; // sem movimento: só a mensagem, por menos tempo
const SAIDA_MS = 900; // tempo do esmaecer no final

/**
 * Abertura animada das datas comemorativas (Natal, Ano Novo, Páscoa, Férias, Independência,
 * Dia das Crianças e Proclamação da República). Aparece ao abrir a aba Escala, no mês da data,
 * e toca uma vez por mês em cada aparelho. Tocar na tela (ou em "Pular") encerra na hora.
 * `agora` existe só para testes.
 */
export function AberturaTematica({ agora }: { agora?: Date }) {
  const [tema, setTema] = useState<TemaId | null>(null);
  const [ano, setAno] = useState(new Date().getFullYear());
  const [saindo, setSaindo] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const timers = useRef<number[]>([]);

  // decide, ao abrir, se toca hoje (e já marca como "tocou" neste mês)
  useEffect(() => {
    const data = agora ?? new Date();
    const t = temaDoMes(data);
    if (!t) return;
    const chave = chaveDaAbertura(data, t);
    try {
      if (window.localStorage.getItem(CHAVE_ARMAZENAMENTO) === chave) return;
      window.localStorage.setItem(CHAVE_ARMAZENAMENTO, chave);
    } catch {
      /* sem armazenamento (modo privado): toca, mas pode repetir na próxima abertura */
    }
    setAno(data.getFullYear());
    setTema(t);
  }, [agora]);

  const encerrar = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setSaindo(true);
    timers.current.push(window.setTimeout(() => setTema(null), SAIDA_MS));
  }, []);

  // anima o canvas e agenda o fim
  useEffect(() => {
    if (!tema) return;
    const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    timers.current.push(window.setTimeout(encerrar, (reduzido ? DURACAO_REDUZIDA_S : DURACAO_S) * 1000));
    if (reduzido) return; // quem pediu menos movimento vê só a mensagem

    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    let escala = 1;

    function ajustar() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      // telas grandes (computador) desenham maior, para a animação não parecer miúda
      escala = Math.min(1.5, Math.max(0.85, Math.min(w, h) / 400));
      cv!.width = w * dpr;
      cv!.height = h * dpr;
      ctx!.setTransform(dpr * escala, 0, 0, dpr * escala, 0, 0);
    }
    ajustar();
    window.addEventListener("resize", ajustar);

    const inicio = performance.now();
    function quadro(agoraMs: number) {
      const t = (agoraMs - inicio) / 1000;
      ctx!.clearRect(0, 0, w / escala, h / escala);
      desenhar(tema as TemaId, ctx!, t, w / escala, h / escala);
      if (t < DURACAO_S + 1) raf = requestAnimationFrame(quadro);
    }
    raf = requestAnimationFrame(quadro);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", ajustar);
    };
  }, [tema, encerrar]);

  // ao sair da tela, cancela tudo o que estiver pendente
  useEffect(() => {
    const lista = timers;
    return () => lista.current.forEach((id) => window.clearTimeout(id));
  }, []);

  if (!tema) return null;
  const m = textosDoTema(tema, ano);

  return (
    <div
      onClick={encerrar}
      className={`no-print fixed inset-0 z-50 grid cursor-pointer place-items-center transition-opacity ${
        saindo ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{
        background: `linear-gradient(160deg, ${m.fundo[0]}, ${m.fundo[1]})`,
        color: m.texto,
        transitionDuration: `${SAIDA_MS}ms`,
      }}
      data-testid="abertura-tematica"
    >
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      <div role="status" className="abertura-legenda relative px-6 text-center">
        <div className="text-7xl leading-none" aria-hidden="true">
          {m.emoji}
        </div>
        <h2 className="mt-2 text-3xl font-bold leading-tight">{m.titulo}</h2>
        <p className="mt-1 opacity-90">{m.subtitulo}</p>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          encerrar();
        }}
        className="absolute right-4 rounded-full bg-black/30 px-4 py-2 text-sm font-semibold text-white backdrop-blur"
        style={{ top: "max(1rem, env(safe-area-inset-top))" }}
      >
        Pular
      </button>
    </div>
  );
}
