import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const root=process.cwd();
const db=new PGlite();
const admin="00000000-0000-0000-0000-000000000001",sl="00000000-0000-0000-0000-000000000002",hl="00000000-0000-0000-0000-000000000003",teacher="00000000-0000-0000-0000-000000000004",page="00000000-0000-0000-0000-000000000010",m="00000000-0000-0000-0000-000000000011",h="00000000-0000-0000-0000-000000000012",d="00000000-0000-0000-0000-000000000013",cls="00000000-0000-0000-0000-000000000014";
await db.exec(`
create role anon; create role authenticated; create schema auth; create schema storage;
grant usage on schema public,auth,storage to anon,authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid',true),'')::uuid $$;
create table public.profiles(id uuid primary key,role text,level text,status text);
insert into public.profiles values('${admin}','admin','HL','active'),('${sl}','student','SL','active'),('${hl}','student','HL','active'),('${teacher}','teacher','HL','active');
grant select on public.profiles to authenticated;
create function public.is_admin() returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and role='admin')$$;
create function public.elab_active_account() returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and status='active')$$;
create table public.learn_pages(id uuid primary key,title text,lesson_code text,level text,status text,parent_topic text);
create table public.learn_blocks(id uuid primary key default gen_random_uuid(),page_id uuid,visible bool,block_type text,position integer,content jsonb);
insert into public.learn_pages values('${page}','Matter','S1.1.1','SL/HL','published','subtopic');
insert into public.learn_blocks(page_id,visible,block_type,position,content) values('${page}',true,'rich_text',1,'{"text":"Matter"}'),('${page}',true,'check_understanding',2,'{}');
grant select on public.learn_pages,public.learn_blocks to authenticated;
create function public.can_access_learn_page_for_current_user(p_page_id uuid) returns bool language sql stable security definer as $$select public.elab_active_account() and exists(select 1 from public.learn_pages where id=p_page_id and status='published')$$;
create function public.can_access_learn_check_for_current_user(p_page_id uuid) returns bool language sql stable security definer as $$select public.can_access_learn_page_for_current_user(p_page_id)$$;
create function public.get_learn_check_items(p_page_id uuid) returns table(item_id uuid) language sql stable security definer as $$select id from public.learn_blocks where page_id=p_page_id and block_type='check_understanding'$$;
create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security; grant select,insert,update,delete on storage.objects to anon,authenticated;
create policy broad_storage_policy on storage.objects for all to public using(true) with check(true);
create table public.lesson_library_files(id uuid primary key, curriculum text,subject text,session_path text,folder_path text,role text,path_key text,extension text,filename text,preview_owner_id uuid,preview_count int,syllabus_code text,level text);
create table public.teacher_classes(id uuid primary key,user_id uuid,curriculum_id text,name text,section text);
create table public.class_plans(id uuid default gen_random_uuid(),user_id uuid,title text,class_group text,topic_code text,topic_codes text[],level text,duration_minutes int,planned_date date,status text,created_at timestamptz default now());
create table public.lesson_blocks(class_plan_id uuid,user_id uuid,position int,block_type text,title text,content jsonb,duration_minutes int,source_type text,source_ref text,student_facing bool);
grant select on public.lesson_library_files, public.teacher_classes to authenticated;
grant select,insert on public.class_plans,public.lesson_blocks to authenticated;
create function public.elab_library_teacher() returns bool language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and role='teacher')$$;
create function public.elab_library_file_visible(uuid,bool) returns bool language sql stable as $$select true$$;
insert into public.teacher_classes values('${cls}','${teacher}','ib-dp','DP1','A');
insert into public.lesson_library_files values
('00000000-0000-0000-0000-000000000021','ib-dp','Chemistry','Session 1','Session 1','slides','session 1/ppt.pdf','pdf','PPT.pdf',null,2,'S1.1','SL'),
('00000000-0000-0000-0000-000000000022','ib-dp','Chemistry','Session 1','Session 1','notes','session 1/notes.pdf','pdf','NOTES.pdf',null,2,'S1.1','SL'),
('00000000-0000-0000-0000-000000000023','ib-dp','Chemistry','Session 1','Session 1','worksheet','session 1/ws.pdf','pdf','WS.pdf',null,2,'S1.1','SL');
`);
for(const f of ["20261228_07_lesson_media.sql","20261228_08_teaching_deck_navigation.sql"]){
  await db.exec(readFileSync(root+"/supabase/migrations/"+f,"utf8"));console.log("Applied "+f);
  await db.exec(readFileSync(root+"/supabase/migrations/"+f,"utf8"));console.log("Reapplied "+f);
}
await db.exec(`insert into public.learn_lesson_media(id,page_id,kind,title,published,audience,audio_path) values
('${m}','${page}','audio','published audio',true,'both','${m}/a.mp3'),
('${h}','${page}','audio','HL audio',true,'hl','${h}/a.mp3'),
('${d}','${page}','audio','draft audio',false,'both','${d}/a.mp3');
insert into storage.objects values('lesson-audio','${m}/a.mp3'),('other','test');
update public.lesson_library_files set presentation_order=0 where role='worksheet';`);
const query=async sql=>(await db.query(sql)).rows;
const as=async(role,id)=>{await db.exec("reset role; set role "+role+"; select set_config('app.uid','"+id+"',false);");};
await as("authenticated",sl);
assert.equal((await query("select * from public.learn_lesson_media")).length,1);
assert.deepEqual((await query("select name from storage.objects")).map(x=>x.name),["test"]);
assert.equal((await query(`select public.elab_lesson_audio_request('${m}/a.mp3') as result`))[0].result,"allowed");
assert.equal((await query(`select public.elab_lesson_audio_request('${h}/a.mp3') as result`))[0].result,"denied");
assert.equal((await query(`select public.elab_lesson_audio_request('${d}/a.mp3') as result`))[0].result,"denied");
assert.equal(Number((await query("select check_count from public.elab_practise_catalogue('subtopic')"))[0].check_count),1);
await assert.rejects(db.exec(`insert into public.learn_lesson_media(id,page_id,kind,title,published,youtube_id) values(gen_random_uuid(),'${page}','video','unauthorized',true,'12345678901')`));
await as("authenticated",hl);
assert.equal((await query("select * from public.learn_lesson_media")).length,2);
await as("anon","");
assert.deepEqual((await query("select name from storage.objects")).map(x=>x.name),["test"]);
await assert.rejects(db.query("select * from public.learn_lesson_media"));
await as("authenticated",admin);
assert.equal((await query("select * from public.learn_lesson_media")).length,3);
assert.equal((await query("select name from storage.objects")).length,2);
const revision=(await query(`select public.elab_lesson_narration_revision('${page}') as revision`))[0].revision;
await db.exec("reset role; update public.learn_blocks set content='{"+'"text":"changed"'+"}' where block_type='rich_text';");
await as("authenticated",admin);
assert.notEqual((await query(`select public.elab_lesson_narration_revision('${page}') as revision`))[0].revision,revision);
await as("authenticated",teacher);
const plan=(await query(`select public.elab_schedule_library_session('ib-dp','Chemistry','Session 1','${cls}','2027-01-05',40) as result`))[0].result;
assert.equal(plan.existing,false);
const items=await query("select block_type,student_facing from public.lesson_blocks order by position");
assert.deepEqual(items,[{block_type:"Worksheet",student_facing:true},{block_type:"Slides",student_facing:true},{block_type:"Notes",student_facing:false}]);
assert.equal((await query(`select public.elab_schedule_library_session('ib-dp','Chemistry','Session 1','${cls}','2027-01-05',40) as result`))[0].result.existing,true);
console.log("PASS: migrations apply/reapply, SL/HL and draft RLS, anon denial, no direct storage access, protected permission, catalogue counts, revision changes, scheduling order, privacy and duplicate prevention.");
await db.close();
