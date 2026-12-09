-- Execute este arquivo no SQL Editor do Supabase. Pode ser executado mais de uma vez.
-- NÃO apaga nenhum dado.
--
-- 1) CURTIDAS NOS AVISOS: integrantes, Montadores e Líderes curtem um aviso; só o Líder e o
--    Montador veem QUEM curtiu.
-- 2) VISUALIZAÇÃO DA ESCALA: o app registra quando cada pessoa abre a escala; o Líder e o
--    Montador veem quem já visualizou.
-- Requer: migration_acesso_integrantes.sql, migration_playlists_avisos.sql e
-- migration_lembretes_push.sql já executadas (reaproveita as funções que identificam a pessoa).

create table if not exists public.aviso_curtidas (
  aviso_id uuid not null references public.avisos_equipe(id) on delete cascade,
  integrante_id text not null references public.integrantes(id) on delete cascade,
  criada_em timestamptz not null default now(),
  primary key (aviso_id, integrante_id)
);

create table if not exists public.escala_visualizacoes (
  integrante_id text primary key references public.integrantes(id) on delete cascade,
  primeira_em timestamptz not null default now(),
  ultima_em timestamptz not null default now(),
  vezes integer not null default 1
);

alter table public.aviso_curtidas enable row level security;
alter table public.escala_visualizacoes enable row level security;

-- Só Líder e Montador leem (para saber quem curtiu / visualizou). Ninguém grava direto:
-- as gravações passam pelas funções abaixo, que conferem quem é a pessoa.
do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('aviso_curtidas', 'escala_visualizacoes')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

create policy "equipe le curtidas" on public.aviso_curtidas
  for select to authenticated using (public.is_equipe());
create policy "equipe le visualizacoes" on public.escala_visualizacoes
  for select to authenticated using (public.is_equipe());

-- Funções internas (não são chamadas pelo app diretamente) -----------------------------------
create or replace function public.registrar_visualizacao_de(p_integrante_id text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_integrante_id is null then return; end if;
  insert into public.escala_visualizacoes as v (integrante_id)
  values (p_integrante_id)
  on conflict (integrante_id) do update
    set vezes = v.vezes + case when v.ultima_em < now() - interval '10 minutes' then 1 else 0 end,
        ultima_em = now();
end;
$$;

create or replace function public.curtir_aviso_de(p_integrante_id text, p_aviso_id uuid, p_curtir boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_total integer;
begin
  if not exists (select 1 from public.avisos_equipe where id = p_aviso_id) then
    return jsonb_build_object('ok', false, 'motivo', 'aviso_inexistente');
  end if;
  if coalesce(p_curtir, true) then
    insert into public.aviso_curtidas (aviso_id, integrante_id) values (p_aviso_id, p_integrante_id)
    on conflict do nothing;
  else
    delete from public.aviso_curtidas where aviso_id = p_aviso_id and integrante_id = p_integrante_id;
  end if;
  select count(*) into v_total from public.aviso_curtidas where aviso_id = p_aviso_id;
  return jsonb_build_object('ok', true, 'curtiu', coalesce(p_curtir, true), 'curtidas', v_total);
end;
$$;

revoke all on function public.registrar_visualizacao_de(text) from public, anon, authenticated;
revoke all on function public.curtir_aviso_de(text, uuid, boolean) from public, anon, authenticated;

-- Integrante (página /escala): nome + data de aniversário, igual ao acesso à escala.
create or replace function public.curtir_aviso(p_nome text, p_senha text, p_aviso_id uuid, p_curtir boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v jsonb := public.push_integrante_por_acesso(p_nome, p_senha);
begin
  if not coalesce((v->>'ok')::boolean, false) then
    return v;
  end if;
  return public.curtir_aviso_de(v->>'id', p_aviso_id, p_curtir);
end;
$$;

-- Líder/Montador logado: o e-mail do login precisa estar cadastrado em Integrantes.
create or replace function public.curtir_aviso_equipe(p_aviso_id uuid, p_curtir boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id text := public.push_integrante_do_login();
begin
  if v_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'sem_cadastro');
  end if;
  return public.curtir_aviso_de(v_id, p_aviso_id, p_curtir);
end;
$$;

create or replace function public.registrar_visualizacao_equipe()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id text := public.push_integrante_do_login();
begin
  if v_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'sem_cadastro');
  end if;
  perform public.registrar_visualizacao_de(v_id);
  return jsonb_build_object('ok', true);
end;
$$;

-- Qual integrante é o Líder/Montador logado (para marcar as curtidas dele na tela).
create or replace function public.meu_integrante_equipe()
returns text
language sql stable security definer set search_path = public as $$
  select public.push_integrante_do_login()
$$;

revoke all on function public.curtir_aviso(text, text, uuid, boolean) from public;
grant execute on function public.curtir_aviso(text, text, uuid, boolean) to anon, authenticated;
revoke all on function public.curtir_aviso_equipe(uuid, boolean) from public, anon;
grant execute on function public.curtir_aviso_equipe(uuid, boolean) to authenticated;
revoke all on function public.registrar_visualizacao_equipe() from public, anon;
grant execute on function public.registrar_visualizacao_equipe() to authenticated;
revoke all on function public.meu_integrante_equipe() from public, anon;
grant execute on function public.meu_integrante_equipe() to authenticated;

-- Função da página /escala: agora registra a visualização e devolve as curtidas dos avisos.
create or replace function public.escala_para_integrante(p_nome text, p_senha text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text := public.norm_texto(p_nome);
  v_senha text := regexp_replace(coalesce(p_senha, ''), '\D', '', 'g');
  v_achou record;
  v_escalas jsonb;
  v_txt text;
  v_pessoas jsonb;
  v_instrumentos jsonb;
  v_ordem jsonb := null;
  v_playlists jsonb;
  v_avisos jsonb;
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 or char_length(v_senha) <> 8 then
    return jsonb_build_object('ok', false, 'motivo', 'dados_invalidos');
  end if;

  -- Limite de tentativas (15 min): por nome e no total.
  delete from public.acesso_integrantes_falhas where tentou_em < now() - interval '1 day';
  if (select count(*) from public.acesso_integrantes_falhas
        where chave = v_nome and tentou_em > now() - interval '15 minutes') >= 8
     or (select count(*) from public.acesso_integrantes_falhas
        where tentou_em > now() - interval '15 minutes') >= 300 then
    return jsonb_build_object('ok', false, 'motivo', 'muitas_tentativas');
  end if;

  -- Nome (completo, de exibição ou só o primeiro nome) + data de aniversário.
  select i.id, coalesce(nullif(btrim(i.nome_exibicao), ''), i.nome) as nome
    into v_achou
  from public.integrantes i
  where i.ativo
    and i.data_aniversario is not null
    and to_char(i.data_aniversario, 'DDMMYYYY') = v_senha
    and (
      public.norm_texto(i.nome) = v_nome
      or public.norm_texto(i.nome_exibicao) = v_nome
      or split_part(public.norm_texto(i.nome), ' ', 1) = v_nome
    )
  limit 1;

  if not found then
    insert into public.acesso_integrantes_falhas (chave) values (v_nome);
    return jsonb_build_object('ok', false, 'motivo', 'credenciais_invalidas');
  end if;

  -- Registra que esta pessoa abriu a escala (o Líder/Montador vê quem já visualizou).
  perform public.registrar_visualizacao_de(v_achou.id);

  -- Escalas aprovadas/publicadas, só com o que o card usa (datas, títulos e ids).
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', e.id,
      'atualizadoEm', coalesce(e.payload->>'atualizadoEm', e.approved_at::text, e.created_at::text),
      'domingos', case when jsonb_typeof(e.payload->'domingos') = 'array' then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'data', d->>'data',
          'numero', d->'numero',
          'escalacao', jsonb_build_object(
            'solo', coalesce((d->'escalacao'->'solo') = 'true'::jsonb, false),
            'atribuicoes', case when jsonb_typeof(d->'escalacao'->'atribuicoes') = 'object'
                                then d->'escalacao'->'atribuicoes' else '{}'::jsonb end
          )
        )), '[]'::jsonb)
        from jsonb_array_elements(e.payload->'domingos') d
      ) else '[]'::jsonb end,
      'cultosExtras', case when jsonb_typeof(e.payload->'cultosExtras') = 'array' then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', x->>'id',
          'data', x->>'data',
          'titulo', x->>'titulo',
          'escalacao', jsonb_build_object(
            'solo', coalesce((x->'escalacao'->'solo') = 'true'::jsonb, false),
            'atribuicoes', case when jsonb_typeof(x->'escalacao'->'atribuicoes') = 'object'
                                then x->'escalacao'->'atribuicoes' else '{}'::jsonb end
          )
        )), '[]'::jsonb)
        from jsonb_array_elements(e.payload->'cultosExtras') x
      ) else '[]'::jsonb end
    ) order by e.created_at
  ), '[]'::jsonb)
  into v_escalas
  from public.escalas_aprovacao e
  where e.status in ('aprovada', 'publicada');

  -- Só as pessoas que aparecem nessas escalas. Aniversário: apenas dia e mês.
  v_txt := v_escalas::text;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id,
    'nome', i.nome,
    'nomeExibicao', i.nome_exibicao,
    'foto', i.foto,
    'ativo', true,
    'dataAniversario', case when i.data_aniversario is null then null
                            else '2000-' || to_char(i.data_aniversario, 'MM-DD') end
  )), '[]'::jsonb)
  into v_pessoas
  from public.integrantes i
  where strpos(v_txt, '"' || i.id || '"') > 0;

  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'emoji', s.emoji)), '[]'::jsonb)
  into v_instrumentos
  from public.instrumentos s;

  -- Playlists dos cultos (dos últimos 120 dias em diante).
  select coalesce(jsonb_agg(jsonb_build_object('data', pl.data, 'culto', pl.culto, 'url', pl.url)), '[]'::jsonb)
  into v_playlists
  from public.playlists_culto pl
  where pl.data >= v_hoje - 120;

  -- Avisos: aparecem no mês do evento e somem depois da data.
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'tipo', a.tipo, 'titulo', a.titulo, 'data', a.data,
    'horario', a.horario, 'local', a.local_descricao,
    'curtidas', (select count(*) from public.aviso_curtidas c where c.aviso_id = a.id),
    'curtiu', exists (select 1 from public.aviso_curtidas c where c.aviso_id = a.id and c.integrante_id = v_achou.id)
  ) order by a.data, a.horario nulls last), '[]'::jsonb)
  into v_avisos
  from public.avisos_equipe a
  where a.data >= v_hoje
    and date_trunc('month', a.data) = date_trunc('month', v_hoje::timestamp);

  -- Ordem das funções escolhida pelo líder (se a tabela existir).
  begin
    select p.valor into v_ordem from public.preferencias_app p where p.chave = 'ordem_funcoes';
  exception when others then
    v_ordem := null;
  end;

  return jsonb_build_object(
    'ok', true,
    'nome', v_achou.nome,
    'escalas', v_escalas,
    'integrantes', v_pessoas,
    'instrumentos', v_instrumentos,
    'ordemFuncoes', v_ordem,
    'playlists', v_playlists,
    'avisos', v_avisos
  );
end;
$$;

revoke all on function public.escala_para_integrante(text, text) from public;
grant execute on function public.escala_para_integrante(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
