-- 2026-12-11(사장님): 모든 구매 5% 적립 (purchase_cashback)
--   - 결제완료(카드완료/무통장 입금확인)된 KR 회원 주문마다 total_amount × 5% 를 profiles.mileage 에 적립
--   - 첫결제 20%(매월) / 생애첫 100% 페이백은 그대로 유지, 5% 는 추가로 중복 지급 (사장님 결정)
--   - 시행 시점(2026-12-11 12:00 KST) 이후 생성 주문만 (소급 X)
--   - 주문당 1회 (ref=주문id). 회수 후 재지급 없음(자가치유 무한루프 함정 회피, first_purchase 교훈)
--   - 취소/미결제 전환 시 reverse_cancelled_cashback_run 이 당월분 회수 (event_type 목록에 추가)
--   - 소멸: 기존 monthly_coupon_reset 크론(매월 말일 23:50 KST)이 mileage 전액 소멸 → 그대로 적용
--   - 사용 한도: 결제창(simple_order.js) 구매금액의 5% + 1회 최대 5만원 (기존 유지, 사장님 결정)
CREATE OR REPLACE FUNCTION public.purchase_cashback_run()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _granted int := 0; _amt int := 0; _rec record;
begin
  for _rec in
    select o.user_id uid, o.id oid, o.total_amount tot
    from orders o
    where o.user_id is not null
      and coalesce(o.site_code,'KR') = 'KR'
      and o.created_at >= '2026-12-11 12:00:00+09'::timestamptz
      and o.status not in ('결제대기','임시작성','취소됨','취소','삭제됨','삭제','deleted','trash','관리자차단')
      and o.payment_method is not null
      and o.payment_method not in ('포인트','예치금','블로그체험단쿠폰')
      and o.payment_method not ilike '%실패%'
      and o.payment_status ilike '%결제완료%'
      and coalesce(o.total_amount,0) > 0
      and not exists (
        select 1 from reward_events re
        where re.user_id=o.user_id and re.event_type='purchase_cashback' and re.ref=o.id::text)
  loop
    _amt := floor(coalesce(_rec.tot,0) * 0.05)::int;
    if _amt > 0 then
      insert into reward_events(user_id, event_type, mileage_delta, credit_delta, ref)
        values (_rec.uid, 'purchase_cashback', _amt, 0, _rec.oid::text);
      update profiles set mileage = coalesce(mileage,0) + _amt where id = _rec.uid;
      insert into wallet_logs(user_id, type, amount, description)
        values (_rec.uid, 'purchase_cashback', _amt, '##PURCHASE_5PCT## 5% order ' || _rec.oid);
      _granted := _granted + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'granted', _granted);
end $function$;

REVOKE ALL ON FUNCTION public.purchase_cashback_run() FROM PUBLIC, anon, authenticated;

-- 회수 크론: purchase_cashback 도 회수 대상에 추가
CREATE OR REPLACE FUNCTION public.reverse_cancelled_cashback_run()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _rev int := 0; _amt int := 0; _rec record;
begin
  for _rec in
    select re.user_id uid, re.mileage_delta amt, re.ref oid
    from reward_events re
    join orders o on o.id::text = re.ref
    where re.event_type in ('first_purchase_cashback','first_ever_cashback','purchase_cashback')
      and coalesce(re.mileage_delta,0) > 0
      and to_char(re.created_at at time zone 'Asia/Seoul','YYYY-MM')
          = to_char(now() at time zone 'Asia/Seoul','YYYY-MM')
      and ( o.status in ('취소됨','취소','삭제됨','삭제','deleted','trash','관리자차단')
            or coalesce(o.payment_status,'') not ilike '%결제완료%' )
      and not exists (
        select 1 from reward_events r2
        where r2.event_type = 'cashback_reversed' and r2.ref = re.ref and r2.user_id = re.user_id
          and r2.mileage_delta = -re.mileage_delta
      )
  loop
    _amt := _rec.amt;
    update profiles set mileage = greatest(0, coalesce(mileage,0) - _amt) where id = _rec.uid;
    insert into reward_events(user_id, event_type, mileage_delta, credit_delta, ref)
      values (_rec.uid, 'cashback_reversed', -_amt, 0, _rec.oid);
    insert into wallet_logs(user_id, type, amount, description)
      values (_rec.uid, 'cashback_reversed', -_amt, '##CASHBACK_REVERSED## 미결제/취소 페이백 회수 (주문 ' || _rec.oid || ')');
    _rev := _rev + 1;
  end loop;
  return jsonb_build_object('ok', true, 'reversed', _rev);
end $function$;

do $$ begin perform cron.unschedule('purchase-cashback-5pct'); exception when others then null; end $$;
select cron.schedule('purchase-cashback-5pct','*/10 * * * *','select public.purchase_cashback_run();');
