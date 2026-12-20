import assert from "node:assert/strict";
import fs from "node:fs";
const {PGlite}=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const sql=n=>fs.readFileSync(new URL("../supabase/migrations/"+n,import.meta.url),"utf8");
const u=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const [admin,teacher,student,other,suspended]=[1,2,3,4,5].map(u);
await db.exec(`
create role anon;create role authenticated;create schema auth;create schema storage;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema public,auth,storage to public;
create table public.profiles(id uuid primary key,role text,status text,level text,full_name text,email text,school text,country text,created_at timestamptz default now());
insert into public.profiles(id,role,status,level) values ('${admin}','admin','active','HL'),('${teacher}','teacher','active','HL'),('${student}','student','active','SL'),('${other}','teacher','active','HL'),('${suspended}','admin','suspended','HL');
create table public.user_access(user_id uuid primary key,plan text,starts_at timestamptz,expires_at timestamptz);
create table public.platform_settings(id int primary key,platform_name text,custom_print_header bool,premium_enabled bool not null default false);
insert into public.platform_settings values(1,'e-Lab',false,false);
create view public.platform_settings_public as select platform_name,custom_print_header,premium_enabled from public.platform_settings;
create view public.user_access_overview with (security_invoker=true) as select p.id as user_id,p.full_name,p.email,p.role,p.school,p.country,p.status as account_status,p.created_at as joined_at,
coalesce(a.plan,'free') as plan,a.starts_at,a.expires_at,'active'::text as access_status,coalesce(a.plan,'free') as effective_plan from public.profiles p left join public.user_access a on a.user_id=p.id;
create table public.resource_folders(id uuid primary key,parent_id uuid,access_tier text);
insert into public.resource_folders values('${u(10)}',null,'premium'),('${u(11)}','${u(10)}','free');
create table public.resources(id uuid primary key,status text,audience text,access_tier text,folder_id uuid,external_url text,is_locked bool,file_path text);
insert into public.resources values('${u(20)}','published','teacher','free',null,null,false,'free.pdf'),('${u(21)}','published','teacher','premium',null,null,false,'premium.pdf'),
 ('${u(22)}','published','teacher','free','${u(11)}',null,false,'inherited.pdf'),('${u(23)}','published','student','free',null,null,false,'student.pdf'),
 ('${u(24)}','draft','teacher','free',null,null,false,'draft.pdf'),('${u(25)}','published','teacher','free',null,null,true,'locked.pdf');
create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
insert into storage.buckets values('resources','resources',true,null,null),('question-media','question-media',true,null,null),('learn-media','learn-media',true,null,null);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
insert into storage.objects select 'resources',file_path from public.resources;
insert into storage.objects values('question-media','q.png'),('learn-media','l.png');
create table public.class_plans(id uuid primary key,user_id uuid);
insert into public.class_plans values('${u(30)}','${teacher}'),('${u(31)}','${other}');
create table public.lesson_blocks(id uuid primary key,class_plan_id uuid,user_id uuid);
insert into public.lesson_blocks values('${u(40)}','${u(30)}','${teacher}'),('${u(41)}','${u(31)}','${other}');
create table public.teacher_classes(id uuid primary key,user_id uuid);
create table public.teaching_decks(id uuid primary key,owner_id uuid,status text);
insert into public.teaching_decks values('${u(50)}',null,'published'),('${u(51)}',null,'draft'),('${u(52)}','${teacher}','draft'),('${u(53)}','${other}','draft');
create table public.question_papers(id uuid primary key,user_id uuid);
create table public.question_paper_items(id uuid primary key,paper_id uuid);
create table public.learn_pages(id uuid primary key,status text,level text);
insert into public.learn_pages values('${u(60)}','published','HL'),('${u(61)}','published','SL/HL'),('${u(62)}','draft','SL');
create table public.learn_blocks(id uuid primary key,page_id uuid,visible bool,content jsonb,block_type text);
create table public.learn_check_questions(id uuid primary key,page_id uuid);
create table public.learn_manual_questions(id uuid primary key,page_id uuid);
create table public.questions(id uuid primary key,status text);
insert into public.questions values('${u(70)}','published');
create table public.question_secrets(id uuid primary key);
insert into public.question_secrets values ('00000000-0000-4000-8000-000000000070');
create table public.learn_manual_question_secrets(id uuid primary key);
-- Intentionally dangerous permissive policies simulate accidental legacy grants.
do $$ declare t text; begin foreach t in array array['profiles','user_access','platform_settings','resources','class_plans','lesson_blocks','teacher_classes','teaching_decks','question_papers','question_paper_items','learn_pages','learn_blocks','learn_check_questions','learn_manual_questions','questions','question_secrets','learn_manual_question_secrets'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('grant all on public.%I to public',t);
 execute format('create policy accidental_allow on public.%I for all to public using(true) with check(true)',t);
end loop; end $$;
alter table storage.objects enable row level security;
grant all on storage.objects to public;
create policy accidental_allow on storage.objects for all to public using(true) with check(true);
`);
await db.exec(`alter table public.questions add column question_content text; alter table public.questions add column visual_data jsonb;
alter table public.learn_manual_questions add column stimulus jsonb; alter table public.learn_check_questions add column question_version_id uuid; alter table public.learn_check_questions add column question_id text;
alter table public.teaching_decks add column slides jsonb;
create table public.question_versions(id uuid primary key,question_id uuid,content_snapshot jsonb);
alter table public.question_versions enable row level security;grant all on public.question_versions to public;create policy accidental_allow on public.question_versions for all to public using(true) with check(true);
insert into public.learn_blocks values
 ('${u(71)}','${u(61)}',true,'{"html":"<img src=https://test.supabase.co/storage/v1/object/public/learn-media/common%20image.png>"}','rich_text'),
 ('${u(72)}','${u(60)}',true,'{"url":"https://test.supabase.co/storage/v1/object/public/learn-media/hl.png"}','image'),
 ('${u(73)}','${u(61)}',false,'{"url":"https://test.supabase.co/storage/v1/object/public/learn-media/hidden.png"}','image'),
 ('${u(74)}','${u(62)}',true,'{"url":"https://test.supabase.co/storage/v1/object/public/learn-media/draft.png"}','image'),
 ('${u(75)}','${u(61)}',true,'{"audience":"hl","url":"https://test.supabase.co/storage/v1/object/public/learn-media/hl-extra.png"}','image');
update public.questions set visual_data='{"src":"https://test.supabase.co/storage/v1/object/public/question-media/q.png"}' where id='${u(70)}';
insert into public.questions(id,status,visual_data) values('${u(76)}','draft','{"src":"/storage/v1/object/public/question-media/draft.png"}');
insert into public.question_versions values
 ('${u(77)}','${u(70)}','{"status":"published","visual_data":{"src":"/storage/v1/object/public/question-media/version.png"}}'),
 ('${u(78)}','${u(76)}','{"visual_data":{"src":"/storage/v1/object/public/question-media/old.png"}}');
insert into public.learn_check_questions values('${u(79)}','${u(61)}','${u(78)}','${u(76)}');
update public.teaching_decks set slides='[{"src":"/storage/v1/object/public/learn-media/master.png"}]' where id='${u(50)}';
update public.teaching_decks set slides='[{"src":"/storage/v1/object/public/learn-media/hidden.png"}]' where id='${u(52)}';
`);
await db.exec(sql("lesson_library_batch1.sql"));
await db.exec(sql("security_batch4.sql"));
await db.exec(sql("private_media_batch5.sql"));await db.exec(sql("private_media_batch5.sql"));
const as=async(role,id="")=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec("set role "+role);};
const q=async(t,args=[]) => (await db.query(t,args)).rows;
const scalar=async(t,args=[])=>(await q(t,args))[0].v;
const ask=(bucket,name)=>scalar("select public.elab_media_request($1,$2) v",[bucket,name]);
assert.equal(await scalar("select public v from storage.buckets where id='learn-media'"),true);
assert.equal(await scalar("select count(*)::int v from public.elab_media_references"),10);
await as("anon");await assert.rejects(ask("learn-media","common image.png"),/permission denied/);
await as("authenticated",student);
assert.equal(await ask("learn-media","common image.png"),"allowed");
for(const name of ["hl.png","hidden.png","draft.png","hl-extra.png","master.png","no-such.png","../common image.png"]) assert.equal(await ask("learn-media",name),"denied",name);
assert.equal(await ask("question-media","q.png"),"allowed");
assert.equal(await ask("question-media","draft.png"),"denied");
assert.equal(await ask("question-media","version.png"),"allowed");
assert.equal(await ask("question-media","old.png"),"allowed");
await assert.rejects(q("select * from public.elab_media_references"),/permission denied/);
assert.deepEqual(await q("select * from storage.objects where bucket_id='question-media'"),[]);
await as("authenticated",teacher);
assert.equal(await ask("learn-media","hl.png"),"allowed");
assert.equal(await ask("learn-media","master.png"),"allowed");
assert.equal(await ask("learn-media","hidden.png"),"denied");
await db.exec(`update public.teaching_decks set slides='[{"src":"/storage/v1/object/public/learn-media/draft.png"}]' where id='${u(52)}'`);
assert.equal(await ask("learn-media","draft.png"),"denied");
await as("authenticated",suspended);assert.equal(await ask("learn-media","common image.png"),"denied");
await as("authenticated",admin);assert.equal(await ask("learn-media","unsaved.png"),"allowed");
await db.exec(`update public.learn_blocks set visible=false where id='${u(71)}'`);
await as("authenticated",student);assert.equal(await ask("learn-media","common image.png"),"denied");
await as("authenticated",admin);await db.exec(`update public.learn_blocks set visible=true,content='{"url":"/storage/v1/object/public/learn-media/new.png"}' where id='${u(71)}'`);
await as("authenticated",student);assert.equal(await ask("learn-media","common image.png"),"denied");assert.equal(await ask("learn-media","new.png"),"allowed");
await as("authenticated",admin);await db.exec(`delete from public.learn_blocks where id='${u(71)}'`);
await as("authenticated",student);assert.equal(await ask("learn-media","new.png"),"denied");
await db.exec("reset role");await db.exec(`update public.elab_media_rate set requests=180 where user_id='${student}'`);
await as("authenticated",student);assert.equal(await ask("question-media","q.png"),"rate_limited");
await db.exec("reset role; alter table storage.objects add column metadata jsonb");
const audit=fs.readFileSync(new URL("../supabase/audits/private_media_batch5_preflight.sql",import.meta.url),"utf8");
const audited=await db.exec(audit);
assert.ok(audited.some(result=>result.rows?.some(row=>row.issue==="INFO_BUCKET")));
assert.ok(audited.some(result=>result.rows?.some(row=>row.issue==="MISSING_OBJECT")));
await db.close();
console.log("PASS: private-media indexing, exact access, draft/HL isolation, forged copy denial, revocation on mutation, direct storage RLS and rate limit");
