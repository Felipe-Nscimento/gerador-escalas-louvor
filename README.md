# Gerador de Escalas de Louvor

Aplicativo para gerar e organizar escalas mensais do grupo de louvor. Funciona
100% offline com **LocalStorage** — e, se você conectar um projeto Supabase
(veja abaixo), o líder consegue revisar, editar e aprovar a escala remotamente,
de qualquer aparelho.

## Como rodar

```bash
npm install
npm run dev
```

Acesse http://localhost:3000

Para gerar uma versão de produção (mais rápida):

```bash
npm run build
npm run start
```

## Como usar

1. **Instrumentos** — cadastre as funções que existem no seu grupo (Voz, Violão,
   Teclado, Bateria, Baixo já vêm por padrão; adicione outras como Percussão,
   Segunda voz, Violino etc.). Marque como **obrigatório** o que a geração
   automática deve sempre tentar preencher.
2. **Integrantes** — cadastre cada pessoa e marque quais instrumentos ela toca.
3. **Configurações** — mês, ano, quantidade de domingos, domingo do solo e as
   regras gerais.
4. **Escala** — clique em **Gerar escala**. Cada função aceita **mais de uma
   pessoa**: use "+ adicionar" para abrir um segundo (ou terceiro) seletor na
   mesma função, e o ícone de lixeira para remover um deles.
   - **Surpreenda-me**: gera uma combinação totalmente nova, mantendo as regras.
   - **Restaurar original**: desfaz edições manuais e volta à geração automática.
   - **Adicionar culto extra**: inclui um culto avulso em qualquer dia da semana
     (vigília, culto de oração, culto de jovens etc.), com escalação própria.
   - **Salvar**: guarda a escala como rascunho neste aparelho.
   - **Exportar PDF**: abre a caixa de impressão do navegador — "Salvar como PDF".
5. **Histórico** — rascunhos deste aparelho e (se configurado) as escalas
   enviadas para aprovação remota.

### Fluxo de aprovação

Sem Supabase configurado, a aprovação é só local: **Aprovar aqui** /
**Cancelar aprovação**, no mesmo aparelho.

Com Supabase configurado e você logado:

- **Enviar para o líder** manda a escala para a nuvem com status
  **Aguardando aprovação**.
- O líder entra com a própria conta em **qualquer aparelho** (aba Histórico →
  Aprovação remota) e vê a escala na lista.
- Ele pode **editar** qualquer posição direto ali — inclusive adicionar mais
  gente na mesma função — antes de decidir:
  - **Aprovar**: trava a escala (só o líder pode mexer depois disso) e libera
    o botão "Copiar para WhatsApp" para quem montou.
  - **Devolver**: manda de volta para ajustes, com um motivo — o status vira
    "Devolvida" e quem montou pode editar e reenviar.
- Ao copiar para o WhatsApp uma escala aprovada, ela é marcada automaticamente
  como **Publicada**.

### Configurar o Supabase (opcional, para aprovação remota)

1. Crie um projeto em [supabase.com](https://supabase.com) (grátis).
2. No **SQL Editor** do projeto, rode o arquivo `supabase/schema.sql` deste
   repositório — ele cria as tabelas `escalas_aprovacao` e `profiles`, com as
   políticas de segurança (RLS) já configuradas.
3. Em **Project Settings → API**, copie a **Project URL** e a **anon public
   key**.
4. Copie `.env.local.example` para `.env.local` e preencha as duas variáveis.
   Ao publicar no Vercel, configure as mesmas duas variáveis em
   **Settings → Environment Variables**.
5. Cada pessoa (montador e líder) cria a própria conta pelo formulário de
   e-mail/senha dentro do app (aba Histórico). Toda conta nova entra como
   `montador`.
6. Para transformar alguém em líder, rode no SQL Editor (com o UUID da conta
   dela, visível em **Authentication → Users**):
   ```sql
   update public.profiles set role='lider', nome='Nome do Líder' where id='UUID_DO_USUARIO';
   ```

Sem essas variáveis configuradas, o app funciona normalmente offline — só a
aprovação remota fica desligada (o aviso aparece na aba Escala/Histórico).

### Integrantes na nuvem (opcional)

Com o Supabase já configurado (passo acima), rode também o arquivo
`supabase/migration_integrantes.sql` no SQL Editor — ele cria a tabela
`integrantes`. A partir daí, assim que você entrar com sua conta, o app
migra automaticamente (uma única vez, sem duplicar) os integrantes que já
estavam cadastrados neste aparelho para o Supabase, preservando o id de
cada um — escalas antigas continuam funcionando normalmente. Sem essa
tabela ou sem login, o cadastro de integrantes continua 100% local, como
sempre foi.

### Instrumentos na nuvem (opcional)

Mesma ideia: rode `supabase/migration_instrumentos.sql` no SQL Editor pra
criar a tabela `instrumentos`. Ao entrar com sua conta, os instrumentos já
cadastrados neste aparelho (inclusive os padrão) migram automaticamente,
preservando o id de cada um — o que os integrantes têm marcado em
`funcoes` continua apontando pro instrumento certo. Sem essa tabela ou sem
login, o cadastro de instrumentos continua 100% local.

### Lembretes no celular (notificação push)

Quem está escalado na semana recebe uma notificação no celular lembrando da escala e de estudar as
músicas (e avisando se a playlist já está no app). O aviso é enviado **uma vez por culto**, todo dia
às 8h (horário de Fortaleza), para quem está escalado de hoje até o domingo da semana.

- **Integrantes** ativam em `/escala` (cartão "Lembretes no celular"). **Líder e Montador** ativam
  na aba Escala do app (o e-mail do login precisa estar cadastrado em Integrantes).
- **iPhone**: funciona só depois de "Adicionar à Tela de Início" (iOS 16.4 ou mais novo). No Android
  funciona direto no Chrome.
- Ao sair (`Sair`) em `/escala`, os lembretes são desligados naquele aparelho.

Configuração (uma vez):

1. No Supabase, rode `supabase/migration_lembretes_push.sql` e depois o `insert` do segredo que está
   no final do arquivo (um texto aleatório de 32+ caracteres).
2. Gere as chaves de envio: `npx web-push generate-vapid-keys`.
3. Na Vercel (Settings → Environment Variables) cadastre, nos 3 ambientes:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = chave pública gerada
   - `VAPID_PRIVATE_KEY` = chave privada gerada (**nunca** coloque no código)
   - `VAPID_SUBJECT` = `mailto:` + seu e-mail real
   - `CRON_SECRET` = **o mesmo segredo** do passo 1
4. Faça um novo deploy (as variáveis só valem depois dele). O agendamento diário está em `vercel.json`.
5. Para testar sem enviar nada, abra no terminal:
   `curl -H "Authorization: Bearer SEU_CRON_SECRET" "https://SEU-SITE.vercel.app/api/lembretes?simular=1"`
   — mostra quem receberia e com qual texto.

### Abertura temática das datas comemorativas

Ao abrir a aba **Escala**, no mês de cada data, toca uma animação de cerca de 5 segundos (e some sozinha).
Toca **toda vez que a aba Escala é aberta**; tocar na tela ou em "Pular" encerra na hora. Quem usa
"reduzir movimento" no celular vê só a mensagem.

| Mês | Abertura |
|---|---|
| Janeiro | Ano Novo (fogos e confetes) |
| Março ou abril | Páscoa (ovos e coelho; o app calcula em que mês cai a Páscoa de cada ano) |
| Julho | Férias (sol, ondas e praia) |
| Setembro | Independência do Brasil (bandeira e confetes) |
| Outubro | Dia das Crianças (balões e estrelas) |
| Novembro | Proclamação da República (raios verde e amarelo, "Ordem e Progresso") |
| Dezembro | Natal (neve e luzinhas) |

Código: `lib/datasComemorativas.ts` (qual tema em cada mês), `lib/animacoesTema.ts` (os desenhos) e
`components/AberturaTematica.tsx` (a tela). Para voltar a tocar só uma vez por mês, é preciso
reintroduzir o controle em `components/AberturaTematica.tsx`.

### Instalar como aplicativo no celular

O app tem um manifesto e funciona offline, então dá pra instalar como um app
de verdade:

- **Android (Chrome)**: abra o site publicado (ex: Vercel) → menu (⋮) →
  "Adicionar à tela inicial" ou "Instalar app".
- **iPhone (Safari)**: abra o site → toque no ícone de compartilhar →
  "Adicionar à Tela de Início".

Depois de instalado, ele abre em tela cheia com ícone próprio, sem a barra do
navegador.

## Observação sobre os dados

Integrantes, instrumentos, configurações e rascunhos ficam no LocalStorage do
navegador (por aparelho). Escalas enviadas para aprovação remota ficam também
no seu banco Supabase, protegidas por RLS: qualquer pessoa autenticada pode
ler, mas só quem criou (enquanto não aprovada) ou o líder pode editar.

## Stack

Next.js 14 · React 18 · TypeScript · Tailwind CSS · lucide-react · Supabase (auth + Postgres, opcional)
