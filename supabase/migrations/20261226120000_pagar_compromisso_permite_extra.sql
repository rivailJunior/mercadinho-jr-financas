-- pagar_compromisso now accepts payments on a bill that is already PAGO.
--
-- Real life has extra payments attached to a settled monthly bill — a 13th
-- salary or a severance alongside the regular "Funcionários" payment, for
-- example. The 'compromisso ja esta pago' guard blocked recording them.
--
-- Removing it is safe: renovar_compromissos_mensais still runs first, so a
-- PAGO row from an elapsed cycle rolls to the new month before the payment
-- lands. On a current-cycle PAGO bill the payment counts toward valor_pago
-- and the existing overpayment rule raises valor_efetivo to the real total
-- paid — the bill stays PAGO and the ledger records the extra outflow.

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

  v_devido := coalesce(v_compromisso.valor_efetivo_centavos, v_compromisso.valor_previsto_centavos);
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
  -- when the month changes. When the payment exceeds the registered amount,
  -- valor_efetivo rises to the real total paid — the registered value was
  -- an estimate, the actual payment is the truth.
  v_quitado := v_compromisso.valor_pago_centavos + p_valor_centavos >= v_devido;
  update public.compromissos_financeiros
  set valor_pago_centavos = valor_pago_centavos + p_valor_centavos,
      valor_efetivo_centavos = case
        when valor_pago_centavos + p_valor_centavos > v_devido
          then valor_pago_centavos + p_valor_centavos
        else valor_efetivo_centavos
      end,
      status = case
        when v_quitado then 'PAGO'::public.compromisso_status
        else 'PARCIALMENTE_PAGO'::public.compromisso_status
      end
  where id = p_compromisso_id;
end;
$$;

revoke execute on function public.pagar_compromisso(uuid, uuid, uuid, bigint, date, varchar) from anon;
