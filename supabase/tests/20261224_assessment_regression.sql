-- Run ONLY after the four migrations on a staging copy. No application records
-- are inserted or changed. Returns checks, not any private answer content.
begin;
do $$
declare q jsonb; k jsonb; scheme jsonb; d jsonb; result jsonb;
begin
 select to_jsonb(b),s.correct_answer_data,s.markscheme into q,k,scheme
 from public.questions b join public.question_secrets s on s.question_id=b.id where b.id='EL-S1-1-029';
 if q is null then raise exception 'Required question EL-S1-1-029 missing'; end if;
 d:=public.elab_mark_question(q,k,scheme,'{"a":"freezing","b":"condensation","c":"sublimation","d":"deposition"}',4);
 if public.elab_mark_total(d) is distinct from 4::numeric or jsonb_array_length(d)<>4 or exists(select 1 from jsonb_array_elements(d) x where x->>'method'<>'auto' or (x->>'marks')::numeric<>1) then raise exception 'EL-S1-1-029: expected 4/4 automatic'; end if;
 d:=public.elab_mark_question(q,k,scheme,'{"a":"freezing","b":"incorrect","c":"sublimation","d":""}',4);
 if public.elab_mark_total(d) is distinct from 2::numeric or (d->3->>'blank')::boolean is distinct from true then raise exception 'EL-S1-1-029: expected 2/4 incl blank zero'; end if;
 d:=public.elab_mark_question('{"question_type":"MCQ"}','{"type":"mcq","value":"A"}',null,'"A"',1);
 if public.elab_mark_total(d) is distinct from 1::numeric then raise exception 'Correct MCQ';end if;
 d:=public.elab_mark_question('{"question_type":"MCQ"}','{"type":"mcq","value":"A"}',null,'"B"',1);
 if public.elab_mark_total(d) is distinct from 0::numeric then raise exception 'Incorrect MCQ';end if;
 d:=public.elab_mark_question('{"question_type":"Calculation"}','{"type":"numeric","value":"0.0015","unit":"mol"}',null,'"1.5 × 10^-3 mol"',2);
 if public.elab_mark_total(d) is distinct from 2::numeric then raise exception 'Numeric scientific notation';end if;
 d:=public.elab_mark_question('{"question_type":"Calculation"}','{"type":"numeric","value":"0.0015","unit":"mol"}',null,'"1.51e-3 mol"',2);
 if public.elab_mark_total(d) is distinct from 2::numeric then raise exception 'Numeric within tolerance';end if;
 d:=public.elab_mark_question('{"question_type":"Calculation"}','{"type":"numeric","value":"0.0015","unit":"mol"}',null,'"0.002 mol"',2);
 if public.elab_mark_total(d) is distinct from 0::numeric then raise exception 'Numeric outside tolerance';end if;
 d:=public.elab_mark_question('{"question_type":"Calculation"}','{"type":"numeric","value":"0.0015","unit":"mol"}',null,'"1.5e-3 g"',2);
 if public.elab_mark_total(d) is distinct from 0::numeric then raise exception 'Incorrect unit';end if;
 if public.elab_text_match('Co','CO') or public.elab_text_match('Na','Na+') or public.elab_text_match('H2O(g)','H2O(l)') then raise exception 'Chemical identity corrupted'; end if;
 if not public.elab_text_match(' FREEZING. ','freezing') then raise exception 'Text normalization'; end if;
 d:=public.elab_mark_question('{"question_content":"Name the process"}','{"type":"text","value":"deposition","alternatives":["desublimation"]}',null,'"desublimation"',1);
 if public.elab_mark_total(d) is distinct from 1::numeric then raise exception 'Accepted alternative';end if;
 d:=public.elab_mark_question('{"question_content":"Explain the trend","question_type":"Extended Response"}','{"type":"text","value":"example","markingMethod":"auto"}','{"points":[{"criterion":"Criterion one","marks":2},{"text":"Criterion two","marks":1}]}','"written answer"',3);
 if d->0->>'method'<>'self' or public.elab_mark_total(d) is not null then raise exception 'Extended response must require self-check';end if;
 result:=public.elab_apply_self_points(d,'',array[1,1]);
 if public.elab_mark_total(result) is distinct from 2::numeric then raise exception 'Weighted self-check or duplicate point';end if;
 result:=public.elab_teacher_mark_details(result,'',3);
 if public.elab_mark_total(result) is distinct from 3::numeric or result->0->>'method'<>'teacher' then raise exception 'Teacher update';end if;
 if public.elab_public_question_json('{"parts":[{"id":"a","correctAnswerData":{"value":"secret"},"acceptedAnswers":["secret"],"markscheme":{"points":[]},"questionText":"Name it"}]}') is distinct from '{"parts":[{"id":"a","questionText":"Name it"}]}'::jsonb then raise exception 'Private data projection';end if;
 if has_function_privilege('authenticated','public.elab_mark_question(jsonb,jsonb,jsonb,jsonb,numeric)','EXECUTE')
 or has_function_privilege('anon','public.get_review_content(uuid)','EXECUTE')
 or has_table_privilege('authenticated','public.question_secrets','SELECT') then raise exception 'Excessive grants';end if;
 raise notice 'PASS: live four-part question, partial/blank, MCQ, numeric and units, chemical text, alternatives, weighted marks, teacher mark, projection and grants';
end $$;
select 'Assessment regression passed' as result;
rollback;
