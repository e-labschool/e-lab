// Pure presentation helpers; never change canonical filtering or frozen paper data.
export const QUESTION_PAGE_SIZE = 24;
export function pageOfQuestions(questions, requestedPage, pageSize = QUESTION_PAGE_SIZE) {
  const size = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : QUESTION_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(questions.length / size));
  const page = Math.min(totalPages, Math.max(1, Math.trunc(Number(requestedPage) || 1)));
  const start = (page - 1) * size;
  return { page, totalPages, first: questions.length ? start + 1 : 0, last: Math.min(start + size, questions.length), items: questions.slice(start, start + size) };
}

// Lock is synchronous (unlike React state), so two fast clicks cannot create
// two drafts or race a save with a reorder. It is local to one mounted workspace.
export function createPaperActionLock() {
  let active = false;
  return {
    acquire() { if (active) return false; active = true; return true; },
    release() { active = false; },
    get active() { return active; },
  };
}
