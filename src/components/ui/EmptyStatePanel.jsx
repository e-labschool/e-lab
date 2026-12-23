export default function EmptyStatePanel({ icon: Icon, title, description, items }) {
  return (
    <div className="elab-empty-state">
      {Icon && <span className="elab-empty-icon"><Icon size={25} aria-hidden="true" strokeWidth={1.75} /></span>}
      <p className="elab-empty-title">{title}</p>
      {description && <p className="elab-empty-description">{description}</p>}
      {items && items.length > 0 && (
        <ul className="mx-auto mt-4 flex max-w-sm flex-col gap-1.5 text-sm text-[var(--color-ink-soft)]">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
