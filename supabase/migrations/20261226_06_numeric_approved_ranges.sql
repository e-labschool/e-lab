-- e-Lab approved numeric audit proposal ADAPTIVE-RANGE-20261226.
-- No original answer values or markschemes appear in this migration.
-- Applies ONLY the 32 reviewed proposals, with snapshot guards and rerun safety.
-- Run engine 05 first. If any source changed since review, stop and re-audit.
begin;
create temporary table elab_numeric_range_plan (
 source text, item_id text, part_id text, action text, mode text, amount numeric, unit text,
 before_key text, after_key text, scheme_hash text, content_hash text,
 primary key(source,item_id,part_id)
) on commit drop;
insert into elab_numeric_range_plan values
  ('BANK','EL-S1-2-034','b','PROPOSE RANGE','absolute',0.1,'','bcec8d4b7237b47619ceec32d22f64c9','5b829af0f8d98277a2403a565d0af8fa','41ecc10ccd3e95d74255a98b91670da2','927480d5fe493c4407015b8e3ad90de6'),
  ('BANK','PILOT-S1-1-004','','PROPOSE UNIT ONLY','',null,'K','9d7b18afc97b005490a9eb4732013dc6','c809e25b4762bb7f80d00ceb92fc14ab','3488ce016f41cb7fae76f0f74989669d','4a6ec860b1dbb1d9d96ec2ca0d7bb76e'),
  ('BANK','EL-R3-2-003','','PROPOSE NUMERIC TYPE','absolute',0,'','5e04c87f4739d90f0bf2ccc62b9020ca','bd7bcd993b503c893da1ba37a1070bf1','69db28313d2c25038168d03cce214695','e554ff3987834455559e877c983a1b85'),
  ('BANK','EL-R3-2-004','','PROPOSE NUMERIC TYPE','absolute',0,'','ac0dbf9875a9551387b1a54c792e00fb','69ab7a7696e3f5d896f72b0398f8e946','2955f0424f15a2e3e192e9255cc9d2cf','0be62d68a9e388969a36f9986a02fa74'),
  ('BANK','EL-R3-2-015','','PROPOSE NUMERIC TYPE','absolute',0,'','975ed682ab5371c52f7d57d0bef53038','508f9295c525494cec36880fb7788b0d','1fc95b1be89a75a8384644dceca5d2db','d82a731235463403feb51ccbd17e9d1f'),
  ('BANK','EL-R3-2-016','','PROPOSE NUMERIC TYPE','absolute',0,'','ce9639c691423d8866df793d92c52427','671f4c7a06a6a0406c067f505eae763c','6700e1861e3c9761163f4474e643f098','ec372dd0899e80484fe9892d6c7bb305'),
  ('BANK','EL-S1-1-035','a','PROPOSE RANGE','percent',1,'','a1e3da60056f5652a1593888696b500f','5b1b8e86d6c7e9ae0a2f65df96c74a58','58cdb3d926b32763e44ccc9f3b4991a1','6503503b3b912bd7aaf717b134ee9d6f'),
  ('BANK','EL-S1-1-035','b','PROPOSE RANGE','percent',1,'','a1e3da60056f5652a1593888696b500f','5b1b8e86d6c7e9ae0a2f65df96c74a58','58cdb3d926b32763e44ccc9f3b4991a1','6503503b3b912bd7aaf717b134ee9d6f'),
  ('BANK','EL-S1-2-026','a','PROPOSE RANGE','percent',1,'','d1ab9fc2e0b95baf3ea8c4f1c88d11f7','7d2de4262fcc8d5a8af3a6b1bb35923b','cbd5b78043762c0e630ccb68cc5fbd6a','579b2ec8f8e15191917c52b12d8d064d'),
  ('BANK','EL-S1-2-026','b','PROPOSE RANGE','absolute',0.1,'','d1ab9fc2e0b95baf3ea8c4f1c88d11f7','7d2de4262fcc8d5a8af3a6b1bb35923b','cbd5b78043762c0e630ccb68cc5fbd6a','579b2ec8f8e15191917c52b12d8d064d'),
  ('BANK','EL-S1-2-030','b','PROPOSE RANGE','absolute',0.1,'','6a6f83e4dd37eca882d4ecf5e821c760','de1f69d9028d41babb972fd53f00a3d2','184cdfe4fc70ac56ac42f2f631fac90d','93d60ed3f577f78e0388cdf0c6b63e07'),
  ('BANK','EL-S1-2-039','b','PROPOSE RANGE','absolute',0.1,'','00f6ee5f11771e53c7dae0345a04352d','50b6bf412cdd4fa4a428c007c3ec3d32','0b60de9aa6827f35ad7b18345806aa9e','928154eee90448b16dc8a12752f5e618'),
  ('BANK','EL-S1-3-040','a','PROPOSE RANGE','percent',1,'','3290ac19113652800deddc66b258d9c5','074d289dd43d7d8fdff39f473df352d7','310ace537a23654035f96611a0047c8a','bc1ea020bad301ade9d49d633320e625'),
  ('BANK','EL-S1-3-040','b','PROPOSE RANGE','percent',1,'','3290ac19113652800deddc66b258d9c5','074d289dd43d7d8fdff39f473df352d7','310ace537a23654035f96611a0047c8a','bc1ea020bad301ade9d49d633320e625'),
  ('BANK','EL-S1-4-016','a','PROPOSE RANGE','percent',1,'','e7168a84058b66ca971c43e7cf76773b','114db43ce06c8ec7f399f77d30b07c4d','32c30bc8f8961aea485846d2b4ba8f7a','66616dfe96025ceffd8699ba1d37442f'),
  ('BANK','EL-S1-4-016','b','PROPOSE RANGE','percent',1,'','e7168a84058b66ca971c43e7cf76773b','114db43ce06c8ec7f399f77d30b07c4d','32c30bc8f8961aea485846d2b4ba8f7a','66616dfe96025ceffd8699ba1d37442f'),
  ('BANK','EL-S1-4-021','a','PROPOSE RANGE','percent',1,'','ce2d300062789618a7fbfc36a276fae3','c4a97453c71fb934f5ba985d3ae85337','cc72522036a0abbafdcc5472fadbf681','368493a45e092deb1236d1690a6c5d93'),
  ('BANK','EL-S1-4-021','b','PROPOSE RANGE','percent',1,'','ce2d300062789618a7fbfc36a276fae3','c4a97453c71fb934f5ba985d3ae85337','cc72522036a0abbafdcc5472fadbf681','368493a45e092deb1236d1690a6c5d93'),
  ('BANK','EL-S1-4-022','a','PROPOSE RANGE','percent',1,'','2f9ac3c7caabcdeaa9fb0ca6ca1f8f1d','415378e0573111ed14c0bed73b35c294','da86b5f01d96c5e67a9ebe453929c713','bd15ce46be14fc58d623306cf5a377d6'),
  ('BANK','EL-S1-4-022','b','PROPOSE RANGE','percent',1,'','2f9ac3c7caabcdeaa9fb0ca6ca1f8f1d','415378e0573111ed14c0bed73b35c294','da86b5f01d96c5e67a9ebe453929c713','bd15ce46be14fc58d623306cf5a377d6'),
  ('BANK','EL-S1-4-024','a','PROPOSE RANGE','percent',1,'','f35a851e137f803b4f1a5f2657b214f6','dab6fe5736f27d53f504ef04ede6d6c9','49fec08be5af330f4a7520736d02d661','0c6b73adc6a095b77fa9907e16d9a8e2'),
  ('BANK','EL-S1-4-024','b','PROPOSE RANGE','percent',1,'','f35a851e137f803b4f1a5f2657b214f6','dab6fe5736f27d53f504ef04ede6d6c9','49fec08be5af330f4a7520736d02d661','0c6b73adc6a095b77fa9907e16d9a8e2'),
  ('BANK','EL-S1-4-040','a','PROPOSE RANGE','percent',1,'','b4060c9c0f6dda50b4cc161dacbe1c81','8ec27df14b530ca4bd01aa8771225bd2','db1eaad5702f822517995aaa4729a22c','8cf656776bc1c86828b9e11eba8f95fd'),
  ('BANK','EL-S1-4-040','b','PROPOSE RANGE','percent',1,'','b4060c9c0f6dda50b4cc161dacbe1c81','8ec27df14b530ca4bd01aa8771225bd2','db1eaad5702f822517995aaa4729a22c','8cf656776bc1c86828b9e11eba8f95fd'),
  ('BANK','EL-S1-4-040','c','PROPOSE RANGE','percent',1,'','b4060c9c0f6dda50b4cc161dacbe1c81','8ec27df14b530ca4bd01aa8771225bd2','db1eaad5702f822517995aaa4729a22c','8cf656776bc1c86828b9e11eba8f95fd'),
  ('BANK','EL-S1-5-036','a','PROPOSE RANGE','percent',1,'','0dcbb5306a35c847dfc6fe278d59edaf','c7b89d969968bfabda87806e40923e28','fd05315e05c431643db100a0482c1347','aa1022b5e9f4efa379d01f7850bf1a27'),
  ('BANK','EL-S1-5-036','b','PROPOSE RANGE','percent',1,'','0dcbb5306a35c847dfc6fe278d59edaf','c7b89d969968bfabda87806e40923e28','fd05315e05c431643db100a0482c1347','aa1022b5e9f4efa379d01f7850bf1a27'),
  ('BANK','EL-S1-5-040','a','PROPOSE RANGE','percent',1,'','8c0a1cd61a8bb44f4363a9735b009370','a6e0153543e99248aca8b64a6b74597d','28beae076e64958f489d95a425c0596c','d59f95c555e5167e12eb239f3ddbd7ef'),
  ('BANK','EL-S1-5-040','b','PROPOSE RANGE','percent',1,'','8c0a1cd61a8bb44f4363a9735b009370','a6e0153543e99248aca8b64a6b74597d','28beae076e64958f489d95a425c0596c','d59f95c555e5167e12eb239f3ddbd7ef'),
  ('LESSON_MANUAL','4c075971-e919-4c16-b155-3c4d3b7631d3','','PROPOSE NUMERIC TYPE','absolute',0,'','0903d29fd0129d5ccd964c51dbc9fe4b','85701637a02fe4119b26bcfcfd093d5b','37a6259cc0c1dae299a7866489dff0bd','0c24e2b8613555ae0ca50c200f6ed788'),
  ('LESSON_MANUAL','66e3d72c-29d7-4132-bec5-a350076e5927','','PROPOSE NUMERIC TYPE','absolute',0,'','6dbcba9d56b55ab1882e120c358c9823','a9c957ab0014f73ad07e70b4d1387ea7','37a6259cc0c1dae299a7866489dff0bd','3a23f25888f5d239d9cfa3fe041e09f9'),
  ('LESSON_MANUAL','aa82230c-8e40-4271-93ed-e4dcc26853af','','PROPOSE NUMERIC TYPE','percent',1,'mol','043d511f7808a4ead373813b5a031015','de6509d9414ecdb4093affcaec1515ad','37a6259cc0c1dae299a7866489dff0bd','5d449a8f25042909e89f8893d9901ce5');
do $migration$
declare g record; p record; old_key jsonb; new_key jsonb; old_scheme jsonb;
 content jsonb; item jsonb; ix integer; matches integer; changed integer:=0; skipped integer:=0;
begin
 if (select count(*) from elab_numeric_range_plan)<>32 then raise exception 'Unexpected range plan size'; end if;
 if exists(select 1 from elab_numeric_range_plan where item_id='EL-S1-2-040') then raise exception 'Protected question must not change'; end if;
 for g in select source,item_id,before_key,after_key,scheme_hash,content_hash from elab_numeric_range_plan
          group by source,item_id,before_key,after_key,scheme_hash,content_hash order by source,item_id loop
  -- Lock public question first, then private key: same lock order as admin save.
  if g.source='BANK' then
   select to_jsonb(q) into strict content from public.questions q where q.id=g.item_id for update;
   select s.correct_answer_data,s.markscheme into strict old_key,old_scheme from public.question_secrets s where s.question_id=g.item_id for update;
  elsif g.source='LESSON_MANUAL' then
   select to_jsonb(q) into strict content from public.learn_manual_questions q where q.id=g.item_id::uuid for update;
   select s.correct_answer_data,s.markscheme into strict old_key,old_scheme from public.learn_manual_question_secrets s where s.manual_question_id=g.item_id::uuid for update;
  else raise exception 'Unknown source %',g.source;
  end if;
  if md5(coalesce(old_scheme::text,'null'))<>g.scheme_hash then raise exception 'Markscheme changed: %; re-audit before installing',g.item_id; end if;
  if md5(coalesce(old_key::text,'null'))=g.after_key then skipped:=skipped+1; continue; end if;
  if md5(content::text)<>g.content_hash or md5(coalesce(old_key::text,'null'))<>g.before_key then
   raise exception 'Snapshot changed: %; re-audit before installing',g.item_id;
  end if;
  new_key:=old_key;
  for p in select * from elab_numeric_range_plan where source=g.source and item_id=g.item_id order by part_id loop
   if p.part_id<>'' then
    select count(*),min((n-1)::integer) into matches,ix
     from jsonb_array_elements(new_key->'parts') with ordinality a(v,n) where v->>'part'=p.part_id;
    if matches<>1 then raise exception 'Part mapping changed: %/%',g.item_id,p.part_id; end if;
    item:=new_key#>array['parts',ix::text];
   else item:=new_key;
   end if;
   if p.action='PROPOSE NUMERIC TYPE' then
    if item->>'type'<>'text' then raise exception 'Unexpected prior kind: %',g.item_id; end if;
    item:=item||'{"type":"numeric"}'::jsonb;
   end if;
   if p.mode<>'' then
    if item ?| array['tolerance','absoluteTolerance','numericRange'] then raise exception 'Existing custom range: %/%',g.item_id,p.part_id; end if;
    item:=item||jsonb_build_object('numericRange',jsonb_build_object('mode',p.mode,'value',p.amount));
   end if;
   if p.unit<>'' then
    if coalesce(item->>'unit',item->>'answerUnit','')<>'' then raise exception 'Existing unit: %',g.item_id; end if;
    item:=item||jsonb_build_object('unit',p.unit);
   end if;
   if p.part_id<>'' then new_key:=jsonb_set(new_key,array['parts',ix::text],item,false); else new_key:=item; end if;
  end loop;
  if md5(new_key::text)<>g.after_key then raise exception 'Generated range patch does not match reviewed result: %',g.item_id; end if;
  if g.source='BANK' then
   update public.question_secrets set correct_answer_data=new_key where question_id=g.item_id;
   -- Create a fresh version through the existing versioning function. Old versions
   -- and attempts pinned to them are untouched.
   perform public.maybe_create_question_version(g.item_id);
  else
   update public.learn_manual_question_secrets set correct_answer_data=new_key where manual_question_id=g.item_id::uuid;
  end if;
  changed:=changed+1;
 end loop;
 raise notice 'Numeric range migration: % question records updated; % already installed. 32 reviewed proposals.',changed,skipped;
end $migration$;
commit;
