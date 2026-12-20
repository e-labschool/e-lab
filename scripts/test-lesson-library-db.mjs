// Local disposable PostgreSQL-compatible test, not production. Requires optional @electric-sql/pglite.
// Example: npm install --prefix /tmp/elab-test-tools @electric-sql/pglite
// PGLITE_MODULE=/tmp/elab-test-tools/node_modules/@electric-sql/pglite/dist/index.js node scripts/test-lesson-library-db.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
const {PGlite}=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const migration=fs.readFileSync(new URL("../supabase/migrations/lesson_library_batch1.sql",import.meta.url),"utf8");
const admin="00000000-0000-4000-8000-000000000001",teacher="00000000-0000-4000-8000-000000000002",student="00000000-0000-4000-8000-000000000003";
const id="00000000-0000-4000-8000-000000000010",file="00000000-0000-4000-8000-000000000011";
await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth,storage,public to public;
create table public.profiles(id uuid primary key, role text,status text);
insert into public.profiles values ('${admin}','admin','active'),('${teacher}','teacher','active'),('${student}','student','active');
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant select,insert,update,delete on storage.objects to public;
create policy deliberately_broad_legacy on storage.objects for all to public using(true) with check(true);`);
await db.exec(migration); await db.exec(migration); // idempotent
const as=async(role,uid="")=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec("set role "+role);};
const count=async(sql)=>Number((await db.query(sql)).rows[0].count);
const value=async(sql)=>(await db.query(sql)).rows[0].value;
const denied=async(sql)=>{await assert.rejects(db.exec(sql));};
await as("authenticated",admin);
await db.exec(`insert into public.lesson_library_imports(id,curriculum,subject,label,expected_files) values('${id}','ib-dp','Chemistry','Test',1);
insert into public.lesson_library_files(id,import_id,curriculum,subject,relative_path,filename,extension,folder_path,session_path,role,file_size,sha256)
values('${file}','${id}','ib-dp','Chemistry','Structure 1/Session 1/PPT.pdf','PPT.pdf','pdf','Structure 1/Session 1','Structure 1/Session 1','slides',100,repeat('a',64));
insert into storage.objects values ('lesson-library-originals','${file}/source.pdf'),('lesson-library-previews','${file}/1.png'),('legacy','legacy.png');
update public.lesson_library_files set source_ready=true,preview_count=1 where id='${file}';`);
await denied(`select public.elab_library_set_publication('${id}',true)`); // missing page metadata
await db.exec(`insert into public.lesson_library_pages values ('${file}',1,1600,900)`);
await as("authenticated",teacher);
assert.equal(await count("select count(*) from public.lesson_library_files"),0);
await denied(`insert into public.lesson_library_imports(curriculum,subject,label,expected_files) values('ib-dp','Chemistry','No',1)`);
await denied(`insert into storage.objects values('lesson-library-originals','attacker')`);
assert.equal(await count("select count(*) from storage.objects where bucket_id like 'lesson-library-%'"),0);
assert.equal(await count("select count(*) from storage.objects where bucket_id='legacy'"),1);
assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"denied");
await as("authenticated",admin);await db.exec(`select public.elab_library_set_publication('${id}',true)`);
await as("authenticated",teacher);
assert.equal(await count("select count(*) from public.lesson_library_files"),1);
assert.equal(await count("select count(*) from storage.objects where bucket_id='lesson-library-originals'"),0);
assert.equal(await count("select count(*) from storage.objects where bucket_id='lesson-library-previews'"),0);
assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"allowed");
assert.equal(await value(`select public.elab_library_request_page('${file}',2) value`),"denied");
await denied(`update public.lesson_library_imports set status='draft' where id='${id}'`);
await db.exec(`update public.lesson_library_files set download_allowed=true where id='${file}'`); // RLS filters row
assert.equal(await value(`select download_allowed value from public.lesson_library_files where id='${file}'`),false);
await as("authenticated",student);
assert.equal(await count("select count(*) from public.lesson_library_files"),0);
assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"denied");
await as("anon");await denied("select * from public.lesson_library_files");
assert.equal(await count("select count(*) from storage.objects where bucket_id like 'lesson-library-%'"),0);
await as("authenticated",admin);await db.exec(`update public.lesson_library_files set download_allowed=true where id='${file}'`);
await as("authenticated",teacher);
assert.equal(await count("select count(*) from storage.objects where bucket_id='lesson-library-originals'"),1);
await db.exec(`delete from storage.objects where bucket_id='lesson-library-originals'`); // broad permissive policy cannot defeat restrictive write guard
assert.equal(await count("select count(*) from storage.objects where bucket_id='lesson-library-originals'"),1);
await as("authenticated",admin);await db.exec(`update public.lesson_library_imports set access_tier='premium' where id='${id}'`);
await as("authenticated",teacher);
assert.equal(await count("select count(*) from public.lesson_library_files"),0); // entitlement missing: fail closed
assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"denied");
await db.exec("reset role");await db.exec("create function public.has_entitlement(text) returns boolean language sql as $$ select true $$");
await as("authenticated",teacher);
assert.equal(await count("select count(*) from public.lesson_library_files"),1);
for(let i=0;i<99;i++)assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"allowed");
assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"rate_limited");
await db.exec("reset role");await db.exec(`update public.profiles set status='suspended' where id='${teacher}'`);
await as("authenticated",teacher);assert.equal(await count("select count(*) from public.lesson_library_files"),0);
assert.equal(await value(`select public.elab_library_request_page('${file}',1) value`),"denied");
await as("authenticated",admin);await db.exec(`select public.elab_library_set_publication('${id}',false)`);
await db.exec("reset role");await db.exec(`update public.profiles set status='active' where id='${teacher}'`);
await as("authenticated",teacher);assert.equal(await count("select count(*) from public.lesson_library_files"),0);
await db.close();
console.log("Lesson Library DB: migration twice, atomic publication, teacher/student/anon, draft, premium, suspension, throttling, direct storage denial and legacy bucket isolation passed.");
