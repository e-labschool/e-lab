import { useMemo } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { BookOpen, FolderOpen } from "lucide-react";
import LinkedTeachingResources from "../../components/lesson-library/LinkedTeachingResources.jsx";
import Container from "../../components/ui/Container.jsx";
import ResourceBrowser from "../../components/resources/ResourceBrowser.jsx";
import { useVisibleResources } from "../../lib/useVisibleResources.js";
import { isResourceVisibleToAudience } from "../../lib/resourceService.js";

export default function Resources() {
  const { subject } = useOutletContext();
  const [params,setParams] = useSearchParams();
  const reference = params.get("view")==="reference" || params.has("folder");
  const { resources, loading, error } = useVisibleResources();
  // Audience rule unchanged: teacher + "both".  Folder placement is done by ResourceBrowser.
  const teacherResources = useMemo(() => resources.filter((r) => isResourceVisibleToAudience(r, "teacher")), [resources]);

  return (
    <Container className="py-8 md:py-10">
      <div className="max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-faint)]">Resources</p>
        <h1 className="elab-ui-page-title mt-1.5 font-display text-[32px] font-bold tracking-tight text-[var(--color-ink)]">
          {subject.label} supporting material
        </h1>
        <p className="mt-2 text-[15px] text-[var(--color-ink-soft)]">
          Browse individual teaching files or general reference documents.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1.5" aria-label="Resource collections">
        {[{id:"teaching",label:"Teaching materials",Icon:BookOpen},{id:"reference",label:"Reference materials",Icon:FolderOpen}].map(({id,label,Icon})=>{
          const active=reference?id==="reference":id==="teaching";
          return <button key={id} type="button" aria-pressed={active} onClick={()=>setParams({view:id})} className={"flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold "+(active?"bg-[var(--color-indigo-soft)] text-[var(--color-indigo)]":"text-[var(--color-ink-soft)] hover:bg-[var(--color-paper)]")}><Icon size={18}/>{label}</button>;
        })}
      </div>
      <div className="mt-5">
        {reference?<ResourceBrowser
          role="teacher" folderSearchParams={{view:"reference"}} resources={teacherResources} resourcesLoading={loading} resourcesError={error}
          emptyTitle="Reference resources are on the way"
          emptyDescription="Subject guides, data booklets and other reference documents will appear here."
        />:<LinkedTeachingResources defaultSubject={subject.label}/>}
      </div>
    </Container>
  );
}
