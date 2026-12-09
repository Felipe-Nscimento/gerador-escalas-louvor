import { ResultadoCurtida } from "./extrasEscalaRemoto";

const MOTIVOS: Record<string, string> = {
  credenciais_invalidas: "Entre de novo na escala para curtir.",
  dados_invalidos: "Entre de novo na escala para curtir.",
  muitas_tentativas: "Muitas tentativas. Aguarde alguns minutos.",
  aviso_inexistente: "Esse aviso não existe mais.",
  sem_cadastro: "Seu e-mail de login não está ligado a um integrante, então não dá para registrar a curtida.",
  sem_conexao: "Não foi possível curtir agora. Confira a conexão e tente de novo.",
  nao_configurado: "O acesso ainda não está disponível. Fale com o líder.",
};

/** Texto amigável para quando curtir um aviso não deu certo. */
export function mensagemDeCurtida(motivo: string): string {
  return MOTIVOS[motivo] ?? "Não foi possível curtir agora. Tente de novo.";
}

/** Converte a resposta de curtir em dados prontos, ou lança um erro com texto amigável. */
export function curtidaOuErro(r: ResultadoCurtida): { curtiu: boolean; curtidas: number } {
  if (!r.ok) throw new Error(mensagemDeCurtida(r.motivo));
  return { curtiu: r.curtiu, curtidas: r.curtidas };
}
