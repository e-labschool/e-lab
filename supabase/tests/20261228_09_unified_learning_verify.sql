-- Read-only smoke verification. Run after 07 + 08; verifies installation, not entire security audit.
select
 to_regclass('public.learn_lesson_media') is not null as lesson_media_installed,
 to_regprocedure('public.elab_practise_catalogue(text)') is not null as practise_catalogue_installed,
 to_regprocedure('public.elab_lesson_audio_request(text)') is not null as audio_permission_installed,
 coalesce((select not public from storage.buckets where id='lesson-audio'),false) as audio_bucket_private,
 coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.learn_lesson_media')),false) as media_rls_enabled,
 (select count(*)=3 from information_schema.columns where table_schema='public' and table_name='lesson_library_files' and column_name in ('teaching_topics','presentation_order','teacher_only')) as deck_metadata_installed,
 to_regprocedure('public.elab_schedule_library_session(text,text,text,uuid,date,integer)') is not null as scheduler_present;
