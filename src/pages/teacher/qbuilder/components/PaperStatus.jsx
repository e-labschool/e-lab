import { AlertCircle } from "lucide-react";
import { useQBuilder } from "../context/QBuilderContext.jsx";
import Button from "../../../../components/ui/Button.jsx";
import LoadingState from "../../../../components/ui/LoadingState.jsx";

export default function PaperStatus() {
  const { loadingPaper, paperReady, paperError, retryPapers, dismissPaperError } = useQBuilder();
  if (loadingPaper) return <LoadingState className="qbuilder-chrome py-4" compact label="Loading your papers" />;
  if (!paperError) return null;
  return (
    <div role="alert" className="qbuilder-chrome qb-alert">
      <span className="flex min-w-0 items-start gap-2"><AlertCircle size={18} className="shrink-0" />{paperError}</span>
      {!paperReady ? <Button size="sm" variant="secondary" onClick={retryPapers}>Retry</Button> : <Button size="sm" variant="ghost" onClick={dismissPaperError}>Dismiss</Button>}
    </div>
  );
}
