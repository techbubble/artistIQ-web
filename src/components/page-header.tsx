export function PageHeader({ title, description, actions }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
      <div className="max-w-2xl space-y-3">
        <h1 className="h-page">{title}</h1>
        {description && <p className="text-lg leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}
