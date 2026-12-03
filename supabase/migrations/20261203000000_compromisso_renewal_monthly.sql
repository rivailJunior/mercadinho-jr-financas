-- Monthly bills now renew when the calendar month changes, not the moment
-- they are paid.
--
-- Before this migration, pagar_compromisso rolled a MENSAL compromisso to the
-- next cycle as soon as a payment covered the full amount — paying the card
-- invoice on the 20th immediately showed it as pending for next month. The
-- new behavior: a fully paid bill stays PAGO (with its valor_pago and current
-- vencimento) for the rest of the month; when the calendar month moves past
-- the bill's vencimento month, renovar_compromissos_mensais opens the next
-- cycle. The app calls it lazily on each financas page load, and
-- pagar_compromisso runs it first so a payment in a new month never hits a
-- stale PAGO row.
--
-- Payments also get a consistent description ("Pagamento <nome da conta>")
-- when the client sends none, keeping the ledger readable for history and
-- for bills later removed by a future CRUD.

create or replace function public.renovar_compromissos_mensais(
  p_estabelecimento_id uuid
)
returns void
language sql
as $$
  update public.compromissos_financeiros
  set valor_pago_centavos = 0,
      valor_efetivo_centavos = null,
      status = 'PENDENTE',
      vencimento = public.proximo_vencimento(
        coalesce(vencimento, current_date), dia_vencimento)
  where estabelecimento_id = p_estabelecimento_id
    and deleted_at is null
    and periodicidade = 'MENSAL'
    and vencimento is not null
    and date_trunc('month', vencimento) < date_trunc('month', current_date)
    -- Settled = payments cover the due amount, matching derivarStatus. Using
    -- the amounts (not the stored status) also renews rows left at
    -- PARCIALMENTE_PAGO by confirmarValorPagoCompromisso even though the paid
    -- total already reached the confirmed effective value.
    and valor_pago_centavos > 0
    and valor_pago_centavos >= coalesce(valor_efetivo_centavos, valor_previsto_centavos);
$$;

revoke execute on function public.renovar_compromissos_mensais(uuid) from anon;

-- pagar_compromisso: same settlement flow as before, but a full payment now
-- marks the bill PAGO and keeps the current cycle — the renewal happens at
-- month change via renovar_compromissos_mensais (also performed here so the
-- row is fresh even when the page was not loaded first).
create or replace function public.pagar_compromisso(
  p_estabelecimento_id uuid,
  p_compromisso_id uuid,
  p_conta_id uuid,
  p_valor_centavos bigint,
  p_data_referencia date default current_date,
  p_descricao varchar default null
)
returns void
language plpgsql
as $$
declare
  v_compromisso public.compromissos_financeiros%rowtype;
  v_devido bigint;
  v_pendente bigint;
  v_saldo bigint;
  v_consumo_reserva bigint;
  v_transferencia_id uuid;
  v_quitado boolean;
  v_descricao varchar;
begin
  if p_valor_centavos is null or p_valor_centavos <= 0 then
    raise exception 'valor_centavos deve ser positivo';
  end if;

  -- Roll any monthly bill whose cycle ended before this month so the payment
  -- never lands on a stale PAGO row from an elapsed cycle.
  perform public.renovar_compromissos_mensais(p_estabelecimento_id);

  select * into v_compromisso
  from public.compromissos_financeiros
  where id = p_compromisso_id and estabelecimento_id = p_estabelecimento_id and deleted_at is null
  for update;
  if not found then raise exception 'compromisso nao encontrado'; end if;
  if v_compromisso.status = 'PAGO' then raise exception 'compromisso ja esta pago'; end if;

  v_devido := coalesce(v_compromisso.valor_efetivo_centavos, v_compromisso.valor_previsto_centavos);
  v_pendente := v_devido - v_compromisso.valor_pago_centavos;
  if v_pendente <= 0 then raise exception 'compromisso sem saldo pendente'; end if;
  if p_valor_centavos > v_pendente then
    raise exception 'pagamento excede o saldo pendente do compromisso';
  end if;

  v_descricao := coalesce(p_descricao, 'Pagamento ' || v_compromisso.nome);

  perform 1 from public.contas_financeiras
  where id = p_conta_id and estabelecimento_id = p_estabelecimento_id
  for update;
  if not found then raise exception 'conta nao encontrada'; end if;

  select saldo_atual_centavos into v_saldo
  from public.v_saldos_contas
  where id = p_conta_id;
  if v_saldo < p_valor_centavos then raise exception 'saldo insuficiente na conta'; end if;

  if v_compromisso.destino_conta_id is not null then
    -- Internal settlement: money moves to another account of the business.
    if v_compromisso.destino_conta_id = p_conta_id then
      raise exception 'conta de origem e destino devem ser diferentes';
    end if;
    insert into public.transferencias
      (estabelecimento_id, conta_origem_id, conta_destino_id, valor_centavos, data_referencia, descricao)
    values
      (p_estabelecimento_id, p_conta_id, v_compromisso.destino_conta_id, p_valor_centavos,
       p_data_referencia, v_descricao)
    returning id into v_transferencia_id;

    insert into public.movimentacoes_financeiras
      (estabelecimento_id, conta_id, tipo, natureza, valor_centavos, data_referencia,
       transferencia_id, compromisso_id, descricao)
    values
      (p_estabelecimento_id, p_conta_id, 'SAIDA', 'TRANSFERENCIA', p_valor_centavos,
       p_data_referencia, v_transferencia_id, p_compromisso_id, v_descricao),
      (p_estabelecimento_id, v_compromisso.destino_conta_id, 'ENTRADA', 'TRANSFERENCIA',
       p_valor_centavos, p_data_referencia, v_transferencia_id, p_compromisso_id, v_descricao);
  else
    -- External settlement: money leaves the business as a liquidation,
    -- never as a new operational expense.
    insert into public.movimentacoes_financeiras
      (estabelecimento_id, conta_id, tipo, natureza, valor_centavos, data_referencia,
       compromisso_id, descricao)
    values
      (p_estabelecimento_id, p_conta_id, 'SAIDA', 'LIQUIDACAO_COMPROMISSO', p_valor_centavos,
       p_data_referencia, p_compromisso_id, v_descricao);
  end if;

  -- Release the linked reserve's earmark up to the paid amount, recording
  -- which commitment consumed it.
  if v_compromisso.reserva_id is not null then
    select least(p_valor_centavos, valor_atual_centavos) into v_consumo_reserva
    from public.reservas_financeiras
    where id = v_compromisso.reserva_id
      and estabelecimento_id = p_estabelecimento_id
      and deleted_at is null
    for update;

    if v_consumo_reserva is not null and v_consumo_reserva > 0 then
      update public.reservas_financeiras
      set valor_atual_centavos = valor_atual_centavos - v_consumo_reserva
      where id = v_compromisso.reserva_id;

      insert into public.movimentacoes_reservas
        (estabelecimento_id, reserva_id, tipo, valor_centavos, data_referencia,
         compromisso_id, descricao)
      values
        (p_estabelecimento_id, v_compromisso.reserva_id, 'RETIRADA', v_consumo_reserva,
         p_data_referencia, p_compromisso_id, v_descricao);
    end if;
  end if;

  -- Full payment marks the bill PAGO and keeps its cycle; renewal happens
  -- when the month changes.
  v_quitado := v_compromisso.valor_pago_centavos + p_valor_centavos >= v_devido;
  update public.compromissos_financeiros
  set valor_pago_centavos = valor_pago_centavos + p_valor_centavos,
      status = case
        when v_quitado then 'PAGO'::public.compromisso_status
        else 'PARCIALMENTE_PAGO'::public.compromisso_status
      end
  where id = p_compromisso_id;
end;
$$;

revoke execute on function public.pagar_compromisso(uuid, uuid, uuid, bigint, date, varchar) from anon;
