-- Read-only deployment verification. Must show both buckets private.
-- Also verify old public URLs from a signed-out fresh browser (CDN cache)
-- and actual permitted/denied users through the new Edge Function.
select id,name,public,file_size_limit,allowed_mime_types from storage.buckets
where id in ('learn-media','question-media') order by id;
select schemaname,tablename,policyname,permissive,roles,cmd,qual
from pg_policies where schemaname='storage' and tablename='objects'
and policyname in ('elab_batch4_storage_select','elab_batch5_media_direct_select');
select source_table,count(*) as indexed_references from public.elab_media_references group by source_table order by source_table;
