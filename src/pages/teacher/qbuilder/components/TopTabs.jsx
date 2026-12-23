import { Plus, BookOpen, PenLine, FolderOpen, FileText } from "lucide-react";
import Button from "../../../../components/ui/Button.jsx";
import { useQBuilder } from "../context/QBuilderContext.jsx";

const TABS = [
  { id: "bank", label: "Question Bank", icon: BookOpen },
  { id: "my-questions", label: "My Questions", icon: PenLine },
  { id: "my-papers", label: "My Papers", icon: FolderOpen },
];

export default function TopTabs({ activeTab, onChangeTab, onCreateQuestion, onViewDraft }) {
  const { draft, paperReady, paperBusy } = useQBuilder();
  return (
    <div className="qb-toolbar qbuilder-chrome">
      <nav className="qb-navigation" aria-label="Question Builder views">
        {TABS.map(({id,label,icon: Icon}) => <button key={id} type="button" onClick={() => onChangeTab(id)} aria-pressed={activeTab === id}><Icon size={16} />{label}</button>)}
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        {activeTab !== "bank" && <Button variant="secondary" size="sm" disabled={!paperReady || !!paperBusy || !draft.questions.length} onClick={onViewDraft}><FileText size={15} /> Draft ({draft.questions.length})</Button>}
        <Button size="md" onClick={onCreateQuestion}><Plus size={17} /> Create question</Button>
      </div>
    </div>
  );
}
