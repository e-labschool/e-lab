-- REVIEW ON STAGING FIRST. Additive assessment marking, based on the deployed
-- function/policy export dated 2026-12-24. No historical rows are updated.
begin;

alter table public.challenge_questions add column if not exists marking_details jsonb;
alter table public.challenge_questions add column if not exists marking_method text;
alter table public.challenge_questions add column if not exists reviewed_at timestamptz;
alter table public.challenge_questions add column if not exists reviewed_by uuid;

-- Public projections discard private keys at ANY depth; the original bank and
-- pinned version snapshots remain unchanged. Restrictive RLS closes direct
-- reads of rows that would otherwise disclose those fields.
create or replace function public.elab_public_question_json(p_value jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb; entry record;
begin
 case jsonb_typeof(p_value)
 when 'object' then
   result:='{}'::jsonb;
   for entry in select key,value from jsonb_each(p_value) loop
     if lower(replace(entry.key,'_','')) not in (
       'answer','correctanswer','correctanswerdata','acceptedanswers','alternatives',
       'markscheme','explanation','correctstructure','modelanswer','answerkey','acceptedanswer'
     ) then
       result:=result||jsonb_build_object(entry.key,public.elab_public_question_json(entry.value));
     end if;
   end loop;
   return result;
 when 'array' then
   select coalesce(jsonb_agg(public.elab_public_question_json(x.value) order by x.n),'[]'::jsonb)
     into result from jsonb_array_elements(p_value) with ordinality x(value,n);
   return result;
 else return p_value;
 end case;
end $$;
revoke all on function public.elab_public_question_json(jsonb) from public,anon;
grant execute on function public.elab_public_question_json(jsonb) to authenticated;

drop policy if exists elab_assessment_public_question_guard on public.questions;
create policy elab_assessment_public_question_guard on public.questions as restrictive for select to authenticated
 using (public.is_admin() or (
   parts is not distinct from public.elab_public_question_json(parts)
   and options is not distinct from public.elab_public_question_json(options)
   and visual_data is not distinct from public.elab_public_question_json(visual_data)
 ));
drop policy if exists elab_assessment_public_version_guard on public.question_versions;
create policy elab_assessment_public_version_guard on public.question_versions as restrictive for select to authenticated
 using (public.is_admin() or content_snapshot is not distinct from public.elab_public_question_json(content_snapshot));

-- Views intentionally use their owner for projection, with explicit access
-- checks. No raw parts or snapshot is exposed by the views.
create or replace view public.elab_assessment_questions with (security_barrier=true) as
 select q.id,q.curriculum_section,q.topic_code,q.topic_title,q.unit_code,q.unit_title,q.concept,
 q.level,q.paper,q.question_type,q.difficulty,q.marks,q.command_terms,q.tags,q.question_content,
 public.elab_public_question_json(q.visual_data) as visual_data,
 public.elab_public_question_json(q.parts) as parts,public.elab_public_question_json(q.options) as options,
 q.estimated_minutes,q.data_booklet_required,q.calculator_required,q.source,q.syllabus_version,q.status,
 q.created_by,q.created_at,q.updated_at
 from public.questions q
 where public.elab_active_account() and (q.status='published' or public.is_admin());
revoke all on public.elab_assessment_questions from public,anon,authenticated;
grant select on public.elab_assessment_questions to authenticated;

create or replace view public.elab_assessment_versions with (security_barrier=true) as
 select v.id,v.question_id,v.version_number,public.elab_public_question_json(v.content_snapshot) as content_snapshot,
 v.created_at,v.created_by
 from public.question_versions v
 where public.elab_active_account() and (
   public.is_admin() or exists(select 1 from public.questions q where q.id=v.question_id and q.status='published')
   or exists(select 1 from public.question_paper_items pi join public.question_papers pp on pp.id=pi.paper_id where pi.question_version_id=v.id and pp.user_id=auth.uid())
   or exists(select 1 from public.challenge_questions cq join public.student_challenges sc on sc.id=cq.challenge_id
     where cq.question_version_id=v.id and cq.user_id=auth.uid() and sc.user_id=auth.uid())
 );
revoke all on public.elab_assessment_versions from public,anon,authenticated;
grant select on public.elab_assessment_versions to authenticated;

create or replace view public.elab_latest_assessment_versions with (security_barrier=true) as
 select distinct on (question_id) question_id,id,version_number from public.elab_assessment_versions
 order by question_id,version_number desc,id;
revoke all on public.elab_latest_assessment_versions from public,anon,authenticated;
grant select on public.elab_latest_assessment_versions to authenticated;

-- Guard writes from authenticated/anon database roles, NOT trust a JWT claim
-- or client score. Security-definer marking functions execute as the DB owner.
create or replace function public.elab_guard_challenge_write()
returns trigger language plpgsql set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') then
   if tg_op='DELETE' then return old; end if; return new;
 end if;
 if not public.elab_active_account() then raise exception 'Active account required'; end if;
 if tg_op='INSERT' then
   if new.question_count<1 or new.question_count>100 or (new.level='HL' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='student' and upper(coalesce(p.level,'SL'))<>'HL')) or new.user_id is distinct from auth.uid() or new.status<>'in_progress' or new.score is not null
      or new.max_score is not null or new.submitted_at is not null then raise exception 'Invalid challenge creation'; end if;
   return new;
 end if;
 if tg_op='DELETE' then
   if old.status='submitted' then raise exception 'Submitted attempts are preserved'; end if; return old;
 end if;
 if old.status<>'in_progress' then raise exception 'Attempt is closed'; end if;
 if (to_jsonb(new)-array['current_question_index','flagged_question_ids','focus_violation_count','status','termination_reason','updated_at'])
    is distinct from (to_jsonb(old)-array['current_question_index','flagged_question_ids','focus_violation_count','status','termination_reason','updated_at'])
    or new.status not in ('in_progress','abandoned')
    or (new.status='abandoned' and new.termination_reason is distinct from 'manual_end') then
   raise exception 'Only the marking service can change grades and submit attempts';
 end if;
 return new;
end $$;
revoke all on function public.elab_guard_challenge_write() from public,anon,authenticated;
drop trigger if exists elab_assessment_challenge_guard on public.student_challenges;
create trigger elab_assessment_challenge_guard before insert or update or delete on public.student_challenges
 for each row execute function public.elab_guard_challenge_write();

create or replace function public.elab_validate_challenge_question_write(p_old jsonb,p_new jsonb,p_operation text)
returns void language plpgsql security definer set search_path='' as $$
declare parent public.student_challenges; snap jsonb; r jsonb:=coalesce(p_new,p_old);
begin
 if not public.elab_active_account() then raise exception 'Active account required'; end if;
 select * into parent from public.student_challenges where id=(r->>'challenge_id')::uuid for update;
 if parent.user_id is distinct from auth.uid() or (r->>'user_id')::uuid is distinct from auth.uid()
    or parent.status is distinct from 'in_progress' then raise exception 'Attempt is closed'; end if;
 if p_operation='DELETE' then return; end if;
 if p_operation='UPDATE' then
   if (p_new-array['student_answer','answered_at']) is distinct from (p_old-array['student_answer','answered_at'])
   then raise exception 'Only answers may be changed'; end if;
   return;
 end if;
 if p_operation<>'INSERT' then raise exception 'Invalid operation'; end if;
 if exists(select 1 from unnest(array['marks_awarded','is_correct','marking_details','marking_method','reviewed_at','reviewed_by']) k
     where r->k is not null and r->k<>'null'::jsonb) then raise exception 'Client cannot insert marks'; end if;
 select v.content_snapshot into snap from public.question_versions v
 join public.questions q on q.id=v.question_id and q.status='published'
 where v.id=(r->>'question_version_id')::uuid and v.question_id=r->>'question_id'
  and v.version_number=(select max(w.version_number) from public.question_versions w where w.question_id=v.question_id);
 if snap is null or (r->>'marks_possible')::numeric is distinct from (snap->>'marks')::numeric
   or r->>'topic_code' is distinct from snap->>'topic_code'
   or (parent.level='SL' and coalesce(snap->>'level','') not in ('SL','SL/HL'))
   or not ((r->>'topic_code')=any(parent.topic_codes)) then raise exception 'Invalid question/version selection'; end if;
end $$;
revoke all on function public.elab_validate_challenge_question_write(jsonb,jsonb,text) from public,anon;
grant execute on function public.elab_validate_challenge_question_write(jsonb,jsonb,text) to authenticated;
create or replace function public.elab_guard_challenge_question()
returns trigger language plpgsql set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
   perform public.elab_validate_challenge_question_write(
     case when tg_op='INSERT' then null else to_jsonb(old) end,
     case when tg_op='DELETE' then null else to_jsonb(new) end,tg_op);
 end if;
 if tg_op='DELETE' then return old; end if; return new;
end $$;
revoke all on function public.elab_guard_challenge_question() from public,anon,authenticated;
drop trigger if exists elab_assessment_question_guard on public.challenge_questions;
create trigger elab_assessment_question_guard before insert or update or delete on public.challenge_questions
 for each row execute function public.elab_guard_challenge_question();

-- Deterministic marker. All functions containing answer comparisons remain
-- private. No AI, no keyword scoring of explanations.
create or replace function public.elab_answer_blank(a jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
begin
 if a is null or a='null'::jsonb then return true; end if;
 if jsonb_typeof(a)='string' then return btrim(a#>>'{}')=''; end if;
 if jsonb_typeof(a)='array' then return not exists(select 1 from jsonb_array_elements(a) x where not public.elab_answer_blank(x)); end if;
 if jsonb_typeof(a)='object' then
   if a?'atoms' then return coalesce(jsonb_array_length(case when jsonb_typeof(a->'atoms')='array' then a->'atoms' else '[]'::jsonb end),0)=0 and btrim(coalesce(a->>'note',''))=''; end if;
   if a?'points' then return jsonb_array_length(case when jsonb_typeof(a->'points')='array' then a->'points' else '[]'::jsonb end)=0 and coalesce(a->'line','null'::jsonb)='null'::jsonb and coalesce(a->'triangle','null'::jsonb)='null'::jsonb; end if;
   return not exists(select 1 from jsonb_each(a) x where not public.elab_answer_blank(x.value));
 end if;
 return false;
end $$;

create or replace function public.elab_numeric_read(raw text)
returns jsonb language plpgsql immutable set search_path='' as $$
declare s text:=trim(translate(coalesce(raw,''),'−–—⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺','---0123456789-+')); m text[]; n numeric;
begin
 if length(s)>240 then return null; end if;
 s:=regexp_replace(s,'([0-9])\s*[×xX*]\s*10\s*\^?\s*\(?([+-]?[0-9]+)\)?','\1e\2');
 s:=regexp_replace(s,'([0-9]),([0-9]{3})([^0-9]|$)','\1\2\3','g');
 m:=regexp_match(s,'^([+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)(?:[[:space:]]*(.*))?$');
 if m is null or length(m[1])>90 or lower(m[1])~'e[+-]?[0-9]{4,}$' then return null; end if;
 if lower(m[1])~'e' then if abs(split_part(lower(m[1]),'e',2)::int)>100 then return null; end if; end if;
 if coalesce(m[2],'')~'^[eE][+-]?[0-9]' then return null; end if;
 n:=m[1]::numeric;
 return jsonb_build_object('value',n,'unit',btrim(coalesce(m[2],'')));
exception when numeric_value_out_of_range or invalid_text_representation then return null;
end $$;
create or replace function public.elab_unit(s text) returns text language sql immutable set search_path='' as $$
 select regexp_replace(translate(coalesce(s,''),'−⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺·⋅','-0123456789-+**'),'[[:space:]^*]','','g')
$$;
create or replace function public.elab_text_match(given text,expected text,mode text default null)
returns boolean language plpgsql immutable set search_path='' as $$
declare g text; e text; formula_mode boolean; formula_pattern text:='^(?:(?:[A-Z][a-z]?[0-9]*|[()\[\]0-9]+)+)(?:[+-]|\^[0-9]*[+-])?(?:\((?:aq|s|l|g)\))?$';
begin
 if given is null or expected is null then return false; end if;
 g:=translate(trim(given),'₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻−','01234567890123456789+--');
 e:=translate(trim(expected),'₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻−','01234567890123456789+--');
 -- Formula comparison is case-sensitive and keeps charges/states. Ordinary
 -- word/name answers fold case; keep internal chemical punctuation/locants.
 formula_mode:=mode='formula' or regexp_replace(e,'[[:space:]]','','g')~formula_pattern
     or e~'[+−⁺⁻]|\((aq|s|l|g)\)';
 if formula_mode then return regexp_replace(regexp_replace(g,'[.,;!?]+$',''),'[[:space:]^]','','g')=regexp_replace(regexp_replace(e,'[.,;!?]+$',''),'[[:space:]^]','','g'); end if;
 if e~'[0-9]' then
   return lower(regexp_replace(g,'[[:space:]]','','g'))=lower(regexp_replace(e,'[[:space:]]','','g'));
 end if;
 return lower(regexp_replace(g,'[[:space:].,;:!?''"]','','g'))=lower(regexp_replace(e,'[[:space:].,;:!?''"]','','g'));
end $$;

-- Normalize all markscheme variants. Use explicit mark weights when available;
-- plain text points default to one mark, never exceed the part maximum.
-- Unlabelled points on multipart questions are NOT assigned to a random part.
create or replace function public.elab_mark_points(scheme jsonb,part_id text default null)
returns jsonb language plpgsql immutable set search_path='' as $$
declare items jsonb; x jsonb; txt text; label text; weight numeric; n int:=0; out jsonb:='[]';
begin
 items:=case when jsonb_typeof(scheme)='array' then scheme
   when jsonb_typeof(scheme->'points')='array' then scheme->'points'
   when jsonb_typeof(scheme)='object' then jsonb_build_array(scheme)
   when jsonb_typeof(scheme)='string' then to_jsonb(regexp_split_to_array(scheme#>>'{}',E'\\n+|;[[:space:]]+(?=[A-Z])'))
   else '[]'::jsonb end;
 for x in select value from jsonb_array_elements(items) loop
   n:=n+1;
   txt:=case when jsonb_typeof(x)='string' then x#>>'{}' else coalesce(x->>'criterion',x->>'text',x->>'point') end;
   label:=coalesce(x->>'part',x->>'partId',(regexp_match(coalesce(txt,''),'^\s*\(([a-zA-Z]+(?:\)\([ivxIVX]+)?)\)'))[1]);
   txt:=btrim(regexp_replace(coalesce(txt,''),'^\s*(?:[-•*]|[0-9]+[.)]|[Mm][0-9]+[.:)]?)\s*',''));
   if txt='' or (part_id is not null and lower(coalesce(label,''))<>lower(part_id)) then continue; end if;
   weight:=case when coalesce(x->>'marks','')~'^[0-9]+(?:\.[0-9]+)?$' then (x->>'marks')::numeric else 1 end;
   if weight<=0 or weight>1000 then continue; end if;
   out:=out||jsonb_build_array(jsonb_build_object('id',n,'text',txt,'marks',weight));
 end loop;
 return out;
end $$;

create or replace function public.elab_mark_one(meta jsonb,key_data jsonb,scheme jsonb,answer jsonb,max_marks numeric,part_id text default null)
returns jsonb language plpgsql immutable set search_path='' as $$
declare method text:=lower(coalesce(key_data->>'markingMethod',meta->>'markingMethod',meta#>>'{visual_data,markingMethod}',''));
 kind text:=lower(coalesce(key_data->>'type',meta->>'answerType',''));
 expected text:=coalesce(nullif(key_data->>'value',''),key_data#>>'{acceptedAnswers,0}',key_data#>>'{alternatives,0}',key_data#>>'{accepted_answers,0}'); given text; parsed jsonb; target jsonb;
 correct boolean:=false; alt jsonb; pts jsonb; unit_expected text;
 prompt text:=coalesce(meta->>'questionText',meta->>'question_content','');
 fixed_unit text:=coalesce(meta->>'answerUnit',meta#>>'{visual_data,answerUnit}',meta#>>'{visual_data,answerSpec,unit}','');
 tol numeric:=0.01; abs_tol numeric:=0.000000000001; awarded numeric;
begin
 max_marks:=greatest(0,coalesce(max_marks,0));
 if public.elab_answer_blank(answer) then
   return jsonb_build_object('id',coalesce(part_id,''),'marks',0,'max',max_marks,'method','auto','blank',true,'checked','[]'::jsonb);
 end if;
 if coalesce(meta->>'answerType',meta#>>'{visual_data,answerSpec,type}','') in ('graph','draw') then kind:=coalesce(meta->>'answerType',meta#>>'{visual_data,answerSpec,type}'); end if;
 if kind='' then kind:=case when lower(coalesce(meta->>'question_type',''))='mcq' then 'mcq'
   when lower(coalesce(meta->>'question_type',''))='calculation' then 'numeric' else 'text' end; end if;
 if method not in ('auto','automatic','self','self-check','self_check') then
   method:=case when kind in ('mcq','numeric') then 'auto'
     when kind in ('text','formula') and expected is not null and length(expected)<=80
       and array_length(regexp_split_to_array(trim(expected),'[[:space:]]+'),1)<=5
       and coalesce(meta->>'question_type','') not in ('Extended Response')
       and prompt !~* '(^|[[:space:][:punct:]])(explain|describe|compare|discuss|evaluate|justify|suggest|outline|analyse|analyze|deduce why)([[:space:][:punct:]]|$)'
       then 'auto' else 'self' end;
 end if;
 -- A written-response keyword match is never treated as a trustworthy answer.
 if expected is null or (kind in ('text','formula') and (length(expected)>80 or array_length(regexp_split_to_array(trim(expected),'[[:space:]]+'),1)>5)) or kind in ('graph','draw','multipart') or (kind not in ('mcq','numeric','text','formula')) or
    (kind in ('text','formula') and (expected is null or prompt~* '(^|[[:space:][:punct:]])(explain|describe|compare|discuss|evaluate|justify|analyse|analyze)([[:space:][:punct:]]|$)'))
    then method:='self'; end if;
 if method in ('self','self-check','self_check') then
   pts:=public.elab_mark_points(scheme,part_id);
   return jsonb_build_object('id',coalesce(part_id,''),'marks',null,'max',max_marks,'method','self','blank',false,'points',pts,'checked','[]'::jsonb);
 end if;
 given:=case when jsonb_typeof(answer) in ('string','number') then answer#>>'{}' else null end;
 if kind='mcq' then correct:=expected is not null and upper(btrim(given))=upper(btrim(expected));
 elsif kind='numeric' then
   parsed:=public.elab_numeric_read(given); target:=public.elab_numeric_read(expected);
   if jsonb_typeof(key_data->'tolerance')='number' then tol:=greatest(0,least(1,(key_data->>'tolerance')::numeric)); end if;
   if jsonb_typeof(key_data->'absoluteTolerance')='number' then abs_tol:=greatest(0,(key_data->>'absoluteTolerance')::numeric); end if;
   if parsed is not null and target is not null then
     unit_expected:=coalesce(nullif(key_data->>'unit',''),nullif(key_data->>'answerUnit',''),nullif(fixed_unit,''),target->>'unit','');
     correct:=abs((parsed->>'value')::numeric-(target->>'value')::numeric)
        <= greatest(abs((target->>'value')::numeric)*tol,abs_tol)
       and (case when parsed->>'unit'='' then unit_expected='' or (fixed_unit<>'' and public.elab_unit(fixed_unit)=public.elab_unit(unit_expected))
            else public.elab_unit(parsed->>'unit')=public.elab_unit(unit_expected) end);
   end if;
 else
   correct:=public.elab_text_match(given,expected,case when kind='formula' then 'formula' else key_data->>'matchMode' end);
   for alt in select value from jsonb_array_elements(case
     when jsonb_typeof(key_data->'alternatives')='array' then key_data->'alternatives'
     when jsonb_typeof(key_data->'acceptedAnswers')='array' then key_data->'acceptedAnswers'
     when jsonb_typeof(key_data->'accepted_answers')='array' then key_data->'accepted_answers' else '[]'::jsonb end) loop
     if public.elab_text_match(given,alt#>>'{}',case when kind='formula' then 'formula' else key_data->>'matchMode' end) then correct:=true; exit; end if;
   end loop;
 end if;
 awarded:=case when coalesce(correct,false) then max_marks else 0 end;
 return jsonb_build_object('id',coalesce(part_id,''),'marks',awarded,'max',max_marks,'method','auto','blank',false,'checked','[]'::jsonb);
end $$;

create or replace function public.elab_mark_question(meta jsonb,key_data jsonb,scheme jsonb,answer jsonb,max_marks numeric)
returns jsonb language plpgsql immutable set search_path='' as $$
declare p jsonb; k jsonb; id text; pts jsonb; result jsonb:='[]'; part_total numeric;
begin
 if jsonb_typeof(meta->'parts')='array' and jsonb_array_length(meta->'parts')>0 then
   select sum(case when jsonb_typeof(x->'marks')='number' then (x->>'marks')::numeric else 0 end) into part_total from jsonb_array_elements(meta->'parts') x;
   -- Existing malformed parts are not rewritten; use one reviewable item
   -- when historical totals/identities cannot safely be reconciled.
   if part_total is distinct from max_marks or exists(select 1 from jsonb_array_elements(meta->'parts') x where nullif(x->>'id','') is null)
      or (select count(distinct x->>'id') from jsonb_array_elements(meta->'parts') x)<>jsonb_array_length(meta->'parts') then
     return jsonb_build_array(public.elab_mark_one(meta,'{"markingMethod":"self"}',scheme,answer,max_marks));
   end if;
   for p in select value from jsonb_array_elements(meta->'parts') loop
     id:=p->>'id'; k:=null;
     select x into k from jsonb_array_elements(case when jsonb_typeof(key_data->'parts')='array' then key_data->'parts' else '[]'::jsonb end) x
     where lower(x->>'part')=lower(id) limit 1;
     -- A legacy scalar key cannot be attributed to individual parts.
     k:=coalesce(k,'{"markingMethod":"self"}');
     if jsonb_typeof(k->'markscheme') in ('object','array','string') then
       pts:=k->'markscheme';
       result:=result||jsonb_build_array(public.elab_mark_one(p,k,pts,answer->id,(p->>'marks')::numeric,null)||jsonb_build_object('id',id));
     else
       result:=result||jsonb_build_array(public.elab_mark_one(p,k,scheme,answer->id,(p->>'marks')::numeric,id));
     end if;
   end loop;
   return result;
 end if;
 return jsonb_build_array(public.elab_mark_one(meta,key_data,scheme,answer,max_marks));
end $$;

create or replace function public.elab_mark_total(details jsonb)
returns numeric language sql immutable set search_path='' as $$
 select case when count(*) filter(where x->>'marks' is not null)=0 then null else sum(coalesce((x->>'marks')::numeric,0)) end
 from jsonb_array_elements(details) x
$$;
create or replace function public.elab_mark_method(details jsonb)
returns text language sql immutable set search_path='' as $$
 select case when count(distinct x->>'method')=1 then min(x->>'method') else 'mixed' end from jsonb_array_elements(details) x
$$;
create or replace function public.elab_mark_correct(details jsonb)
returns boolean language sql immutable set search_path='' as $$
 select case when count(*) filter(where x->>'marks' is null)>0 then null
 else bool_and((x->>'marks')::numeric=(x->>'max')::numeric) end from jsonb_array_elements(details) x
$$;
revoke all on function public.elab_answer_blank(jsonb),public.elab_numeric_read(text),public.elab_unit(text),
 public.elab_text_match(text,text,text),public.elab_mark_points(jsonb,text),
 public.elab_mark_one(jsonb,jsonb,jsonb,jsonb,numeric,text),public.elab_mark_question(jsonb,jsonb,jsonb,jsonb,numeric),
 public.elab_mark_total(jsonb),public.elab_mark_method(jsonb),public.elab_mark_correct(jsonb)
 from public,anon,authenticated;

create or replace function public.submit_and_mark_challenge(p_challenge_id uuid,p_duration_seconds integer,
 p_termination_reason text default 'submitted',p_focus_violation_count integer default null)
returns public.student_challenges language plpgsql security definer set search_path='' as $$
declare c public.student_challenges; r record; details jsonb; v_score numeric:=0; v_maximum numeric:=0; n int:=0;
begin
 if auth.uid() is null or not public.elab_active_account() then raise exception 'Not authorized'; end if;
 if p_duration_seconds is null or p_duration_seconds<0 or coalesce(p_focus_violation_count,0)<0
    or p_termination_reason is null or p_termination_reason not in ('submitted','time_expired','focus_violation','manual_end')
 then raise exception 'Invalid submission'; end if;
 select * into c from public.student_challenges where id=p_challenge_id for update;
 if not found or c.user_id is distinct from auth.uid() then raise exception 'Not authorized'; end if;
 if c.status='submitted' then return c; end if;
 if c.status<>'in_progress' then raise exception 'Challenge is not in a submittable state'; end if;
 for r in select cq.*,v.content_snapshot,s.correct_answer_data,s.markscheme
   from public.challenge_questions cq
   left join public.question_versions v on v.id=cq.question_version_id and v.question_id=cq.question_id
   left join public.question_version_secrets s on s.question_version_id=v.id
   where cq.challenge_id=c.id order by cq.position loop
   if r.user_id is distinct from c.user_id or r.content_snapshot is null
     or r.marks_possible is distinct from (r.content_snapshot->>'marks')::numeric then
     raise exception 'Invalid pinned question';
   end if;
   details:=public.elab_mark_question(r.content_snapshot,r.correct_answer_data,r.markscheme,r.student_answer,r.marks_possible);
   update public.challenge_questions set marking_details=details,marking_method=public.elab_mark_method(details),
     marks_awarded=public.elab_mark_total(details),is_correct=public.elab_mark_correct(details) where id=r.id;
   v_score:=v_score+coalesce(public.elab_mark_total(details),0);v_maximum:=v_maximum+r.marks_possible;n:=n+1;
 end loop;
 if n=0 or n<>c.question_count then raise exception 'Incomplete challenge selection'; end if;
 update public.student_challenges set status='submitted',submitted_at=now(),duration_seconds=p_duration_seconds,
   score=v_score,max_score=v_maximum,termination_reason=p_termination_reason,
   focus_violation_count=coalesce(p_focus_violation_count,focus_violation_count)
 where id=c.id returning * into c;
 return c;
end $$;
revoke all on function public.submit_and_mark_challenge(uuid,integer,text,integer) from public,anon;
grant execute on function public.submit_and_mark_challenge(uuid,integer,text,integer) to authenticated;

-- Strengthen the observed review RPC: identity match and authenticated active
-- account, exact question/version correspondence, submitted only.
create or replace function public.get_review_content(p_challenge_id uuid)
returns table(question_id text,correct_answer_data jsonb,markscheme jsonb,explanation text)
language sql security definer set search_path='' as $$
 select cq.question_id,s.correct_answer_data,s.markscheme,s.explanation
 from public.student_challenges c join public.challenge_questions cq on cq.challenge_id=c.id and cq.user_id=c.user_id
 join public.question_versions v on v.id=cq.question_version_id and v.question_id=cq.question_id
 join public.question_version_secrets s on s.question_version_id=v.id
 where c.id=p_challenge_id and c.user_id=auth.uid() and c.status='submitted' and public.elab_active_account()
$$;
revoke all on function public.get_review_content(uuid) from public,anon;
grant execute on function public.get_review_content(uuid) to authenticated;
create or replace function public.elab_save_assessment_answer(p_challenge_id uuid,p_question_id text,p_answer jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare c public.student_challenges;
begin
 if not public.elab_active_account() then raise exception 'Not authorized'; end if;
 select * into c from public.student_challenges where id=p_challenge_id for update;
 if c.user_id is distinct from auth.uid() or c.status is distinct from 'in_progress' then raise exception 'Attempt is closed'; end if;
 update public.challenge_questions set student_answer=p_answer,answered_at=now() where challenge_id=c.id and user_id=auth.uid() and question_id=p_question_id;
 if not found then raise exception 'Question not found'; end if;
end $$;
revoke all on function public.elab_save_assessment_answer(uuid,text,jsonb) from public,anon;
grant execute on function public.elab_save_assessment_answer(uuid,text,jsonb) to authenticated;
-- Last-screen answers are saved and marked in one transaction, including
-- timeout submission. A failed mark rolls the final save back rather than
-- reporting a successful but incomplete challenge.
create or replace function public.elab_submit_challenge_answers(p_challenge_id uuid,p_answers jsonb,p_duration_seconds integer,p_termination_reason text,p_focus_violation_count integer)
returns public.student_challenges language plpgsql security definer set search_path='' as $$
declare c public.student_challenges;
begin
 if not public.elab_active_account() or jsonb_typeof(p_answers) is distinct from 'object' then raise exception 'Invalid submission'; end if;
 select * into c from public.student_challenges where id=p_challenge_id for update;
 if c.user_id is distinct from auth.uid() then raise exception 'Not authorized'; end if;
 if c.status='submitted' then return c; end if;
 if c.status is distinct from 'in_progress' then raise exception 'Attempt is closed'; end if;
 if exists(select 1 from jsonb_object_keys(p_answers) k where not exists(select 1 from public.challenge_questions r where r.challenge_id=c.id and r.question_id=k and r.user_id=auth.uid())) then raise exception 'Invalid question in submission'; end if;
 update public.challenge_questions r set student_answer=p_answers->r.question_id,answered_at=now()
 where r.challenge_id=c.id and r.user_id=auth.uid() and p_answers?r.question_id;
 return public.submit_and_mark_challenge(c.id,p_duration_seconds,p_termination_reason,p_focus_violation_count);
end $$;
revoke all on function public.elab_submit_challenge_answers(uuid,jsonb,integer,text,integer) from public,anon;
grant execute on function public.elab_submit_challenge_answers(uuid,jsonb,integer,text,integer) to authenticated;
notify pgrst,'reload schema';
commit;
