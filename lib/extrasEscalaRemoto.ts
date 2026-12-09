import { supabase } from "./supabase";

/** Link da playlist de um culto (um por data + culto). */
export interface PlaylistCulto {
  data: string; // YYYY-MM-DD
  culto: string; // título do culto em minúsculas, igual ao usado no card
  url: string;
}

export type TipoAviso = "reuniao" | "confraternizacao" | "estudo" | "outro";

/** Aviso de atividade extra culto (reunião, confraternização, estudo...). */
export interface AvisoEquipe {
  id: string;
  tipo: TipoAviso;
  titulo: string;
  data: string; // YYYY-MM-DD
  horario?: string | null;
  local?: string | null;
  /** Total de curtidas e se a pessoa que está vendo já curtiu. */
  curtidas?: number;
  curtiu?: boolean;
}

export const TIPOS_AVISO: { id: TipoAviso; label: string; emoji: string }[] = [
  { id: "reuniao", label: "Reunião", emoji: "👥" },
  { id: "confraternizacao", label: "Confraternização", emoji: "🎉" },
  { id: "estudo", label: "Estudo", emoji: "📖" },
  { id: "outro", label: "Outro", emoji: "📌" },
];

/** Chave do culto usada para casar o card com a playlist. */
export function chaveDoCulto(titulo: string): string {
  return titulo.trim().toLowerCase();
}

/** Só aceita links http(s) sem espaços. Devolve o link limpo ou null se for inválido. */
export function normalizarLinkPlaylist(texto: string): string | null {
  const t = texto.trim();
  if (!t || t.length > 500 || /\s/.test(t)) return null;
  try {
    const u = new URL(t);
    return u.protocol === "http:" || u.protocol === "https:" ? t : null;
  } catch {
    return null;
  }
}

export function dataISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Regra de exibição: o aviso aparece durante o MÊS do evento e some depois da data.
 * "visivel" = já está no mês do evento e a data ainda não passou; "agendado" = é de um mês futuro.
 */
export function situacaoDoAviso(dataAviso: string, hoje: Date): "visivel" | "agendado" | "encerrado" {
  const hojeKey = dataISO(hoje);
  const d = dataAviso.slice(0, 10);
  if (d < hojeKey) return "encerrado";
  return d.slice(0, 7) === hojeKey.slice(0, 7) ? "visivel" : "agendado";
}

// ---------------------------------------------------------------- banco (Líder/Montador)

export async function listarPlaylists(): Promise<PlaylistCulto[]> {
  if (!supabase) return [];
  const desde = new Date();
  desde.setDate(desde.getDate() - 120);
  const { data, error } = await supabase
    .from("playlists_culto")
    .select("data, culto, url")
    .gte("data", dataISO(desde));
  if (error) throw error;
  return (data ?? []) as PlaylistCulto[];
}

export async function salvarPlaylist(data: string, culto: string, url: string, userId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase não configurado.");
  const { error } = await supabase
    .from("playlists_culto")
    .upsert({ data, culto, url, updated_by: userId, updated_at: new Date().toISOString() }, { onConflict: "data,culto" });
  if (error) throw error;
}

export async function removerPlaylist(data: string, culto: string): Promise<void> {
  if (!supabase) throw new Error("Supabase não configurado.");
  const { error } = await supabase.from("playlists_culto").delete().eq("data", data).eq("culto", culto);
  if (error) throw error;
}

/** Avisos de hoje em diante (os que já passaram não são mais necessários). */
export async function listarAvisos(): Promise<AvisoEquipe[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("avisos_equipe")
    .select("id, tipo, titulo, data, horario, local_descricao")
    .gte("data", dataISO(new Date()))
    .order("data", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as (Omit<AvisoEquipe, "local"> & { local_descricao: string | null })[]).map((a) => ({
    id: a.id,
    tipo: a.tipo,
    titulo: a.titulo,
    data: a.data,
    horario: a.horario,
    local: a.local_descricao,
  }));
}

export async function salvarAviso(a: AvisoEquipe, userId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase não configurado.");
  const { error } = await supabase.from("avisos_equipe").upsert(
    {
      id: a.id,
      tipo: a.tipo,
      titulo: a.titulo.trim(),
      data: a.data,
      horario: a.horario?.trim() || null,
      local_descricao: a.local?.trim() || null,
      created_by: userId,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

export async function excluirAviso(id: string): Promise<void> {
  if (!supabase) throw new Error("Supabase não configurado.");
  const { error } = await supabase.from("avisos_equipe").delete().eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------- curtidas e visualizações

/** Resposta de curtir/descurtir um aviso. */
export type ResultadoCurtida = { ok: true; curtiu: boolean; curtidas: number } | { ok: false; motivo: string };

function lerCurtida(data: unknown): ResultadoCurtida {
  const r = data as { ok?: boolean; curtiu?: boolean; curtidas?: number; motivo?: string } | null;
  if (r?.ok) return { ok: true, curtiu: !!r.curtiu, curtidas: Number(r.curtidas ?? 0) };
  return { ok: false, motivo: r?.motivo ?? "erro" };
}

/** Integrante (página /escala): curte ou descurte um aviso, identificado por nome + data de aniversário. */
export async function curtirAvisoIntegrante(
  nome: string,
  senha: string,
  avisoId: string,
  curtir: boolean
): Promise<ResultadoCurtida> {
  if (!supabase) return { ok: false, motivo: "nao_configurado" };
  const { data, error } = await supabase.rpc("curtir_aviso", {
    p_nome: nome,
    p_senha: senha.replace(/\D/g, ""),
    p_aviso_id: avisoId,
    p_curtir: curtir,
  });
  if (error) return { ok: false, motivo: "sem_conexao" };
  return lerCurtida(data);
}

/** Líder/Montador logado: curte ou descurte um aviso (o e-mail do login precisa estar em Integrantes). */
export async function curtirAvisoEquipe(avisoId: string, curtir: boolean): Promise<ResultadoCurtida> {
  if (!supabase) return { ok: false, motivo: "nao_configurado" };
  const { data, error } = await supabase.rpc("curtir_aviso_equipe", { p_aviso_id: avisoId, p_curtir: curtir });
  if (error) return { ok: false, motivo: "sem_conexao" };
  return lerCurtida(data);
}

export interface CurtidaAviso {
  aviso_id: string;
  integrante_id: string;
  criada_em: string;
}

/** Quem curtiu cada aviso. Só Líder e Montador conseguem ler (o banco confere). */
export async function listarCurtidas(): Promise<CurtidaAviso[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("aviso_curtidas").select("aviso_id, integrante_id, criada_em");
  if (error) throw error;
  return (data ?? []) as CurtidaAviso[];
}

export interface VisualizacaoEscala {
  integrante_id: string;
  primeira_em: string;
  ultima_em: string;
  vezes: number;
}

/** Quem já abriu a escala e quando. Só Líder e Montador conseguem ler (o banco confere). */
export async function listarVisualizacoes(): Promise<VisualizacaoEscala[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("escala_visualizacoes")
    .select("integrante_id, primeira_em, ultima_em, vezes");
  if (error) throw error;
  return (data ?? []) as VisualizacaoEscala[];
}

/** Líder/Montador logado: registra que abriu a escala. */
export async function registrarVisualizacaoEquipe(): Promise<void> {
  if (!supabase) return;
  await supabase.rpc("registrar_visualizacao_equipe");
}

/** Id do integrante ligado ao e-mail do Líder/Montador logado (null se não houver). */
export async function meuIntegranteEquipe(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("meu_integrante_equipe");
  if (error) return null;
  return typeof data === "string" ? data : null;
}
