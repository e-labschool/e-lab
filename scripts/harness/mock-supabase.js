// Test-only stand-in for src/lib/supabaseClient.js, swapped in by
// scripts/harness/vite.harness.config.js. NEVER imported by the real app.
// It is an in-memory (localStorage-backed, so reload round-trips work)
// table store with the subset of the supabase-js query builder the Learn
// and admin Learn editor use, plus a controllable auth emitter
// (window.__mockAuth) so tests can fire SIGNED_IN / TOKEN_REFRESHED the
// way supabase-js does when a tab becomes visible again.
export const isSupabaseConfigured = true;

const DB_KEY = "mock-supabase-db-v1";
const para = (i) => `<p>Paragraph ${i}. Atoms combine through electrostatic attraction between nuclei and shared or transferred electrons, and the arrangement of electron domains determines molecular geometry. Select some words here to format.</p><p>Second paragraph of block ${i} with H<sub>2</sub>O and a marker ⟦math:x^2⟧ to check scientific rendering.</p>`;

function seed() {
  const blocks = [];
  for (let i = 1; i <= 14; i += 1) {
    blocks.push({ id: `b${i}`, page_id: "lesson-long", block_type: "rich_text", position: i - 1, visible: true, content: { title: `Section ${i}`, titleColor: "#3654D6", html: para(i), audience: "both" } });
  }
  blocks.push({ id: "bsim", page_id: "lesson-long", block_type: "simulation", position: 14, visible: true, content: { simulationId: "ideal-gas-simulation", audience: "both" } });
  blocks.push({ id: "bend", page_id: "lesson-long", block_type: "rich_text", position: 15, visible: true, content: { title: "After the simulation", html: "<p>End of lesson.</p>", audience: "both" } });
  return {
    learn_pages: [
      { id: "lesson-long", parent_topic: "S2.1", lesson_code: "S2.1.1", syllabus_codes: ["S2.1.1"], title: "Long Lesson", level: "SL/HL", status: "published", display_order: 1, display_order_sl: 1, display_order_hl: 1, updated_at: "2026-01-01T00:00:00Z" },
    ],
    learn_blocks: blocks,
    platform_settings_public:[{platform_name:"e-Lab",premium_enabled:false,require_login_for_simulations:true,download_requires_premium:false,allow_resource_downloads:true}],
    simulation_access:[],user_access:[],
    profiles: [
      { id: "u-student", role: "student", status: "active", level: "HL", full_name: "Test Student", email: "s@example.com" },
      { id: "u-admin", role: "admin", status: "active", level: "HL", full_name: "Test Admin", email: "a@example.com" },
      { id: "u-teacher", role: "teacher", status: "active", level: "HL", full_name: "Test Teacher", email: "t@example.com" },
    ],
  };
}

function loadDb() {
  try { const raw = localStorage.getItem(DB_KEY); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
  return seed();
}
let db = loadDb();
function persist() { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* ignore */ } }
window.__mockDb = { get: () => db, reset: () => { db = seed(); persist(); }, persist };
window.__mockCalls = { select: {}, update: 0 };

const roleKey = () => { try { return localStorage.getItem("mock-role") || "student"; } catch { return "student"; } };
const userId = () => (roleKey() === "admin" ? "u-admin" : roleKey() === "teacher" ? "u-teacher" : "u-student");
function makeSession() {
  if(roleKey()==="none")return null;
  const id = userId();
  return { access_token: `tok-${Math.random()}`, refresh_token: "r", expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, email: `${id}@example.com`, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" } };
}

const listeners = new Set();
window.__mockAuth = {
  emit(event) { const s = makeSession(); for (const cb of [...listeners]) cb(event, s); },
  count: () => listeners.size,
};

let uid = 0;
class Query {
  constructor(table) { this.table = table; this.filters = []; this.op = "select"; this.payload = null; this.orders = []; this.lim = null; this.bounds = null; this.mode = "many"; }
  select() { return this; }
  eq(c, v) { this.filters.push((r) => r[c] === v); return this; }
  is(c, v) { this.filters.push(r => v === null ? r[c] == null : r[c] === v); return this; }
  neq(c, v) { this.filters.push((r) => r[c] !== v); return this; }
  in(c, vs) { this.filters.push((r) => vs.includes(r[c])); return this; }
  ilike(c, v) { this.filters.push((r) => String(r[c]).toLowerCase() === String(v).toLowerCase()); return this; }
  contains(c, vs) { this.filters.push((r) => Array.isArray(r[c]) && vs.every((x) => r[c].includes(x))); return this; }
  order(c, o = {}) { this.orders.push([c, o.ascending !== false]); return this; }
  limit(n) { this.lim = n; return this; }
  range(start,end) { this.bounds=[start,end]; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  insert(p) { this.op = "insert"; this.payload = p; return this; }
  update(p) { this.op = "update"; this.payload = p; return this; }
  upsert(p) { this.op = "upsert"; this.payload = p; return this; }
  delete() { this.op = "delete"; return this; }
  async run() {
    const ms = window.__mockLatency ?? 40;
    if (ms) await new Promise((r) => setTimeout(r, ms));
    const rows = (db[this.table] = db[this.table] || []);
    const match = (r) => this.filters.every((f) => f(r));
    let out;
    if (this.op === "insert" || this.op === "upsert") {
      const defaults = this.table === "lesson_library_imports" ? {status:"draft",access_tier:"free"} : this.table === "lesson_library_files" ? {source_ready:false,preview_count:0,preview_owner_id:null,download_allowed:false} : {};
      const items = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((p) => ({ ...defaults, id: p.id || `m${++uid}-${Date.now()}`, ...p }));
      if (this.op === "upsert") for (const item of items) { const idx=rows.findIndex(r=>r.id===item.id); if(idx===-1)rows.push(item); else rows[idx]={...rows[idx],...item}; }
      else rows.push(...items); persist(); out = items;
    } else if (this.op === "update") {
      window.__mockCalls.update += 1;
      out = rows.filter(match); out.forEach((r) => Object.assign(r, this.payload, { updated_at: new Date().toISOString() })); persist();
    } else if (this.op === "delete") {
      if (this.table === "learn_pages" && roleKey() !== "admin") return { data: [], error: null };
      out = rows.filter(match); db[this.table] = rows.filter((r) => !match(r));
      if (this.table === "learn_pages") {
        const ids = new Set(out.map(r => r.id));
        for (const t of ["learn_blocks", "learn_check_questions", "learn_manual_questions"]) db[t] = (db[t] || []).filter(r => !ids.has(r.page_id));
      }
      persist();
    } else {
      window.__mockCalls.select[this.table] = (window.__mockCalls.select[this.table] || 0) + 1;
      out = rows.filter(match);
      for (const [c, asc] of [...this.orders].reverse()) out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
      if (this.lim != null) out = out.slice(0, this.lim);
      if (this.bounds) out=out.slice(this.bounds[0],this.bounds[1]+1);
    }
    out = JSON.parse(JSON.stringify(out));
    if (this.mode === "single") return out.length === 1 ? { data: out[0], error: null } : { data: null, error: { message: "Row not found", code: "PGRST116" } };
    if (this.mode === "maybe") return { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }
  then(res, rej) { return this.run().then(res, rej); }
}

async function scheduleMock(args) {
  const {p_curriculum:curriculum,p_subject:subject,p_session_path:path,p_class_id:classId,p_date:date,p_duration:duration}=args;
  if(roleKey()!=="teacher")return {data:null,error:{message:"Active teacher required"}};
  const cls=(db.teacher_classes||[]).find(c=>c.id===classId&&c.user_id===userId());
  if(!cls)return {data:null,error:{message:"Choose your own class"}};
  const label=[cls.name,cls.section].filter(Boolean).join(" · "),scope={curriculum,subject,path};
  const files=(db.lesson_library_files||[]).filter(f=>f.curriculum===curriculum&&f.subject===subject&&(f.session_path||f.folder_path||"")===path&&f.role!=="index"&&f.source_ready);
  const groups=new Map();
  for(const f of files){const k=f.relative_path.toLowerCase().replace(/\.[^./]+$/,"");const old=groups.get(k);if(!old||["pptx","docx","xlsx"].includes(f.extension))groups.set(k,f);}
  if(!groups.size)return {data:null,error:{message:"Session unavailable"}};
  const plans=db.class_plans||=([]),blocks=db.lesson_blocks||=([]);
  const previous=plans.find(p=>p.user_id===userId()&&p.class_group===label&&p.planned_date===date&&p.status!=="archived"&&blocks.some(b=>b.class_plan_id===p.id&&JSON.stringify(b.content.library_session)===JSON.stringify(scope)));
  if(previous)return {data:{id:previous.id,count:groups.size,existing:true},error:null};
  const id=crypto.randomUUID(),now=new Date().toISOString(),rows=[...groups.values()].sort((a,b)=>(["slides","worksheet","lab","tok","notes","quiz","test","exit-ticket"].indexOf(a.role)+9)%9-(["slides","worksheet","lab","tok","notes","quiz","test","exit-ticket"].indexOf(b.role)+9)%9||a.filename.localeCompare(b.filename));
  plans.push({id,user_id:userId(),title:path.split("/").at(-1)||"General resources",class_group:label,planned_date:date,duration_minutes:duration,status:"saved",topic_code:rows[0].syllabus_code,topic_codes:[rows[0].syllabus_code],created_at:now,updated_at:now});
  let timed=false;for(const [position,f] of rows.entries()){
    const priv=["answers","teacher-guide","prep"].includes(f.role),min=!priv&&!timed?duration:0;if(!priv)timed=true;
    blocks.push({id:crypto.randomUUID(),class_plan_id:id,user_id:userId(),position,title:f.filename,block_type:({slides:"Slides",worksheet:"Worksheet",answers:"Answer key"})[f.role]||"Resource",duration_minutes:min,source_type:"resource",source_ref:f.id,student_facing:!priv,content:{open:{type:"lesson-library",id:f.id},library_session:scope,library_role:f.role,sub:"Lesson Library"}});
  }
  persist();return {data:{id,count:groups.size,existing:false},error:null};
}
export const supabase = {
  auth: {
    async getSession() { return { data: { session: makeSession() }, error: null }; },
    async getUser() { return { data: { user: makeSession()?.user??null }, error: null }; },
    onAuthStateChange(cb) { listeners.add(cb); return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } }; },
    async signOut() { return { error: null }; },
  },
  from: (table) => new Query(table),
  rpc: async (name,args) => {
    if (name==="elab_library_list_folders") return {data:(db.lesson_library_folders||[]).filter(f=>f.curriculum===args.p_curriculum&&f.subject===args.p_subject),error:null};
    if(name==="elab_library_create_folder"){const row={id:crypto.randomUUID(),curriculum:args.p_curriculum,subject:args.p_subject,folder_path:args.p_path};(db.lesson_library_folders??=[]).push(row);persist();return {data:row.id,error:null};}
    if (["elab_learn_topic_access","elab_topic_access_state","elab_library_live_import_counts","elab_library_access_info"].includes(name)) return {data:null,error:{code:"PGRST202",message:"Migration not installed in legacy fixture"}};
    if (name === "resource_downloads_enabled") return {data:db.test_resource_downloads_enabled===true,error:null};
    if (name === "publish_learn_page") {
      const row = db.learn_pages.find(r => r.id === args.p_page_id);
      if (!row || roleKey() !== "admin") return { data: null, error: { message: "Admin lesson required" } };
      row.status = "published"; persist(); return { data: structuredClone(row), error: null };
    }
    if (name === "get_admin_question_secrets" && roleKey() === "admin") return {data:[],error:null};
    return name === "elab_schedule_library_session" ? scheduleMock(args) : name === "get_learn_check_items" ? { data: [], error: null } : { data: null, error: { message: `rpc ${name} not mocked` } };
  },
  storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: "" } }) }) },
};
