// Disposable PostgreSQL-compatible database. Never uses production credentials.
// PGLITE_MODULE=/path/to/@electric-sql/pglite/dist/index.js node scripts/test-lesson-library-schedule-db.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
const {PGlite}=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const sql=name=>fs.readFileSync(new URL("../supabase/migrations/"+name,import.meta.url),"utf8");
const uuid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const admin=uuid(1),teacher=uuid(2),student=uuid(3),other=uuid(4),clsA=uuid(5),clsB=uuid(6),clsCam=uuid(7),batch=uuid(10),pdf=uuid(11),ppt=uuid(12),ws=uuid(13),ans=uuid(14),idx=uuid(15);
const session="Structure 1/S1.1 - Matter/Session 1 - Atoms";
const users=[[admin,"admin"],[teacher,"teacher"],[student,"student"],[other,"teacher"]];
await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth,storage,public to public;
create table auth.users(id uuid primary key);
create table public.profiles(id uuid primary key,role text,status text);
insert into auth.users values ${users.map(([id])=>"('"+id+"')").join(",")};
insert into public.profiles values ${users.map(([id,r])=>"('"+id+"','"+r+"','active')").join(",")};
create function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now();return new;end $$;
create table public.teaching_decks(id uuid primary key,status text check(status in ('draft','published')));
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;grant select,insert,update,delete on storage.objects to public;
create policy broad_legacy on storage.objects for all to public using(true) with check(true);`);
await db.exec(sql("class_planner_full_incremental.sql"));
await db.exec(sql("classes_and_removals_incremental.sql"));
await db.exec(sql("lesson_library_batch1.sql"));
await db.exec(sql("lesson_library_batch2_schedule.sql"));
await db.exec(sql("lesson_library_batch2_schedule.sql"));
const as=async(role,uid="")=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec("set role "+role);};
const query=async(q,args=[]) => (await db.query(q,args)).rows;
const count=async(q)=>Number((await query(q))[0].count);
const schedule=(c=clsA,date="2027-01-05",path=session,cur="ib-dp")=>query("select public.elab_schedule_library_session($1,$2,$3,$4,$5,$6) result",[cur,"Chemistry",path,c,date,40]).then(r=>r[0].result);
await db.exec(`insert into public.teacher_classes(id,user_id,name,section,curriculum_id) values
 ('${clsA}','${teacher}','DP1','A','ib-dp'),('${clsB}','${other}','DP1','B','ib-dp'),('${clsCam}','${teacher}','AS1','A','cambridge-as-a-level');`);
await as("authenticated",admin);
await db.exec(`insert into public.lesson_library_imports(id,curriculum,subject,label,expected_files) values('${batch}','ib-dp','Chemistry','Test',5);`);
for(const [id,name,ext,role,count,owner] of [[pdf,"PPT-SL&HL.pdf","pdf","slides",2,null],[ppt,"PPT-SL&HL.pptx","pptx","slides",0,pdf],[ws,"WS-SL&HL.pdf","pdf","worksheet",1,null],[ans,"ANS-SL&HL.pdf","pdf","answers",1,null],[idx,"INDEX.txt","txt","index",0,null]]){
 await db.query("insert into public.lesson_library_files(id,import_id,curriculum,subject,relative_path,filename,extension,folder_path,session_path,role,level,syllabus_code,file_size,sha256) values($1,$2,'ib-dp','Chemistry',$3,$4,$5,$6,$6,$7,'SL & HL','S1.1',100,repeat('a',64))",[id,batch,session+"/"+name,name,ext,session,role]);
 await db.query("insert into storage.objects values('lesson-library-originals',$1)",[id+"/source."+ext]);
 await db.query("update public.lesson_library_files set source_ready=true,preview_count=$2,preview_owner_id=$3 where id=$1",[id,count,owner]);
 for(let n=1;n<=count;n++){await db.query("insert into public.lesson_library_pages values($1,$2,1600,900)",[id,n]);await db.query("insert into storage.objects values('lesson-library-previews',$1)",[id+"/"+n+".png"]);}
}
await as("authenticated",teacher);
await assert.rejects(schedule(),/no longer available/);
assert.equal(await count("select count(*) from public.class_plans"),0);
await as("authenticated",admin);
await db.query("select public.elab_library_set_publication($1,true)",[batch]);
await assert.rejects(schedule(),/active teacher/);
await as("anon");await assert.rejects(schedule(),/permission denied/);
await as("authenticated",student);await assert.rejects(schedule(),/active teacher/);
await as("authenticated",teacher);
await assert.rejects(schedule(clsB),/own classes/);
await assert.rejects(schedule(clsCam),/same curriculum/);
await assert.rejects(schedule(clsA,"2027-01-05","missing"),/no longer available/);
const a=await schedule();assert.equal(a.existing,false);assert.equal(a.count,3);
const b=await schedule();assert.equal(b.existing,true);assert.equal(b.id,a.id);
assert.equal(await count("select count(*) from public.class_plans"),1);
const plans=await query("select * from public.class_plans");assert.equal(plans[0].title,"Session 1 - Atoms");assert.equal(plans[0].class_group,"DP1 · A");assert.deepEqual(plans[0].topic_codes,["S1.1"]);assert.equal(plans[0].duration_minutes,40);assert.equal(plans[0].status,"saved");
const blocks=await query("select * from public.lesson_blocks order by position");assert.equal(blocks.length,3);assert.deepEqual(blocks.map(r=>r.source_ref),[ppt,ws,ans]);assert.deepEqual(blocks.map(r=>r.student_facing),[true,true,false]);assert.deepEqual(blocks.map(r=>r.duration_minutes),[40,0,0]);
assert.ok(blocks.every(r=>r.content.open.type==="lesson-library"&&!JSON.stringify(r.content).includes("http")));assert.equal(await count("select count(*) from storage.objects where bucket_id like 'lesson-library-%'"),0);
// Atomic insert: a failure writing a lesson block rolls back the parent plan as well.
await db.exec("reset role");await db.exec("alter table public.lesson_blocks add constraint force_fail check (position<>1) not valid");
await as("authenticated",teacher);await assert.rejects(schedule(clsA,"2027-01-06"),/force_fail/);assert.equal(await count("select count(*) from public.class_plans"),1);
await db.exec("reset role");await db.exec("alter table public.lesson_blocks drop constraint force_fail");
await as("authenticated",other);assert.equal(await count("select count(*) from public.class_plans"),0);assert.equal(await count("select count(*) from public.lesson_blocks"),0);await assert.rejects(schedule(clsA),/own classes/);
const c=await schedule(clsB);assert.notEqual(c.id,a.id);
await as("authenticated",admin);await db.query("update public.lesson_library_imports set access_tier='premium' where id=$1",[batch]);
await as("authenticated",teacher);await assert.rejects(schedule(),/no longer available/);assert.equal(await count("select count(*) from public.class_plans"),1);assert.equal(await count("select count(*) from public.lesson_library_files"),0);assert.equal((await query("select public.elab_library_request_page($1,1) v",[pdf]))[0].v,"denied");
await db.exec("reset role");await db.exec("create function public.has_entitlement(text) returns boolean language sql as $$ select true $$");
await as("authenticated",teacher);assert.equal((await schedule()).id,a.id);
await as("authenticated",admin);await db.query("select public.elab_library_set_publication($1,false)",[batch]);
await as("authenticated",teacher);await assert.rejects(schedule(),/no longer available/);assert.equal((await query("select public.elab_library_request_page($1,1) v",[pdf]))[0].v,"denied");
await db.exec("reset role");await db.query("update public.profiles set status='suspended' where id=$1",[teacher]);await as("authenticated",teacher);await assert.rejects(schedule(),/active teacher/);
// Test the v9.5 migration chain on the established planner schema and existing plans.
await db.exec("reset role");
await db.exec("update public.profiles set status='active'; alter table public.profiles add column if not exists full_name text; create or replace function public.elab_active_account() returns boolean language sql stable security definer as $$ select exists(select 1 from public.profiles where id=auth.uid() and status='active') $$; create or replace function public.has_entitlement(text) returns boolean language sql stable security definer as $$ select public.elab_library_admin() $$; create or replace function public.resource_downloads_enabled() returns boolean language sql stable as $$ select true $$;");
await db.exec(sql("20261228_08_teaching_deck_navigation.sql"));
if(process.env.ELAB_SQL_BUNDLE)await db.exec(fs.readFileSync(process.env.ELAB_SQL_BUNDLE,"utf8"));
else for(const name of ["20261228_10_topic_access_decks.sql","20261228_11_library_trash.sql","20261228_12_library_schedule_pending.sql"])await db.exec(sql(name));
await as("authenticated",admin);
const pending=uuid(18),pendingImport=uuid(19);
await db.query("insert into lesson_library_imports(id,curriculum,subject,label,expected_files) values($1,'ib-dp','Chemistry','Pending office',1)",[pendingImport]);
await db.query("insert into lesson_library_files(id,import_id,curriculum,subject,relative_path,filename,extension,folder_path,session_path,role,syllabus_code,file_size,sha256,source_ready) values($1,$2,'ib-dp','Chemistry',$3,'Worksheet pending.docx','docx',$4,$4,'worksheet','S1.1',100,repeat('a',64),true)",[pending,pendingImport,session+"/Worksheet pending.docx",session]);
await db.query("insert into storage.objects values('lesson-library-originals',$1)",[pending+"/source.docx"]);
await db.query("select elab_library_set_publication($1,true),elab_library_set_publication($2,true)",[batch,pendingImport]);
await db.query("select elab_set_library_topic_policy(true)");
await as("authenticated",teacher);
const scheduled=await schedule(clsA,"2027-01-10");assert.equal(scheduled.count,3);
assert.equal(await count("select count(*) from lesson_library_files"),5); // published non-index files, including pending Office
await as("authenticated",admin);
const trashPlan=(await query("select elab_library_delete_plan($1) result",[[pdf]]))[0].result;assert.ok(trashPlan.scheduled.length>=1);
console.log("v9.5 planner: existing schema, locked-preview scheduling with standalone pending Office, teacher-only exclusions and schedule deletion warning passed.");
await db.close();
console.log("Schedule DB: real migration twice, teacher ownership, draft/premium/revocation, atomic insert and rollback, retry deduplication, companion grouping, private resources, no direct storage access passed.");
