-- READ-ONLY inspection for a Supabase dashboard SQL editor/operator.
-- Run AFTER private_media_batch5.sql. No change to data or bucket visibility.
-- Every non-INFO row requires investigation before the privacy switch.
begin;
create temporary table batch5_refs(source_table text, source_id text, bucket_id text, object_name text) on commit drop;
do $$ declare t text; begin
 foreach t in array array['learn_pages','learn_blocks','learn_check_questions','learn_manual_questions','learn_manual_question_secrets','questions','question_versions','question_secrets','question_version_secrets','teaching_decks','question_paper_items','challenge_questions','student_challenges','resources','lesson_blocks','media_files'] loop
  if to_regclass('public.'||t) is null then continue; end if;
  execute format('insert into batch5_refs select %L,coalesce(to_jsonb(r)->>''id'',to_jsonb(r)->>''question_id'',to_jsonb(r)->>''question_version_id'',to_jsonb(r)->>''manual_question_id'',''unknown''),m.bucket_id,m.object_name from public.%I r cross join lateral public.elab_media_extract(to_jsonb(r)) m',t,t);
  -- Catch malformed/unsupported legacy URL encodings independently of the
  -- accepted index regex without returning actual content or tokens.
  execute format('insert into batch5_refs select %L,coalesce(to_jsonb(r)->>''id'',to_jsonb(r)->>''question_id'',''unknown''),null,null from public.%I r where to_jsonb(r)::text ~ ''/storage/v1/(object|render/image)/(public|authenticated|sign)/(learn-media|question-media)/'' and not exists(select 1 from public.elab_media_extract(to_jsonb(r)))',t,t);
 end loop;
end $$;
with uniq as (select distinct bucket_id,object_name from batch5_refs where bucket_id is not null),
issues as (
 select 'INFO_BUCKET'::text issue,b.id bucket_id,null::text object_name,null::text source_table,null::text source_id,
 case when b.public then 'PUBLIC (not yet protected)' else 'PRIVATE' end detail from storage.buckets b where b.id in ('learn-media','question-media')
 union all select 'MISSING_OBJECT',r.bucket_id,r.object_name,r.source_table,r.source_id,'Restore the original media from backup.' from batch5_refs r where r.bucket_id is not null and not exists(select 1 from storage.objects o where o.bucket_id=r.bucket_id and o.name=r.object_name)
 union all select 'UNPARSEABLE_REFERENCE',null,null,r.source_table,r.source_id,'Review legacy locator encoding.' from batch5_refs r where r.bucket_id is null
 union all select 'NO_CENTRAL_REFERENCE',r.bucket_id,r.object_name,r.source_table,r.source_id,'May be answer-only, historical or custom media; verify its authorised display route. Do not grant access via editable user rows.' from batch5_refs r where r.bucket_id is not null and not exists(select 1 from public.elab_media_references i where i.bucket_id=r.bucket_id and i.object_name=r.object_name)
 union all select 'CHECK_HISTORICAL_VERSION',r.bucket_id,r.object_name,r.source_table,r.source_id,'Version-only reference; verify historical review and saved-paper access on staging.' from batch5_refs r where r.source_table='question_versions' and not exists(select 1 from public.elab_media_references i where i.bucket_id=r.bucket_id and i.object_name=r.object_name and i.source_table='questions')
 union all select 'CHECK_ANSWER_MEDIA',r.bucket_id,r.object_name,r.source_table,r.source_id,'Verify checked release workflow. No new direct secret-image access is granted.' from batch5_refs r where r.source_table in ('question_secrets','question_version_secrets','learn_manual_question_secrets')
 union all select 'CHECK_MIME_OR_SIZE',u.bucket_id,u.object_name,null,null,'Storage metadata is missing or does not meet allowed format/size. Inspect and re-upload only after backup.' from uniq u join storage.objects o on o.bucket_id=u.bucket_id and o.name=u.object_name
 where not (coalesce(o.metadata->>'mimetype','') in ('image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm','video/quicktime'))
 or (o.bucket_id='question-media' and coalesce(o.metadata->>'mimetype','') not like 'image/%')
 or case when coalesce(o.metadata->>'size','') ~ '^[0-9]+$' then (o.metadata->>'size')::numeric > case when o.metadata->>'mimetype' like 'image/%' then 8388608 else 104857600 end else true end
)
select distinct * from issues order by issue,bucket_id,object_name,source_table,source_id;
commit;
