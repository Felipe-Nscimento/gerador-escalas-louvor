import { CultoExtra, DomingoEscala, Instrumento, Integrante } from "./types";
import { ItemEscalado, unificarItens } from "./scheduleGenerator";
import { nomeParaExibir } from "./nomeIntegrante";

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/** Nome que vai no texto: o Nome de Exibição (ou o nome completo, se ele não estiver preenchido). */
function nomeDe(id: string, integrantes: Integrante[]): string {
  const p = integrantes.find((i) => i.id === id);
  return p ? nomeParaExibir(p) : "?";
}

const DIAS_SEMANA = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export function nomeDiaSemana(data: Date): string {
  return DIAS_SEMANA[data.getDay()];
}

/** Linhas de um culto (data, e quem toca o quê), no formato usado nos textos do WhatsApp. */
function linhasDoItem(
  item: ItemEscalado,
  integrantes: Integrante[],
  instrumentos: Instrumento[]
): string[] {
  const linhas: string[] = [];
  const data = new Date(item.data);
  const dataFormatada = data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
  const ehDomingo = item.rotulo.startsWith("Domingo");
  linhas.push(ehDomingo ? `${dataFormatada} (Domingo)` : `${dataFormatada} — ${item.rotulo}`);
  linhas.push("");

  const { escalacao } = item;

  if (escalacao.solo) {
    const violaoIds = escalacao.atribuicoes["violao"] ?? [];
    const nome = violaoIds[0] ? nomeDe(violaoIds[0], integrantes) : "";
    linhas.push(`🎤🎸 ${nome} (solo)`);
  } else {
    const emojisUsados = new Set<string>();
    instrumentos.forEach((inst) => {
      const ids = escalacao.atribuicoes[inst.id] ?? [];
      ids.forEach((id) => {
        // se o emoji já apareceu antes no mesmo culto, adiciona o nome do
        // instrumento entre parênteses para não confundir (ex: violão x baixo)
        const repetido = emojisUsados.has(inst.emoji);
        emojisUsados.add(inst.emoji);
        const sufixo = repetido ? ` (${inst.nome.toLowerCase()})` : "";
        linhas.push(`${inst.emoji} ${nomeDe(id, integrantes)}${sufixo}`);
      });
    });
  }
  linhas.push("");
  return linhas;
}

export function gerarTextoWhatsApp(
  domingos: DomingoEscala[],
  integrantes: Integrante[],
  instrumentos: Instrumento[],
  mes: number,
  ano: number,
  cultosExtras: CultoExtra[] = []
): string {
  const linhas: string[] = [];
  linhas.push(`📅 Escala do Grupo de Louvor – ${MESES[mes - 1]}/${ano}`);
  linhas.push("");
  unificarItens(domingos, cultosExtras).forEach((item) => {
    linhas.push(...linhasDoItem(item, integrantes, instrumentos));
  });
  return linhas.join("\n").trim();
}

/** Texto de UM culto (o dia escolhido), para mandar no WhatsApp só aquela escala. */
export function gerarTextoWhatsAppDia(
  item: ItemEscalado,
  integrantes: Integrante[],
  instrumentos: Instrumento[]
): string {
  return ["📅 Escala do Grupo de Louvor", "", ...linhasDoItem(item, integrantes, instrumentos)]
    .join("\n")
    .trim();
}

/** Link que abre o WhatsApp (app no celular, WhatsApp Web no computador) com o texto pronto. */
export function linkCompartilharWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

export { MESES };
