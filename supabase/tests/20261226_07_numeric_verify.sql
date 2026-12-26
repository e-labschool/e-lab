-- Run in Supabase SQL Editor after 05 and 06. Read-only assertions.
begin;
do $test$
declare k jsonb; d jsonb; q jsonb; s jsonb; result jsonb; u text;
begin
 k:='{"type":"numeric","value":"55.92","numericRange":{"mode":"absolute","value":0.1}}';
 foreach u in array array['55.9','55.82','56.02'] loop
  d:=public.elab_mark_one('{}',k,null,to_jsonb(u),1); if (d->>'marks')::numeric is distinct from 1 then raise exception 'Relative atomic mass acceptance failed: %',u; end if;
 end loop;
 d:=public.elab_mark_one('{}',k,null,'"56.4"',1); if (d->>'marks')::numeric is distinct from 0 then raise exception 'Relative atomic mass rejection failed'; end if;
 k:='{"type":"numeric","value":"308.15","unit":"K","numericRange":{"mode":"percent","value":1}}';
 foreach u in array array['308','308 K'] loop
  d:=public.elab_mark_one('{}',k,null,to_jsonb(u),1); if (d->>'marks')::numeric is distinct from 1 then raise exception 'Temperature acceptance failed: %',u; end if;
 end loop;
 if (public.elab_mark_one('{}',k,null,'"308 C"',1)->>'marks')::numeric is distinct from 0 then raise exception 'Wrong unit accepted'; end if;
 k:='{"type":"numeric","value":"0.0013","unit":"mol","numericRange":{"mode":"percent","value":1}}';
 foreach u in array array['1.3e-3','1.3 × 10^-3 mol','1.3 × 10⁻³ mol'] loop
  if (public.elab_mark_one('{}',k,null,to_jsonb(u),1)->>'marks')::numeric is distinct from 1 then raise exception 'Scientific notation failed: %',u; end if;
 end loop;
 k:='{"type":"numeric","value":"2.18e-18","numericRange":{"mode":"percent","value":1}}';
 if (public.elab_mark_one('{}',k,null,'"0"',1)->>'marks')::numeric is distinct from 0 then raise exception 'Tiny value accepted zero'; end if;
 if (public.elab_mark_one('{}','{"type":"numeric","value":"5","numericRange":{"mode":"absolute","value":0}}',null,'"5.01"',1)->>'marks')::numeric is distinct from 0 then raise exception 'Exact range failed'; end if;
 if (public.elab_mark_one('{}','{"type":"numeric","value":"7","numericRange":{"mode":"absolute","value":0.05}}',null,'"7.05"',1)->>'marks')::numeric is distinct from 1 then raise exception 'pH range failed'; end if;
 d:=public.elab_numeric_acceptance('{}','{"type":"numeric","value":"100","tolerance":0.1}');
 if (d->>'lower')::numeric is distinct from 90 or (d->>'upper')::numeric is distinct from 110 then raise exception 'Legacy tolerance changed'; end if;
 d:=public.elab_numeric_public_question('{"question_type":"Calculation","correct_answer_data":{"value":"PRIVATE"},"visual_data":{"type":"answer-only","tolerance":0.1}}','{"type":"numeric","value":"308.15","unit":"K","numericRange":{"mode":"percent","value":1}}');
 if d#>>'{visual_data,answerUnit}' is distinct from 'K' or d::text~'PRIVATE|308.15|numericRange|tolerance' then raise exception 'Public projection unsafe'; end if;
 -- Real audited records (no answers returned by this test).
 select to_jsonb(q0),qs.correct_answer_data,qs.markscheme into strict q,k,s from public.questions q0 join public.question_secrets qs on qs.question_id=q0.id where q0.id='EL-S1-2-034';
 result:=public.elab_mark_question(q,k,s,'{"b":"55.9"}',(q->>'marks')::numeric);
 if not exists(select 1 from jsonb_array_elements(result) x where x->>'id'='b' and (x->>'marks')::numeric=(x->>'max')::numeric and x->>'method'='auto') then raise exception 'EL-S1-2-034 acceptance failed'; end if;
 result:=public.elab_mark_question(q,k,s,'{"b":"56.4"}',(q->>'marks')::numeric);
 if not exists(select 1 from jsonb_array_elements(result) x where x->>'id'='b' and (x->>'marks')::numeric=0) then raise exception 'EL-S1-2-034 rejection failed'; end if;
 if (select md5(correct_answer_data::text) from public.question_secrets where question_id='EL-S1-2-040') is distinct from '16ef0370f97db5f72346203f3fed5811' then raise exception 'Protected question differs from backup'; end if;
 raise notice 'PASS: all numeric accuracy, unit, range, projection and protected-question checks';
end $test$;
rollback;
select 'PASS: numeric verification complete' as result;
