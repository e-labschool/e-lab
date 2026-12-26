-- e-Lab unified release: numeric marker and safe public unit projections.
-- Apply after 20261224_01..04_assessment migrations. No question rows changed.
-- Existing legacy tolerance fractions and explicit absolute floors keep their
-- previous effective range. New numericRange uses {mode:absolute|percent,value:n}.
-- All marking remains server-side. No answer value or range enters public views.
begin;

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
       'markscheme','explanation','correctstructure','modelanswer','answerkey','acceptedanswer','numericrange','tolerancemode','tolerance','absolutetolerance'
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


create or replace function public.elab_safe_numeric_unit(s text)
returns text language plpgsql immutable set search_path='' as $$
declare u text:=btrim(coalesce(s,'')); n text; token text:='(?:kJ|MJ|mJ|J|eV|kPa|MPa|Pa|atm|bar|mV|V|mA|A|mC|C|Ω|Hz|kHz|MHz|K|°C|mol|mmol|µmol|μmol|kg|mg|µg|μg|g|dm|cm|mm|nm|µm|μm|mL|ml|L|l|m|s|min|h|W|N|M|ppm|ppb|CO₂|CO2|%)';
begin
 if u='' or length(u)>64 or u~ E'[\n\r\t]' then return null; end if;
 n:=public.elab_unit(u);
 if n in ('formulaunits','molecules','atoms','electrons','ions','particles') then return u; end if;
 if n~('^'||token||'(?:[+-]?[1-9])?(?:(?:/)?'||token||'(?:[+-]?[1-9])?)*$') then return u; end if;
 return null;
end $$;

create or replace function public.elab_numeric_key_unit(meta jsonb,key_data jsonb,target jsonb)
returns text language sql immutable set search_path='' as $$
 select coalesce(nullif(btrim(key_data->>'unit'),''),nullif(btrim(key_data->>'answerUnit'),''),
                 nullif(btrim(meta->>'answerUnit'),''),nullif(btrim(meta#>>'{visual_data,answerUnit}'),''),
                 nullif(btrim(meta#>>'{visual_data,answerSpec,unit}'),''),
                 nullif(btrim(target->>'unit'),''),'')
$$;

create or replace function public.elab_numeric_acceptance(meta jsonb,key_data jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare target jsonb; v numeric; delta numeric; tol numeric:=0.01; floor_value numeric:=0.000000000001;
 mode text:='legacy'; rule jsonb:=key_data->'numericRange'; u text;
begin
 target:=public.elab_numeric_read(coalesce(nullif(key_data->>'value',''),key_data#>>'{acceptedAnswers,0}',key_data#>>'{alternatives,0}',key_data#>>'{accepted_answers,0}'));
 if target is null then return null; end if;
 v:=(target->>'value')::numeric;
 if rule is not null and rule<>'null'::jsonb then
   if jsonb_typeof(rule)<>'object' or coalesce(rule->>'mode','') not in ('absolute','percent')
      or jsonb_typeof(rule->'value') is distinct from 'number' then return null; end if;
   tol:=(rule->>'value')::numeric;
   if tol<0 then return null; end if;
   mode:=rule->>'mode';
   delta:=case mode when 'absolute' then tol else abs(v)*tol/100 end;
 else
   if jsonb_typeof(key_data->'tolerance')='number' then tol:=greatest(0,least(1,(key_data->>'tolerance')::numeric)); end if;
   if jsonb_typeof(key_data->'absoluteTolerance')='number' then floor_value:=greatest(0,(key_data->>'absoluteTolerance')::numeric); end if;
   delta:=greatest(abs(v)*tol,floor_value);
 end if;
 u:=public.elab_numeric_key_unit(meta,key_data,target);
 -- Text decimal bounds preserve exact Postgres numeric precision, including
 -- values beyond JavaScript's exact integer limit and extremely small energies.
 return jsonb_build_object('expected',v::text,'lower',(v-delta)::text,'upper',(v+delta)::text,'unit',u,'mode',mode);
exception when numeric_value_out_of_range or invalid_text_representation then return null;
end $$;

-- Input-only metadata. Function has no reads/writes; caller supplies JSON.
-- SECURITY DEFINER enables private pure helpers from owner-projected views;
-- returns sanitized public metadata, never the private key or range.
create or replace function public.elab_numeric_public_question(meta jsonb,key_data jsonb)
returns jsonb language plpgsql immutable security definer set search_path='' as $$
declare out_meta jsonb:=public.elab_public_question_json(meta); p jsonb; k jsonb;
 out_parts jsonb:='[]'; visible jsonb; kind text; u text; target jsonb;
begin
 if jsonb_typeof(out_meta)<>'object' then return out_meta; end if;
 if jsonb_typeof(out_meta->'parts')='array' and jsonb_array_length(out_meta->'parts')>0 then
  for p in select value from jsonb_array_elements(out_meta->'parts') loop
    k:=null;
    select x into k from jsonb_array_elements(case when jsonb_typeof(key_data->'parts')='array' then key_data->'parts' else '[]'::jsonb end) x
     where lower(x->>'part')=lower(p->>'id') limit 1;
    kind:=lower(coalesce(k->>'type',p->>'answerType',''));
    if kind='numeric' and coalesce(p->>'answerType','') not in ('graph','draw') then
      target:=public.elab_numeric_read(k->>'value');
      u:=public.elab_safe_numeric_unit(public.elab_numeric_key_unit(p,k,target));
      p:=p||jsonb_build_object('answerType','numeric');
      if u is not null then p:=p||jsonb_build_object('answerUnit',u); end if;
    end if;
    out_parts:=out_parts||jsonb_build_array(p);
  end loop;
  return out_meta||jsonb_build_object('parts',out_parts);
 end if;
 kind:=lower(coalesce(key_data->>'type',out_meta->>'answerType',out_meta#>>'{visual_data,answerSpec,type}',
   case when lower(coalesce(out_meta->>'question_type',''))='calculation' then 'numeric' else '' end));
 if kind<>'numeric' or coalesce(out_meta#>>'{visual_data,answerSpec,type}','') in ('graph','draw') then return out_meta; end if;
 target:=public.elab_numeric_read(key_data->>'value');
 u:=public.elab_safe_numeric_unit(public.elab_numeric_key_unit(out_meta,key_data,target));
 visible:=case when jsonb_typeof(out_meta->'visual_data')='object' then out_meta->'visual_data' else '{"type":"answer-only"}'::jsonb end;
 visible:=visible||jsonb_build_object('answerSpec',jsonb_build_object('type','numeric'));
 if u is not null then visible:=visible||jsonb_build_object('answerUnit',u);end if;
 return out_meta||jsonb_build_object('visual_data',visible);
end $$;
revoke all on function public.elab_safe_numeric_unit(text),public.elab_numeric_key_unit(jsonb,jsonb,jsonb),
 public.elab_numeric_acceptance(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.elab_numeric_public_question(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.elab_numeric_public_question(jsonb,jsonb) to authenticated;

create or replace view public.elab_assessment_questions with (security_barrier=true) as
 select q.id,q.curriculum_section,q.topic_code,q.topic_title,q.unit_code,q.unit_title,q.concept,
 q.level,q.paper,q.question_type,q.difficulty,q.marks,q.command_terms,q.tags,q.question_content,
 nullif(display.meta->'visual_data','null'::jsonb) as visual_data,
 nullif(display.meta->'parts','null'::jsonb) as parts,public.elab_public_question_json(q.options) as options,
 q.estimated_minutes,q.data_booklet_required,q.calculator_required,q.source,q.syllabus_version,q.status,
 q.created_by,q.created_at,q.updated_at
 from public.questions q
 left join public.question_secrets s on s.question_id=q.id
 cross join lateral (select public.elab_numeric_public_question(to_jsonb(q),s.correct_answer_data) as meta) display
 where public.elab_active_account() and (q.status='published' or public.is_admin());
revoke all on public.elab_assessment_questions from public,anon,authenticated;
grant select on public.elab_assessment_questions to authenticated;

create or replace view public.elab_assessment_versions with (security_barrier=true) as
 select v.id,v.question_id,v.version_number,public.elab_numeric_public_question(v.content_snapshot,s.correct_answer_data) as content_snapshot,
 v.created_at,v.created_by
 from public.question_versions v
 left join public.question_version_secrets s on s.question_version_id=v.id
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
   txt:=btrim(regexp_replace(coalesce(txt,''),'^\s*(?:[-•*]|[0-9]+[.)][[:space:]]+|[Mm][0-9]+[.:)]?[[:space:]]+)\s*',''));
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
 accepted jsonb; awarded numeric;
begin
 max_marks:=greatest(0,coalesce(max_marks,0));
 if coalesce(meta->>'answerType',meta#>>'{visual_data,answerSpec,type}','') in ('graph','draw') then kind:=coalesce(meta->>'answerType',meta#>>'{visual_data,answerSpec,type}'); end if;
 if kind='' then kind:=case when lower(coalesce(meta->>'question_type',''))='mcq' then 'mcq'
   when lower(coalesce(meta->>'question_type',''))='calculation' then 'numeric' else 'text' end; end if;
 if kind='numeric' then accepted:=public.elab_numeric_acceptance(meta,key_data); end if;
 if public.elab_answer_blank(answer) then
   return jsonb_build_object('id',coalesce(part_id,''),'marks',0,'max',max_marks,'method','auto','blank',true,'checked','[]'::jsonb)
      ||case when accepted is not null then jsonb_build_object('numeric_range',accepted) else '{}'::jsonb end;
 end if;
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
 if kind='numeric' and accepted is null then method:='self'; end if;
 if method in ('self','self-check','self_check') then
   pts:=public.elab_mark_points(scheme,part_id);
   return jsonb_build_object('id',coalesce(part_id,''),'marks',null,'max',max_marks,'method','self','blank',false,'points',pts,'checked','[]'::jsonb);
 end if;
 given:=case when jsonb_typeof(answer) in ('string','number') then answer#>>'{}' else null end;
 if kind='mcq' then correct:=expected is not null and upper(btrim(given))=upper(btrim(expected));
 elsif kind='numeric' then
   parsed:=public.elab_numeric_read(given);
   if parsed is not null and accepted is not null then
     unit_expected:=accepted->>'unit';
     correct:=(parsed->>'value')::numeric between (accepted->>'lower')::numeric and (accepted->>'upper')::numeric
       and (case when parsed->>'unit'='' then unit_expected='' or public.elab_safe_numeric_unit(unit_expected) is not null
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
 return jsonb_build_object('id',coalesce(part_id,''),'marks',awarded,'max',max_marks,'method','auto','blank',false,'checked','[]'::jsonb)
   ||case when accepted is not null then jsonb_build_object('numeric_range',accepted) else '{}'::jsonb end;
end $$;

CREATE OR REPLACE FUNCTION public.get_learn_check_items(p_page_id uuid)
 RETURNS TABLE(item_id uuid, source_type text, question_id text, "position" integer, question_content jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_is_hl boolean := false;
begin
  if auth.uid() is null or not public.elab_active_account() then raise exception 'Not authorized'; end if;
  if not public.can_access_learn_check_for_current_user(p_page_id) then
    raise exception 'This lesson content is not available for your course level.';
  end if;

  select coalesce(p.role <> 'student' or upper(coalesce(p.level, 'SL')) = 'HL', false)
  into v_is_hl
  from public.profiles p
  where p.id = auth.uid();

  return query
  select c.id,
         'canonical'::text,
         c.question_id,
         c.position,
         jsonb_build_object(
           'id', c.question_id,
           'questionText', coalesce(display.meta->>'question_content',''),
           'questionType', coalesce(display.meta->>'question_type','Short Response'),
           'level', coalesce(display.meta->>'level','SL/HL'),
           'marks', display.meta->'marks',
           'stimulus', display.meta->'visual_data',
           'options', coalesce(public.elab_public_question_json(display.meta->'options'),'[]'::jsonb),
           'parts', coalesce(display.meta->'parts','[]'::jsonb)
         )
  from public.learn_check_questions c
  join public.question_versions v on v.id = c.question_version_id and v.question_id = c.question_id
  left join public.question_version_secrets vs on vs.question_version_id=v.id
  cross join lateral (select public.elab_numeric_public_question(v.content_snapshot,vs.correct_answer_data) as meta) display
  where c.page_id = p_page_id
    and (v_is_hl or upper(coalesce(display.meta->>'level','SL/HL')) <> 'HL')

  union all

  select m.id,
         'manual'::text,
         null::text,
         m.position,
         jsonb_build_object(
           'id', 'manual:' || m.id::text,
           'questionText', m.question_text,
           'questionType', case when m.question_type = 'mcq' then 'MCQ' else 'Short Response' end,
           'answerSpec', display.meta#>'{visual_data,answerSpec}',
           'answerUnit', display.meta#>>'{visual_data,answerUnit}',
           'level', 'SL/HL',
           'marks', m.marks,
           'stimulus', case when coalesce(m.stimulus->>'src','') <> '' then public.elab_public_question_json(m.stimulus) else null end,
           'options', public.elab_public_question_json(m.options),
           'parts', display.meta->'parts'
         )
  from public.learn_manual_questions m
  left join public.learn_manual_question_secrets ms on ms.manual_question_id=m.id
  cross join lateral (select public.elab_numeric_public_question(to_jsonb(m),ms.correct_answer_data) as meta) display
  where m.page_id = p_page_id
  order by 4, 1;
end;
$function$
;

revoke all on function public.elab_mark_points(jsonb,text),public.elab_mark_one(jsonb,jsonb,jsonb,jsonb,numeric,text) from public,anon,authenticated;
revoke all on function public.get_learn_check_items(uuid) from public,anon;
grant execute on function public.get_learn_check_items(uuid) to authenticated;
commit;
