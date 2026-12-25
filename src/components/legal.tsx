export function Legal({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl space-y-10">
      <header className="space-y-3 border-b border-line pb-8">
        <h1 className="h-page">{title}</h1>
        <p className="text-[15px] text-muted">Last updated {updated}</p>
      </header>
      <div className="space-y-8 text-[17px] leading-relaxed [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_p]:text-fg/85 [&_ul]:space-y-2 [&_ul]:text-fg/85">
        {children}
      </div>
    </article>
  );
}
