// Shared typography for Rich Text HTML so headings, lists, indents and
// sub/superscripts look the same in the admin editor and on the student
// Learn page (and the admin "Preview as Student"). Tailwind arbitrary-variant
// classes; kept as complete literal strings so Tailwind's scanner sees them.
export const RICH_TEXT_TYPOGRAPHY = [
  "[&_h1]:my-3 [&_h1]:text-[1.9rem] [&_h1]:leading-tight [&_h1]:font-bold",
  "[&_h2]:my-3 [&_h2]:text-[1.5rem] [&_h2]:leading-snug [&_h2]:font-bold",
  "[&_h3]:my-2 [&_h3]:text-[1.25rem] [&_h3]:font-bold",
  "[&_h4]:my-1.5 [&_h4]:text-[1.1rem] [&_h4]:font-semibold",
  "[&_p+p]:mt-3 [&_p+ul]:mt-3 [&_p+ol]:mt-3 [&_ul+p]:mt-3 [&_ol+p]:mt-3",
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_li>ul]:my-0 [&_li>ol]:my-0",
  "[&_a]:text-[var(--color-indigo)] [&_a]:underline",
  // <sub>/<sup> size and offset are global rules in src/styles/typography.css (one place, also used by every other text surface).
].join(" ");

// Student/preview only: the surrounding block is justified body text, but
// headings stay left unless the author aligned them (inline text-align wins).
export const RICH_TEXT_STUDENT_HEADINGS = "[&_h1]:text-left [&_h1]:text-[var(--color-ink)] [&_h2]:text-left [&_h2]:text-[var(--color-ink)] [&_h3]:text-left [&_h3]:text-[var(--color-ink)] [&_h4]:text-left [&_h4]:text-[var(--color-ink)]";
