"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Dices,
  RotateCcw,
  Copy,
  Save,
  FileDown,
  Sparkles,
  Check,
  AlertTriangle,
  Plus,
  Trash2,
  ShieldCheck,
  Clock,
  X,
  Send,
  Lock,
  Undo2,
  Undo,
  CloudOff,
  Info,
  ChevronDown,
  ChevronUp,
  GripVertical,
  MessageCircle,
} from "lucide-react";
import { Button } from "./ui/Button";
import { Card, CardContent } from "./ui/Card";
import { AvatarIntegrante } from "./AvatarIntegrante";
import { SeletorIntegrante } from "./SeletorIntegrante";
import { nomeParaExibir } from "@/lib/nomeIntegrante";
import { Input } from "./ui/Input";
import {
  ConfiguracaoEscala,
  Escalacao,
  EscalaSalva,
  Instrumento,
  Integrante,
  PayloadEscala,
  RascunhoAtual,
  STATUS_LABEL,
} from "@/lib/types";
import {
  calcularEstatisticas,
  criarCultoExtra,
  gerarEscala,
  gerarOutraEscala,
  ItemEscalado,
  RelatorioGeracao,
  unificarItens,
  validarEscala,
} from "@/lib/scheduleGenerator";
import {
  gerarTextoWhatsApp,
  gerarTextoWhatsAppDia,
  linkCompartilharWhatsApp,
  MESES,
  nomeDiaSemana,
} from "@/lib/whatsapp";
import { KEYS, uid, usePersistedState } from "@/lib/storage";
import { moverItem, ordenarFuncoes } from "@/lib/ordemFuncoes";
import {
  assinarPreferenciasRemotas,
  carregarOrdemFuncoesRemota,
  salvarOrdemFuncoesRemota,
} from "@/lib/preferenciasRemoto";
import {
  atualizarEscalaRemota,
  criarEscalaRemota,
  EscalaRemota,
  ErroEscalaRemota,
} from "@/lib/escalasRemoto";
import { useAuth } from "@/lib/useAuth";

/** Cor suave por grupo de função (vocal x instrumento), sem depender de nenhum campo novo no cadastro. */
function corDaFuncao(nomeInstrumento: string): string {
  const n = nomeInstrumento.toLowerCase();
  const ehVoz = n.includes("voz") || n.includes("vocal") || n.includes("backing");
  return ehVoz ? "bg-emerald-50 dark:bg-emerald-500/10" : "bg-sky-50 dark:bg-sky-500/10";
}

interface Props {
  integrantes: Integrante[];
  instrumentos: Instrumento[];
  config: ConfiguracaoEscala;
  setConfig: (fn: (prev: ConfiguracaoEscala) => ConfiguracaoEscala) => void;
  historico: EscalaSalva[];
  setHistorico: (fn: (prev: EscalaSalva[]) => EscalaSalva[]) => void;
  rascunho: RascunhoAtual;
  setRascunho: (
    fn: RascunhoAtual | ((prev: RascunhoAtual) => RascunhoAtual)
  ) => void;
  remotas: EscalaRemota[];
  auth: ReturnType<typeof useAuth>;
}

export function ScheduleView({
  integrantes,
  instrumentos,
  config,
  setConfig,
  historico,
  setHistorico,
  rascunho,
  setRascunho,
  remotas,
  auth,
}: Props) {
  const [copiado, setCopiado] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [mostrarFormExtra, setMostrarFormExtra] = useState(false);
  const [novaDataExtra, setNovaDataExtra] = useState("");
  const [novoTituloExtra, setNovoTituloExtra] = useState("");
  const [relatorio, setRelatorio] = useState<RelatorioGeracao | null>(null);
  const [mostrarExplicacoes, setMostrarExplicacoes] = useState(false);
  // ordem de exibição das funções (lista de ids); null = ordem padrão
  const [ordemFuncoes, setOrdemFuncoes] = usePersistedState<string[] | null>(
    KEYS.ordemFuncoes,
    null
  );
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [sobreId, setSobreId] = useState<string | null>(null);
  const [erroOrdem, setErroOrdem] = useState<string | null>(null);
  const ordemRemotaVistaRef = useRef(false);

  const { domingos, domingosOriginais, cultosExtras, escalaAtualId, origemRemota } =
    rascunho;

  const remotaVinculada =
    origemRemota && escalaAtualId
      ? remotas.find((r) => r.id === escalaAtualId) ?? null
      : null;
  const localVinculada =
    !origemRemota && escalaAtualId
      ? historico.find((e) => e.id === escalaAtualId) ?? null
      : null;

  const statusAtual = remotaVinculada?.status ?? localVinculada?.status ?? null;
  const motivoDevolucao =
    remotaVinculada?.motivo_devolucao ?? localVinculada?.motivoDevolucao ?? null;

  const souOLider = auth.ehLider;
  const souOAutor = remotaVinculada ? remotaVinculada.created_by === auth.userId : true;
  const bloqueado = remotaVinculada
    ? statusAtual === "aprovada" && !souOLider
    : statusAtual === "aprovada";

  // quando a escala foi carregada de uma linha remota, usamos o "retrato" de
  // integrantes/instrumentos salvo junto — o líder pode estar num aparelho
  // sem esses cadastros locais.
  const integrantesEfetivos = remotaVinculada?.payload?.integrantes ?? integrantes;
  const instrumentosEfetivos = remotaVinculada?.payload?.instrumentos ?? instrumentos;
  // mesma lista, só que na ordem de exibição (padrão ou escolhida). A geração,
  // a validação e o que vai pra nuvem continuam usando `instrumentosEfetivos`.
  const instrumentosOrdenados = useMemo(
    () => ordenarFuncoes(instrumentosEfetivos, ordemFuncoes),
    [instrumentosEfetivos, ordemFuncoes]
  );

  /** Guarda a ordem no aparelho e, se estiver logado, na nuvem (vale para todos os aparelhos). */
  function salvarOrdem(ids: string[] | null) {
    setOrdemFuncoes(ids);
    if (!auth.supabaseConfigurado || !auth.logado || !auth.userId) return;
    salvarOrdemFuncoesRemota(ids ?? [], auth.userId)
      .then(() => setErroOrdem(null))
      .catch(() =>
        setErroOrdem(
          "Não foi possível salvar a ordem na nuvem. Ela ficou salva só neste aparelho."
        )
      );
  }

  // Sincroniza a ordem com a nuvem: a versão da nuvem manda; se a nuvem ainda
  // não tem nenhuma e este aparelho já tem uma ordem, ela sobe para a nuvem.
  useEffect(() => {
    if (!auth.supabaseConfigurado || !auth.logado || !auth.userId) return;
    let ativo = true;
    const userId = auth.userId;
    function sincronizar() {
      carregarOrdemFuncoesRemota()
        .then((remota) => {
          if (!ativo) return;
          if (remota === undefined) {
            if (!ordemRemotaVistaRef.current) {
              ordemRemotaVistaRef.current = true;
              try {
                const local = JSON.parse(
                  window.localStorage.getItem(KEYS.ordemFuncoes) ?? "null"
                );
                if (Array.isArray(local) && local.length > 0) {
                  salvarOrdemFuncoesRemota(local, userId).catch(() => {});
                }
              } catch {
                /* ignora */
              }
            }
            return;
          }
          ordemRemotaVistaRef.current = true;
          setOrdemFuncoes(remota.length > 0 ? remota : null);
        })
        .catch(() => {
          /* silencioso — continua com a ordem local */
        });
    }
    sincronizar();
    const cancelar = assinarPreferenciasRemotas(sincronizar);
    return () => {
      ativo = false;
      cancelar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.supabaseConfigurado, auth.logado, auth.userId]);

  function moverFuncao(idOrigem: string, idDestino: string) {
    const ids = instrumentosOrdenados.map((i) => i.id);
    const de = ids.indexOf(idOrigem);
    const para = ids.indexOf(idDestino);
    if (de === -1 || para === -1 || de === para) return;
    salvarOrdem(moverItem(ids, de, para));
  }

  function moverFuncaoPorTeclado(idFuncao: string, direcao: -1 | 1) {
    const ids = instrumentosOrdenados.map((i) => i.id);
    const de = ids.indexOf(idFuncao);
    const para = de + direcao;
    if (de === -1 || para < 0 || para >= ids.length) return;
    salvarOrdem(moverItem(ids, de, para));
  }

  function aoSoltarFuncao() {
    if (arrastandoId && sobreId) moverFuncao(arrastandoId, sobreId);
    setArrastandoId(null);
    setSobreId(null);
  }

  function aoArrastarFuncao(e: React.PointerEvent) {
    if (!arrastandoId) return;
    const alvo = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-funcao-id]");
    setSobreId(alvo?.getAttribute("data-funcao-id") ?? null);
  }

  const alertas = useMemo(
    () =>
      domingos
        ? validarEscala(
            domingos,
            integrantesEfetivos,
            instrumentosEfetivos,
            cultosExtras,
            config.regras
          )
        : [],
    [domingos, integrantesEfetivos, instrumentosEfetivos, cultosExtras, config.regras]
  );
  const estatisticas = useMemo(
    () =>
      domingos
        ? calcularEstatisticas(domingos, integrantesEfetivos, cultosExtras)
        : [],
    [domingos, integrantesEfetivos, cultosExtras]
  );
  const media = estatisticas.length
    ? estatisticas.reduce((a, b) => a + b.participacoes, 0) / estatisticas.length
    : 0;
  const maxParticipacao = Math.max(1, ...estatisticas.map((e) => e.participacoes));

  const listaUnificada = useMemo(
    () => (domingos ? unificarItens(domingos, cultosExtras) : []),
    [domingos, cultosExtras]
  );

  // ---------- Rastreio de "salvo" x "alterado" (pra indicador 🟢/🟡/🔴) ----------
  const snapshotSalvoRef = useRef<string | null>(null);
  const ultimoRemotoConhecidoRef = useRef<string | null>(null);

  useEffect(() => {
    // toda vez que trocamos de escala (abrir outra, ou começar uma nova em
    // branco), recalibramos as duas referências pro conteúdo atual — esse é
    // o "ponto salvo" contra o qual comparamos futuras edições.
    snapshotSalvoRef.current = domingos
      ? JSON.stringify({ config, domingos, cultosExtras })
      : null;
    ultimoRemotoConhecidoRef.current = remotaVinculada
      ? JSON.stringify({
          domingos: remotaVinculada.payload.domingos,
          cultosExtras: remotaVinculada.payload.cultosExtras,
        })
      : null;
    // o relatório da geração inteligente só faz sentido pra escala recém
    // gerada nesta sessão — ao abrir uma escala salva, não reconstruímos.
    setRelatorio(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escalaAtualId]);

  const conteudoAtualSerializado = domingos
    ? JSON.stringify({ config, domingos, cultosExtras })
    : null;
  const sujo =
    !!escalaAtualId &&
    snapshotSalvoRef.current !== null &&
    conteudoAtualSerializado !== snapshotSalvoRef.current;

  const remotoDivergente =
    !!remotaVinculada &&
    ultimoRemotoConhecidoRef.current !== null &&
    ultimoRemotoConhecidoRef.current !==
      JSON.stringify({
        domingos: remotaVinculada.payload.domingos,
        cultosExtras: remotaVinculada.payload.cultosExtras,
      });
  const conflitoRemoto = remotoDivergente && sujo;

  const ultimaAtualizacaoTexto = remotaVinculada?.payload?.atualizadoEm
    ? new Date(remotaVinculada.payload.atualizadoEm).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      }) +
      " " +
      new Date(remotaVinculada.payload.atualizadoEm).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  function usarVersaoRemota() {
    if (!remotaVinculada) return;
    const p = remotaVinculada.payload;
    setConfig(() => p.config);
    setRascunho((r) => ({
      ...r,
      domingos: p.domingos,
      domingosOriginais: p.escalacaoOriginal ?? p.domingos,
      cultosExtras: p.cultosExtras ?? [],
    }));
    ultimoRemotoConhecidoRef.current = JSON.stringify({
      domingos: p.domingos,
      cultosExtras: p.cultosExtras,
    });
    snapshotSalvoRef.current = JSON.stringify({
      config: p.config,
      domingos: p.domingos,
      cultosExtras: p.cultosExtras,
    });
  }

  useEffect(() => {
    setErroEnvio(null);
  }, [escalaAtualId, statusAtual]);

  function gerar() {
    const { domingos: nova, relatorio: novoRelatorio } = gerarEscala(
      integrantes,
      instrumentos,
      config,
      historico
    );
    setRascunho({
      escalaAtualId: null,
      origemRemota: false,
      domingos: nova,
      domingosOriginais: nova,
      cultosExtras: [],
    });
    setRelatorio(novoRelatorio);
    setSalvo(false);
  }

  function gerarOutra() {
    if (bloqueado) return;
    const { domingos: nova, relatorio: novoRelatorio } = gerarOutraEscala(
      integrantes,
      instrumentos,
      config,
      historico
    );
    setRascunho((r) => ({
      ...r,
      escalaAtualId: null,
      origemRemota: false,
      domingos: nova,
      domingosOriginais: nova,
    }));
    setRelatorio(novoRelatorio);
    setSalvo(false);
  }

  function restaurar() {
    if (bloqueado) return;
    setRascunho((r) =>
      r.domingosOriginais ? { ...r, domingos: r.domingosOriginais } : r
    );
  }

  function atualizarEscalacaoItem(
    itemId: string,
    updater: (e: Escalacao) => Escalacao
  ) {
    if (bloqueado) return;
    setRascunho((r) => {
      if (!r.domingos) return r;
      const domIndex = r.domingos.findIndex((d) => d.data === itemId);
      if (domIndex >= 0) {
        const copia = r.domingos.map((d, i) =>
          i === domIndex ? { ...d, escalacao: updater(d.escalacao) } : d
        );
        return { ...r, domingos: copia };
      }
      const extraIndex = r.cultosExtras.findIndex((c) => c.id === itemId);
      if (extraIndex >= 0) {
        const copia = r.cultosExtras.map((c, i) =>
          i === extraIndex ? { ...c, escalacao: updater(c.escalacao) } : c
        );
        return { ...r, cultosExtras: copia };
      }
      return r;
    });
  }

  function setSlot(itemId: string, instId: string, idx: number, valor: string) {
    atualizarEscalacaoItem(itemId, (e) => {
      const arr = [...(e.atribuicoes[instId] ?? [])];
      arr[idx] = valor;
      return { ...e, atribuicoes: { ...e.atribuicoes, [instId]: arr } };
    });
  }

  function addSlot(itemId: string, instId: string) {
    atualizarEscalacaoItem(itemId, (e) => ({
      ...e,
      atribuicoes: {
        ...e.atribuicoes,
        [instId]: [...(e.atribuicoes[instId] ?? []), ""],
      },
    }));
  }

  function removeSlot(itemId: string, instId: string, idx: number) {
    atualizarEscalacaoItem(itemId, (e) => ({
      ...e,
      atribuicoes: {
        ...e.atribuicoes,
        [instId]: (e.atribuicoes[instId] ?? []).filter((_, i) => i !== idx),
      },
    }));
  }

  function adicionarCultoExtra() {
    if (bloqueado || !novaDataExtra) return;
    const iso = new Date(`${novaDataExtra}T12:00:00`).toISOString();
    const novo = criarCultoExtra(iso, novoTituloExtra.trim() || "Culto extra");
    setRascunho((r) => ({
      ...r,
      domingos: r.domingos ?? [],
      cultosExtras: [...r.cultosExtras, novo].sort(
        (a, b) => new Date(a.data).getTime() - new Date(b.data).getTime()
      ),
    }));
    setNovaDataExtra("");
    setNovoTituloExtra("");
    setMostrarFormExtra(false);
  }

  function removerCultoExtra(id: string) {
    if (bloqueado) return;
    setRascunho((r) => ({
      ...r,
      cultosExtras: r.cultosExtras.filter((c) => c.id !== id),
    }));
  }

  function montarPayload(): PayloadEscala | null {
    if (!domingos) return null;
    return {
      config,
      domingos,
      cultosExtras,
      escalacaoOriginal: domingosOriginais ?? undefined,
      integrantes: integrantesEfetivos,
      instrumentos: instrumentosEfetivos,
    };
  }

  // ---------- Fluxo local (sem nuvem, um só aparelho) ----------

  function salvarLocal() {
    if (!domingos) return;
    const agora = new Date().toISOString();
    if (escalaAtualId && !origemRemota && historico.some((e) => e.id === escalaAtualId)) {
      setHistorico((prev) =>
        prev.map((e) =>
          e.id === escalaAtualId
            ? {
                ...e,
                config,
                domingos,
                cultosExtras,
                escalacaoOriginal: domingosOriginais ?? e.escalacaoOriginal,
                atualizadoEm: agora,
              }
            : e
        )
      );
    } else {
      const novoId = uid();
      const escala: EscalaSalva = {
        id: novoId,
        criadoEm: agora,
        config,
        domingos,
        cultosExtras,
        escalacaoOriginal: domingosOriginais ?? undefined,
        status: "rascunho",
      };
      setHistorico((prev) => [...prev, escala]);
      setRascunho((r) => ({ ...r, escalaAtualId: novoId, origemRemota: false }));
    }
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2000);
  }

  /**
   * Garante uma cópia de segurança local sem duplicar o registro remoto: se
   * já estamos vinculados a uma linha do Supabase, só espelha o conteúdo
   * localmente com o MESMO id (sem mexer no vínculo), pra na próxima
   * tentativa de salvar a gente atualizar a mesma linha em vez de criar
   * outra. Se ainda não há vínculo remoto, usa o fluxo local de sempre.
   */
  function salvarComoBackupLocal(agora: string) {
    if (!domingos) return;
    if (origemRemota && escalaAtualId) {
      setHistorico((prev) => {
        const existente = prev.find((e) => e.id === escalaAtualId);
        const escala: EscalaSalva = {
          id: escalaAtualId,
          criadoEm: existente?.criadoEm ?? agora,
          atualizadoEm: agora,
          config,
          domingos,
          cultosExtras,
          escalacaoOriginal: domingosOriginais ?? undefined,
          status: statusAtual ?? "rascunho",
        };
        return existente
          ? prev.map((e) => (e.id === escalaAtualId ? escala : e))
          : [...prev, escala];
      });
      return;
    }
    salvarLocal();
  }

  /**
   * Ação principal do botão "Salvar": quando há Supabase configurado e
   * login, a escala passa a ser persistida online desde o primeiro salvar
   * (mesmo ainda em rascunho) — sem isso, uma edição podia ficar só no
   * LocalStorage e não aparecer em outro aparelho. Atualiza a MESMA linha
   * (nunca cria uma nova só porque foi editada) e preserva o status atual
   * (rascunho/aguardando_aprovacao/devolvida/aprovada/publicada) — salvar
   * conteúdo é uma ação independente de mudar o status de aprovação.
   * Se o envio online falhar (sem internet, etc.), nada é perdido: a
   * alteração fica garantida localmente para tentar de novo depois.
   */
  async function salvar() {
    if (!domingos) return;
    const podeOnline = auth.supabaseConfigurado && !!auth.userId;

    if (!podeOnline) {
      salvarLocal();
      snapshotSalvoRef.current = JSON.stringify({ config, domingos, cultosExtras });
      return;
    }

    const payloadBase = montarPayload();
    if (!payloadBase) return;
    const agora = new Date().toISOString();
    const payload: PayloadEscala = { ...payloadBase, atualizadoEm: agora };

    setEnviando(true);
    setErroEnvio(null);
    try {
      if (origemRemota && escalaAtualId) {
        try {
          await atualizarEscalaRemota(escalaAtualId, { payload });
        } catch (e) {
          // a escala foi excluída da nuvem: recria como rascunho novo
          if (e instanceof ErroEscalaRemota && e.motivo === "inexistente") {
            const linha = await criarEscalaRemota(payload, auth.userId!, "rascunho");
            setRascunho((r) => ({ ...r, escalaAtualId: linha.id, origemRemota: true }));
          } else {
            throw e;
          }
        }
      } else {
        const linha = await criarEscalaRemota(payload, auth.userId!, "rascunho");
        if (escalaAtualId && !origemRemota) {
          setHistorico((prev) => prev.filter((e) => e.id !== escalaAtualId));
        }
        setRascunho((r) => ({ ...r, escalaAtualId: linha.id, origemRemota: true }));
      }
      ultimoRemotoConhecidoRef.current = JSON.stringify({ domingos, cultosExtras });
      snapshotSalvoRef.current = JSON.stringify({ config, domingos, cultosExtras });
      setSalvo(true);
      setTimeout(() => setSalvo(false), 2000);
    } catch (e) {
      setErroEnvio(
        e instanceof Error ? e.message : "Não foi possível salvar online."
      );
      salvarComoBackupLocal(agora);
    } finally {
      setEnviando(false);
    }
  }

  function aprovarLocal() {
    if (!escalaAtualId || origemRemota) return;
    setHistorico((prev) =>
      prev.map((e) =>
        e.id === escalaAtualId
          ? { ...e, status: "aprovada", atualizadoEm: new Date().toISOString() }
          : e
      )
    );
  }

  function cancelarAprovacaoLocal() {
    if (!escalaAtualId || origemRemota) return;
    setHistorico((prev) =>
      prev.map((e) =>
        e.id === escalaAtualId
          ? {
              ...e,
              status: "aguardando_aprovacao",
              atualizadoEm: new Date().toISOString(),
            }
          : e
      )
    );
  }

  // ---------- Fluxo remoto (Supabase) ----------

  async function enviarParaLider() {
    const payload = montarPayload();
    if (!payload || !auth.userId) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      if (origemRemota && escalaAtualId) {
        try {
          await atualizarEscalaRemota(escalaAtualId, {
            payload,
            status: "aguardando_aprovacao",
          });
        } catch (e) {
          // a escala foi excluída da nuvem: recria como nova e envia
          if (e instanceof ErroEscalaRemota && e.motivo === "inexistente") {
            const linha = await criarEscalaRemota(payload, auth.userId);
            setRascunho((r) => ({ ...r, escalaAtualId: linha.id, origemRemota: true }));
          } else {
            throw e;
          }
        }
      } else {
        const linha = await criarEscalaRemota(payload, auth.userId);
        if (escalaAtualId) {
          setHistorico((prev) => prev.filter((e) => e.id !== escalaAtualId));
        }
        setRascunho((r) => ({ ...r, escalaAtualId: linha.id, origemRemota: true }));
      }
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setEnviando(false);
    }
  }

  async function aprovarRemoto() {
    const payload = montarPayload();
    if (!payload || !escalaAtualId || !souOLider) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      await atualizarEscalaRemota(escalaAtualId, {
        payload,
        status: "aprovada",
        approved_by: auth.userId,
        approved_at: new Date().toISOString(),
      });
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : "Não foi possível aprovar.");
    } finally {
      setEnviando(false);
    }
  }

  async function devolverRemoto() {
    if (!escalaAtualId || !souOLider) return;
    const motivo = window.prompt(
      "O que precisa ser ajustado? (o montador vai ver esse texto)"
    );
    if (motivo === null) return;
    const payload = montarPayload();
    setEnviando(true);
    setErroEnvio(null);
    try {
      await atualizarEscalaRemota(escalaAtualId, {
        ...(payload ? { payload } : {}),
        status: "devolvida",
        motivo_devolucao: motivo,
      });
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : "Não foi possível devolver.");
    } finally {
      setEnviando(false);
    }
  }

  async function cancelarAprovacaoRemota() {
    if (!escalaAtualId || !souOLider) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      await atualizarEscalaRemota(escalaAtualId, {
        status: "aguardando_aprovacao",
        approved_by: null,
        approved_at: null,
      });
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : "Não foi possível cancelar.");
    } finally {
      setEnviando(false);
    }
  }

  async function marcarPublicada() {
    if (!escalaAtualId || !origemRemota) return;
    try {
      await atualizarEscalaRemota(escalaAtualId, { status: "publicada" });
    } catch {
      // não crítico — a cópia pro WhatsApp já aconteceu de qualquer forma
    }
  }

  function copiarWhatsApp() {
    if (!domingos || statusAtual !== "aprovada") return;
    const texto = gerarTextoWhatsApp(
      domingos,
      integrantesEfetivos,
      instrumentosOrdenados,
      config.mes,
      config.ano,
      cultosExtras
    );
    navigator.clipboard.writeText(texto).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
      if (origemRemota) marcarPublicada();
    });
  }

  // Só depois de aprovada; continua valendo depois de publicada (para reenviar um dia específico).
  const podeEnviarDia = statusAtual === "aprovada" || statusAtual === "publicada";

  /** Abre o WhatsApp com a escala de UM dia só. */
  function enviarDiaWhatsApp(item: ItemEscalado) {
    if (!podeEnviarDia) return;
    const texto = gerarTextoWhatsAppDia(item, integrantesEfetivos, instrumentosOrdenados);
    window.open(linkCompartilharWhatsApp(texto), "_blank", "noopener,noreferrer");
  }

  function exportarPDF() {
    window.print();
  }

  const candidatosPorFuncao = (instId: string) =>
    integrantesEfetivos.filter((i) => i.funcoes.includes(instId));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold">Escala</h2>
          <p className="text-sm text-[hsl(var(--muted))]">
            {MESES[config.mes - 1]}/{config.ano}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap no-print">
          {domingos && (
            <Button variant="secondary" onClick={gerarOutra} disabled={bloqueado}>
              <Sparkles className="h-4 w-4" /> Surpreenda-me
            </Button>
          )}
          {domingos && domingosOriginais && (
            <Button variant="secondary" onClick={restaurar} disabled={bloqueado}>
              <RotateCcw className="h-4 w-4" /> Restaurar original
            </Button>
          )}
          <Button onClick={gerar} disabled={integrantes.length === 0}>
            <Dices className="h-4 w-4" /> Gerar escala
          </Button>
        </div>
      </div>

      {integrantes.length === 0 && (
        <Card>
          <CardContent className="pt-6 text-sm text-[hsl(var(--muted))]">
            Cadastre ao menos um integrante antes de gerar a escala.
          </CardContent>
        </Card>
      )}

      {domingos && (
        <>
          {relatorio && (
            <Card
              className={`no-print ${
                relatorio.qualidade.nivel === "excelente"
                  ? "border-emerald-500/40"
                  : relatorio.qualidade.nivel === "boa"
                  ? "border-amber-400/40"
                  : "border-red-400/40"
              }`}
            >
              <CardContent className="pt-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="text-sm font-medium flex items-center gap-1.5">
                    {relatorio.qualidade.nivel === "excelente"
                      ? "🟢"
                      : relatorio.qualidade.nivel === "boa"
                      ? "🟡"
                      : "🔴"}{" "}
                    Qualidade da geração: {relatorio.qualidade.percentual}%{" "}
                    <span className="text-[hsl(var(--muted))] font-normal">
                      (
                      {relatorio.qualidade.nivel === "excelente"
                        ? "Excelente"
                        : relatorio.qualidade.nivel === "boa"
                        ? "Boa"
                        : "Atenção"}
                      )
                    </span>
                  </p>
                  {relatorio.explicacoes.length > 0 && (
                    <button
                      onClick={() => setMostrarExplicacoes((v) => !v)}
                      className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                    >
                      <Info className="h-3.5 w-3.5" />
                      {mostrarExplicacoes ? "Ocultar" : "Por que essas pessoas?"}
                      {mostrarExplicacoes ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </div>

                {relatorio.problemas.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium text-red-500">
                      Não foi possível preencher todas as funções:
                    </p>
                    {relatorio.problemas.map((p, i) => (
                      <p key={i} className="text-xs text-[hsl(var(--muted))]">
                        ❌ {p.itemRotulo} — {p.instrumentoNome}
                        <br />
                        <span className="pl-4">Motivo: {p.motivo}</span>
                      </p>
                    ))}
                  </div>
                )}

                {mostrarExplicacoes && relatorio.explicacoes.length > 0 && (
                  <div className="space-y-2 pt-1 border-t border-[hsl(var(--border))]">
                    {relatorio.explicacoes.map((exp, i) => (
                      <div key={i} className="text-xs pt-2 first:pt-0">
                        <p className="font-medium">
                          {exp.itemRotulo} — {exp.pessoaNome} ({exp.instrumentoNome}):{" "}
                          {exp.compatibilidade}%
                        </p>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-[hsl(var(--muted))]">
                          {exp.checagens.map((c, j) => (
                            <span key={j}>
                              {c.ok ? "✓" : "✗"} {c.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Status de aprovação */}
          <Card
            className={`no-print ${
              statusAtual === "aprovada"
                ? "border-emerald-500/40"
                : statusAtual === "devolvida"
                ? "border-red-400/40"
                : "border-amber-400/40"
            }`}
          >
            <CardContent className="pt-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  {statusAtual === "aprovada" ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Clock className="h-4 w-4 text-amber-500" />
                  )}
                  <div>
                    <p className="text-sm font-medium">
                      {escalaAtualId
                        ? STATUS_LABEL[statusAtual ?? "rascunho"]
                        : "Ainda não salva"}
                      {origemRemota && (
                        <span className="ml-1.5 text-xs text-[hsl(var(--muted))]">
                          (remota{souOLider ? " — você é o líder" : ""})
                        </span>
                      )}
                    </p>
                    {motivoDevolucao && statusAtual === "devolvida" && (
                      <p className="text-xs text-red-500">
                        Motivo: {motivoDevolucao}
                      </p>
                    )}
                    {!motivoDevolucao && (
                      <p className="text-xs text-[hsl(var(--muted))]">
                        {!escalaAtualId && "Salve a escala para poder enviá-la."}
                        {escalaAtualId &&
                          statusAtual === "rascunho" &&
                          (origemRemota
                            ? "Rascunho salvo online — acessível de qualquer aparelho."
                            : "Ainda é só um rascunho local.")}
                        {escalaAtualId &&
                          statusAtual === "aguardando_aprovacao" &&
                          "Esperando o líder revisar."}
                        {escalaAtualId &&
                          statusAtual === "aprovada" &&
                          "Liberada — já pode copiar e enviar no WhatsApp."}
                        {escalaAtualId &&
                          statusAtual === "publicada" &&
                          "Já foi copiada e enviada."}
                      </p>
                    )}
                    {escalaAtualId && (
                      <p className="text-xs flex items-center gap-1.5 mt-1">
                        {erroEnvio ? (
                          <span className="text-red-500">
                            🔴 Não foi possível salvar online — a alteração
                            continua guardada neste aparelho.
                          </span>
                        ) : sujo ? (
                          <span className="text-amber-500">
                            🟡 Alterações não salvas
                          </span>
                        ) : origemRemota ? (
                          <span className="text-emerald-500">
                            🟢 Salvo online
                            {ultimaAtualizacaoTexto &&
                              ` · Última atualização: ${ultimaAtualizacaoTexto}`}
                          </span>
                        ) : (
                          <span className="text-[hsl(var(--muted))]">
                            💾 Salvo só neste aparelho
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {/* Ações locais (sem nuvem) */}
                  {escalaAtualId &&
                    !origemRemota &&
                    statusAtual !== "aprovada" && (
                      <Button size="sm" variant="secondary" onClick={aprovarLocal}>
                        <ShieldCheck className="h-3.5 w-3.5" /> Aprovar aqui
                      </Button>
                    )}
                  {escalaAtualId && !origemRemota && statusAtual === "aprovada" && (
                    <Button size="sm" variant="secondary" onClick={cancelarAprovacaoLocal}>
                      <Undo2 className="h-3.5 w-3.5" /> Cancelar aprovação
                    </Button>
                  )}

                  {/* Ações remotas (Supabase) */}
                  {auth.supabaseConfigurado &&
                    auth.logado &&
                    statusAtual !== "aprovada" &&
                    statusAtual !== "publicada" && (
                      <Button size="sm" onClick={enviarParaLider} disabled={enviando}>
                        <Send className="h-3.5 w-3.5" />{" "}
                        {statusAtual === "aguardando_aprovacao" ||
                        statusAtual === "devolvida"
                          ? "Reenviar"
                          : "Enviar para o líder"}
                      </Button>
                    )}
                  {origemRemota &&
                    souOLider &&
                    (statusAtual === "aguardando_aprovacao" ||
                      statusAtual === "devolvida") && (
                      <>
                        <Button size="sm" variant="secondary" onClick={devolverRemoto} disabled={enviando}>
                          <Undo className="h-3.5 w-3.5" /> Devolver
                        </Button>
                        <Button size="sm" onClick={aprovarRemoto} disabled={enviando}>
                          <ShieldCheck className="h-3.5 w-3.5" /> Aprovar
                        </Button>
                      </>
                    )}
                  {origemRemota && souOLider && statusAtual === "aprovada" && (
                    <Button size="sm" variant="secondary" onClick={cancelarAprovacaoRemota} disabled={enviando}>
                      <Undo2 className="h-3.5 w-3.5" /> Cancelar aprovação
                    </Button>
                  )}
                </div>
              </div>
              {erroEnvio && <p className="text-sm text-red-500">{erroEnvio}</p>}
              {!auth.supabaseConfigurado && (
                <p className="text-xs text-[hsl(var(--muted))] flex items-center gap-1.5">
                  <CloudOff className="h-3.5 w-3.5" /> Aprovação remota desligada —
                  configure o Supabase para o líder aprovar de outro aparelho (veja o
                  README).
                </p>
              )}
              {auth.supabaseConfigurado && !auth.logado && (
                <p className="text-xs text-[hsl(var(--muted))]">
                  Entre com sua conta na aba Histórico para enviar esta escala ao líder.
                </p>
              )}
            </CardContent>
          </Card>

          {conflitoRemoto && (
            <Card className="no-print border-amber-400/40">
              <CardContent className="pt-5 space-y-2">
                <p className="text-sm font-medium flex items-center gap-1.5 text-amber-500">
                  <AlertTriangle className="h-4 w-4" /> Essa escala foi
                  atualizada em outro aparelho
                </p>
                <p className="text-xs text-[hsl(var(--muted))]">
                  Você também tem alterações aqui ainda não salvas. Escolha o
                  que fazer antes de continuar editando:
                </p>
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" variant="secondary" onClick={usarVersaoRemota}>
                    Usar versão mais recente
                  </Button>
                  <Button size="sm" onClick={salvar} disabled={enviando}>
                    Manter minhas alterações e salvar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {bloqueado && (
            <div className="no-print flex items-center gap-2 text-xs text-[hsl(var(--muted))] px-1">
              <Lock className="h-3.5 w-3.5" /> Escala aprovada: edição bloqueada
              {origemRemota ? " (só o líder pode alterar ou cancelar)." : " até cancelar a aprovação."}
            </div>
          )}

          <div id="print-area" className="space-y-3">
            <h1 className="hidden print:block text-xl font-bold mb-4">
              Escala do Grupo de Louvor – {MESES[config.mes - 1]}/{config.ano}
            </h1>

            {/* Layout usado só na impressão/PDF — inalterado, um bloco por dia */}
            <div className="hidden print:block space-y-3">
              {listaUnificada.map((item) => {
                const data = new Date(item.data);
                const ehExtra = !item.rotulo.startsWith("Domingo");
                return (
                  <div
                    key={item.id}
                    className="border border-[hsl(var(--border))] rounded-xl p-4"
                  >
                    <p className="font-medium mb-1">
                      {data.toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                      })}{" "}
                      {ehExtra
                        ? `— ${item.rotulo} (${nomeDiaSemana(data)})`
                        : "(Domingo)"}
                      {item.escalacao.solo && " · Solo"}
                    </p>
                    {item.escalacao.solo ? (
                      <p className="text-sm">
                        🎤🎸{" "}
                        {(() => {
                          const p = integrantesEfetivos.find(
                            (i) => i.id === item.escalacao.atribuicoes["violao"]?.[0]
                          );
                          return p ? nomeParaExibir(p) : "-";
                        })()}{" "}
                        (voz e violão, sozinho)
                      </p>
                    ) : (
                      <div className="text-sm space-y-0.5">
                        {instrumentosOrdenados.map((inst) =>
                          (item.escalacao.atribuicoes[inst.id] ?? []).map((id) => (
                            <p key={`${inst.id}-${id}`}>
                              {inst.emoji}{" "}
                              {(() => {
                                const p = integrantesEfetivos.find((i) => i.id === id);
                                return p ? nomeParaExibir(p) : "";
                              })()}
                            </p>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Tabela interativa (tela): colunas = datas, linhas = funções */}
            <div className="no-print rounded-2xl border border-[hsl(var(--border))] overflow-hidden">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 border-b border-[hsl(var(--border))] bg-[hsl(var(--card))] text-xs text-[hsl(var(--muted))]">
                {(
                  [
                    ["rascunho", "bg-slate-400"],
                    ["aguardando_aprovacao", "bg-amber-400"],
                    ["devolvida", "bg-red-400"],
                    ["aprovada", "bg-emerald-500"],
                    ["publicada", "bg-blue-400"],
                  ] as const
                ).map(([chave, cor]) => (
                  <span key={chave} className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${cor}`} />
                    {STATUS_LABEL[chave]}
                  </span>
                ))}
                {ordemFuncoes && (
                  <button
                    onClick={() => salvarOrdem(null)}
                    className="ml-auto flex items-center gap-1 text-[hsl(var(--primary))] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" /> Restaurar ordem padrão
                  </button>
                )}
              </div>
              {erroOrdem && (
                <p className="px-4 py-2 text-xs text-red-500 border-b border-[hsl(var(--border))] bg-[hsl(var(--card))]">
                  {erroOrdem}
                </p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-20 bg-[hsl(var(--card))] text-left px-4 py-3 min-w-[140px] border-b border-r border-[hsl(var(--border))]">
                        Funções
                      </th>
                      {listaUnificada.map((item) => {
                        const data = new Date(item.data);
                        const ehExtra = !item.rotulo.startsWith("Domingo");
                        return (
                          <th
                            key={item.id}
                            className="px-4 py-3 min-w-[170px] text-left align-top border-b border-[hsl(var(--border))] bg-[hsl(var(--primary))]/5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-semibold text-[hsl(var(--primary))] whitespace-nowrap">
                                  {nomeDiaSemana(data)},{" "}
                                  {data.toLocaleDateString("pt-BR", {
                                    day: "2-digit",
                                    month: "2-digit",
                                  })}
                                </p>
                                <p className="text-xs font-normal text-[hsl(var(--muted))]">
                                  {ehExtra ? item.rotulo : "Culto domingo"}
                                  {item.escalacao.solo && " · Solo"}
                                </p>
                              </div>
                              <div className="no-print flex shrink-0 items-center">
                                <button
                                  type="button"
                                  onClick={() => enviarDiaWhatsApp(item)}
                                  disabled={!podeEnviarDia}
                                  aria-label={`Enviar a escala de ${data.toLocaleDateString("pt-BR", {
                                    day: "2-digit",
                                    month: "2-digit",
                                  })} pelo WhatsApp`}
                                  title={
                                    podeEnviarDia
                                      ? "Enviar só este dia pelo WhatsApp"
                                      : "Disponível depois que a escala for aprovada"
                                  }
                                  className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-500/10 disabled:pointer-events-none disabled:opacity-35"
                                >
                                  <MessageCircle className="h-4 w-4" />
                                </button>
                                {ehExtra && !bloqueado && (
                                  <button
                                    onClick={() => removerCultoExtra(item.id)}
                                    className="p-1 rounded-lg hover:bg-red-500/10 text-red-500"
                                    aria-label="Remover culto extra"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {instrumentosOrdenados.map((inst, rowIdx) => (
                      <tr
                        key={inst.id}
                        data-funcao-id={inst.id}
                        className={`${
                          rowIdx % 2 === 0
                            ? "bg-[hsl(var(--card))]"
                            : "bg-[hsl(var(--background))]"
                        } ${arrastandoId === inst.id ? "opacity-50" : ""} ${
                          arrastandoId && sobreId === inst.id && arrastandoId !== inst.id
                            ? "outline outline-2 -outline-offset-2 outline-[hsl(var(--primary))]"
                            : ""
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 px-2 py-3 font-medium align-top border-r border-b border-[hsl(var(--border))] ${corDaFuncao(
                            inst.nome
                          )}`}
                        >
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Mover ${inst.nome} (arraste, ou use as setas ↑ ↓)`}
                              title="Arraste para reordenar"
                              onPointerDown={(e) => {
                                e.currentTarget.setPointerCapture(e.pointerId);
                                setArrastandoId(inst.id);
                                setSobreId(inst.id);
                              }}
                              onPointerMove={aoArrastarFuncao}
                              onPointerUp={aoSoltarFuncao}
                              onPointerCancel={() => {
                                setArrastandoId(null);
                                setSobreId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  moverFuncaoPorTeclado(inst.id, -1);
                                } else if (e.key === "ArrowDown") {
                                  e.preventDefault();
                                  moverFuncaoPorTeclado(inst.id, 1);
                                }
                              }}
                              style={{ touchAction: "none" }}
                              className="p-1 rounded-lg cursor-grab active:cursor-grabbing text-[hsl(var(--muted))] hover:bg-[hsl(var(--border))]/40 shrink-0"
                            >
                              <GripVertical className="h-4 w-4" />
                            </button>
                            {inst.emoji} {inst.nome}
                          </span>
                        </td>
                        {listaUnificada.map((item) => {
                          const solo = item.escalacao.solo;
                          const slots = item.escalacao.atribuicoes[inst.id] ?? [];
                          const usadosNoInstrumento = new Set(slots);
                          return (
                            <td
                              key={item.id}
                              className="px-3 py-2.5 align-top border-b border-[hsl(var(--border))] min-w-[170px]"
                            >
                              {solo && slots.length === 0 ? (
                                <span className="text-xs text-[hsl(var(--muted))]">—</span>
                              ) : (
                                <div className="space-y-1.5">
                                  {slots.length === 0 && (
                                    <button
                                      onClick={() => addSlot(item.id, inst.id)}
                                      disabled={bloqueado}
                                      className="w-full flex items-center gap-2 rounded-xl border border-dashed border-[hsl(var(--border))] px-2.5 py-1.5 text-left hover:bg-[hsl(var(--border))]/30 disabled:opacity-50 disabled:pointer-events-none"
                                    >
                                      <AvatarIntegrante nome="" vazio />
                                      <span className="text-xs text-[hsl(var(--muted))]">
                                        Sem voluntário
                                      </span>
                                    </button>
                                  )}
                                  {slots.map((valor, idx) => {
                                    const pessoa = integrantesEfetivos.find(
                                      (i) => i.id === valor
                                    );
                                    return (
                                      <div key={idx} className="flex items-center gap-1.5">
                                        <SeletorIntegrante
                                          valor={valor}
                                          pessoaAtual={pessoa}
                                          titulo={`${inst.emoji} ${inst.nome}`}
                                          desabilitado={bloqueado}
                                          opcoes={candidatosPorFuncao(inst.id).filter(
                                            (p) => p.id === valor || !usadosNoInstrumento.has(p.id)
                                          )}
                                          onChange={(id) => setSlot(item.id, inst.id, idx, id)}
                                        />
                                        {!bloqueado && (
                                          <button
                                            onClick={() => removeSlot(item.id, inst.id, idx)}
                                            className="p-1 rounded-lg hover:bg-red-500/10 text-red-500 shrink-0"
                                            aria-label="Remover"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })}
                                  {!bloqueado && slots.length > 0 && (
                                    <button
                                      onClick={() => addSlot(item.id, inst.id)}
                                      className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1 pl-1"
                                    >
                                      <Plus className="h-3 w-3" /> adicionar
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Adicionar culto extra */}
          {!bloqueado && (
            <div className="no-print">
              {mostrarFormExtra ? (
                <Card>
                  <CardContent className="pt-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-sm">Novo culto extra</h3>
                      <button onClick={() => setMostrarFormExtra(false)}>
                        <X className="h-4 w-4 opacity-60" />
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium mb-1 block">Data</label>
                        <Input
                          type="date"
                          value={novaDataExtra}
                          onChange={(e) => setNovaDataExtra(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium mb-1 block">
                          Título (opcional)
                        </label>
                        <Input
                          value={novoTituloExtra}
                          onChange={(e) => setNovoTituloExtra(e.target.value)}
                          placeholder="Ex: Culto de oração, Vigília"
                        />
                      </div>
                    </div>
                    <Button
                      onClick={adicionarCultoExtra}
                      disabled={!novaDataExtra}
                      className="w-full"
                    >
                      Adicionar culto
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Button variant="secondary" onClick={() => setMostrarFormExtra(true)}>
                  <Plus className="h-4 w-4" /> Adicionar culto extra
                </Button>
              )}
            </div>
          )}

          {alertas.length > 0 && (
            <Card className="no-print border-amber-400/40">
              <CardContent className="pt-5 space-y-1.5">
                <p className="font-medium flex items-center gap-1.5 text-amber-500">
                  <AlertTriangle className="h-4 w-4" /> Avisos
                </p>
                {alertas.map((a, i) => (
                  <p key={i} className="text-sm text-[hsl(var(--muted))]">
                    {a.mensagem}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          <Card className="no-print">
            <CardContent className="pt-5 space-y-2">
              <p className="font-medium mb-1">Participações</p>
              {estatisticas.map((e) => (
                <div key={e.id} className="flex items-center gap-3">
                  <span className="text-sm w-28 truncate">
                    {(() => {
                      const p = integrantesEfetivos.find((i) => i.id === e.id);
                      return p ? nomeParaExibir(p) : e.nome;
                    })()}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-[hsl(var(--border))]/50 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        e.participacoes > media
                          ? "bg-[hsl(var(--primary))]"
                          : "bg-[hsl(var(--border))]"
                      }`}
                      style={{
                        width: `${(e.participacoes / maxParticipacao) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-sm w-6 text-right">{e.participacoes}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex gap-2 flex-wrap no-print">
            <Button
              onClick={copiarWhatsApp}
              variant="secondary"
              disabled={statusAtual !== "aprovada"}
              title={statusAtual !== "aprovada" ? "Aguardando aprovação" : undefined}
            >
              {copiado ? (
                <>
                  <Check className="h-4 w-4" /> Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Copiar para WhatsApp
                </>
              )}
            </Button>
            <Button onClick={salvar} variant="secondary" disabled={enviando}>
              {enviando ? (
                "Salvando..."
              ) : salvo ? (
                <>
                  <Check className="h-4 w-4" /> Salvo!
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Salvar
                </>
              )}
            </Button>
            <Button onClick={exportarPDF} variant="secondary">
              <FileDown className="h-4 w-4" /> Exportar PDF
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
