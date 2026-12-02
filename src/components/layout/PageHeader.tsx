export function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="border-b border-slate-200 pb-5">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
    </header>
  );
}
