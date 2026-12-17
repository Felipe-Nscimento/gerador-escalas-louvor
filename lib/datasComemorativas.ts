/** Datas comemorativas que ganham uma abertura animada na aba Escala, no mês em que acontecem. */
export type TemaId = "natal" | "ano_novo" | "pascoa" | "ferias" | "independencia" | "criancas" | "republica";

export interface TemaComemorativo {
  emoji: string;
  titulo: string;
  subtitulo: string;
  /** Degradê do fundo da abertura. */
  fundo: [string, string];
  /** Cor do texto da legenda. */
  texto: string;
}

export function textosDoTema(tema: TemaId, ano: number): TemaComemorativo {
  switch (tema) {
    case "natal":
      return { emoji: "🎄", titulo: "Feliz Natal!", subtitulo: "Cristo nasceu. Venha adorar.", fundo: ["#0b2a4a", "#14532d"], texto: "#ffffff" };
    case "ano_novo":
      return { emoji: "🎆", titulo: "Feliz Ano Novo!", subtitulo: `Que ${ano} seja de muita graça.`, fundo: ["#050816", "#1b1f4b"], texto: "#ffffff" };
    case "pascoa":
      return { emoji: "🐰", titulo: "Feliz Páscoa!", subtitulo: "Ele vive! Aleluia!", fundo: ["#f3e8ff", "#fde4ec"], texto: "#4a2a5c" };
    case "ferias":
      return { emoji: "🏖️", titulo: "Boas férias!", subtitulo: "Descanse e volte renovado.", fundo: ["#38bdf8", "#0ea5e9"], texto: "#ffffff" };
    case "independencia":
      return { emoji: "🇧🇷", titulo: "7 de Setembro", subtitulo: "Independência do Brasil", fundo: ["#14532d", "#0a2a6b"], texto: "#ffffff" };
    case "criancas":
      return { emoji: "🎈", titulo: "Feliz Dia das Crianças!", subtitulo: "Deixai vir a mim os pequeninos.", fundo: ["#7c3aed", "#f97316"], texto: "#ffffff" };
    case "republica":
      return { emoji: "⭐", titulo: "15 de Novembro", subtitulo: "Proclamação da República", fundo: ["#06214d", "#0a4d2b"], texto: "#ffffff" };
  }
}

/** Domingo de Páscoa (calendário gregoriano). `mes` vai de 1 a 12. */
export function pascoa(ano: number): { mes: number; dia: number } {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return { mes, dia };
}

/** Qual abertura toca no mês da data informada (ou null se o mês não tem data comemorativa). */
export function temaDoMes(data: Date): TemaId | null {
  const mes = data.getMonth() + 1;
  switch (mes) {
    case 1:
      return "ano_novo";
    case 3:
    case 4:
      return pascoa(data.getFullYear()).mes === mes ? "pascoa" : null;
    case 7:
      return "ferias";
    case 9:
      return "independencia";
    case 10:
      return "criancas";
    case 11:
      return "republica";
    case 12:
      return "natal";
    default:
      return null;
  }
}

/** Identifica "esta abertura neste mês": serve para tocar só uma vez por mês em cada aparelho. */
export function chaveDaAbertura(data: Date, tema: TemaId): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}:${tema}`;
}
