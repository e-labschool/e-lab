import { useEffect, useMemo, useState } from "react";
import { useDeckUserId } from "../decks/useDeckUser.js";
import { listMasters, listCopies } from "../decks/deckService.js";
import { useVisibleResources } from "../useVisibleResources.js";
import { isResourceVisibleToAudience } from "../resourceService.js";
import { getAllResources } from "../../data/resources-registry.js";
import { getPublishedCanonicalQuestions } from "../canonicalQuestions.js";
import { buildBank } from "./bank.js";

/** Everything a teacher can add to a lesson, as one list. A teacher's own copy of a deck replaces the original in the bank. */
export function usePlannerBank() {
  const uid = useDeckUserId();
  const { resources, loading: resLoading } = useVisibleResources();
  const [decks, setDecks] = useState([]); const [questions, setQuestions] = useState([]); const [ready, setReady] = useState(false);
  useEffect(() => {
    let off = false;
    Promise.all([listMasters(), listCopies(uid), getPublishedCanonicalQuestions().catch(() => [])]).then(([m, c, q]) => {
      if (off) return;
      const copied = new Set(c.map((d) => d.masterId).filter(Boolean));
      setDecks([...m.filter((d) => !copied.has(d.id)), ...c.map((d) => ({ ...d, title: d.title }))]); setQuestions(q); setReady(true);
    });
    return () => { off = true; };
  }, [uid]);
  const items = useMemo(() => buildBank({
    decks, questions,
    resources: resources.filter((r) => isResourceVisibleToAudience(r, "teacher")),
    sims: getAllResources().filter((r) => r.audience === "teacher" || r.audience === "both"),
  }), [decks, questions, resources]);
  return { items, loading: !ready || resLoading };
}
