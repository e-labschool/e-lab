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
await db.exec(sql("lesson_library_batch1.sql"));
await db.exec(sql("security_batch4.sql"));await db.exec(sql("security_batch4.sql"));
const as=async(role,id="")=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec("set role "+role);};
const q=async(t,args=[]) => (await db.query(t,args)).rows;
const count=async t=>Number((await q(t))[0].count);
const scalar=async t=>(await q(t))[0].v;
const raw=async()=> (await q("select name from storage.objects where bucket_id='resources' order by name")).map(r=>r.name);
await as("anon");assert.deepEqual(await raw(),[]);assert.equal(await count("select count(*) from public.resources"),0);assert.equal(await count("select count(*) from public.questions"),0);assert.equal(await count("select count(*) from storage.objects"),0);assert.equal(await count("select count(*) from public.platform_settings_public"),1);
await as("authenticated",teacher);assert.deepEqual(await raw(),[]);assert.equal(await count("select count(*) from public.class_plans"),1);assert.equal(await count("select count(*) from public.teaching_decks"),2);
await assert.rejects(db.exec(`update public.profiles set role='admin' where id='${teacher}'`),/protected profile/);
await assert.rejects(db.exec(`insert into public.lesson_blocks values('${u(42)}','${u(31)}','${teacher}')`),/row-level security/);
await assert.rejects(db.exec(`insert into public.user_access values('${teacher}','premium',null,null)`),/row-level security/);
await as("authenticated",admin);await db.exec("update public.resources set download_allowed=true");assert.equal((await raw()).length,6);
await as("authenticated",teacher);assert.deepEqual(await raw(),["free.pdf","inherited.pdf","premium.pdf"]);assert.equal(await count("select count(*) from storage.objects where bucket_id='question-media'"),0);
await as("authenticated",student);assert.deepEqual(await raw(),["student.pdf"]);assert.equal(await count("select count(*) from public.question_secrets"),0);assert.equal(await count("select count(*) from public.learn_pages"),1);assert.equal(await count("select count(*) from public.profiles"),1);assert.equal(await count("select count(*) from public.class_plans"),0);assert.equal(await scalar(`select public.can_access_learn_page_for_current_user('${u(60)}') v`),false);
await as("authenticated",admin);await db.exec("update public.platform_settings set premium_enabled=true");await db.exec(`insert into public.user_access values('${teacher}','premium',now()+interval '1 day',null)`);
await as("authenticated",teacher);assert.deepEqual(await raw(),["free.pdf"]);assert.equal(await scalar("select public.has_entitlement('premium') v"),false);
await as("authenticated",admin);await db.exec(`update public.user_access set starts_at=now()-interval '1 day',expires_at=now()-interval '1 second' where user_id='${teacher}'`);
await as("authenticated",teacher);assert.deepEqual(await raw(),["free.pdf"]);
await as("authenticated",admin);await db.exec(`update public.user_access set expires_at=now()+interval '1 day' where user_id='${teacher}'`);
await as("authenticated",teacher);assert.deepEqual(await raw(),["free.pdf","inherited.pdf","premium.pdf"]);assert.equal(await scalar("select public.has_entitlement('premium') v"),true);
await as("authenticated",admin);await db.exec("update public.platform_settings set allow_resource_downloads=false");
await as("authenticated",teacher);assert.deepEqual(await raw(),[]);
await as("authenticated",suspended);assert.equal(await scalar("select public.is_admin() v"),false);assert.equal(await count("select count(*) from public.questions"),0);assert.equal(await count("select count(*) from public.class_plans"),0);assert.deepEqual(await raw(),[]);
await as("authenticated",admin);assert.equal(await count("select count(*) from public.resourceS"),6);
// Integration with Batch 1: the existing entitlement and global switch are used
// by its actual protected-page RPC and original storage policy.
await db.exec("reset role");
await db.exec(`insert into public.lesson_library_imports(id,curriculum,subject,label,status,access_tier,expected_files) values('${u(80)}','ib-dp','Chemistry','Premium session','published','premium',1);
insert into public.lesson_library_files(id,import_id,curriculum,subject,relative_path,filename,extension,role,file_size,sha256,source_ready,download_allowed,preview_count)
values('${u(81)}','${u(80)}','ib-dp','Chemistry','example.pdf','example.pdf','pdf','slides',100,repeat('a',64),true,true,1);
insert into public.lesson_library_pages values('${u(81)}',1,1600,900);
insert into storage.objects values('lesson-library-originals','${u(81)}/source.pdf'),('lesson-library-previews','${u(81)}/1.png');`);
await as("authenticated",teacher);
assert.equal(await scalar(`select public.elab_library_request_page('${u(81)}',1) v`),"allowed");
assert.equal(await count("select count(*) from storage.objects where bucket_id like 'lesson-library-%'"),0);
await as("authenticated",admin);await db.exec("update public.platform_settings set allow_resource_downloads=true");
await as("authenticated",teacher);assert.equal(await count("select count(*) from storage.objects where bucket_id='lesson-library-originals'"),1);assert.equal(await count("select count(*) from storage.objects where bucket_id='lesson-library-previews'"),0);
await as("authenticated",other);assert.equal(await scalar(`select public.elab_library_request_page('${u(81)}',1) v`),"denied");
await db.close();console.log("Batch 4 DB: migration twice, old broad policies cannot override raw file authorisation, audience, premium and inherited folder checks, scheduled/expired access, master disable, suspension, protected profile fields, own class/deck and cross-plan block restrictions.");
