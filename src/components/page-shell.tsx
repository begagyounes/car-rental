export function PageShell({
  title,
  wide,
  children,
}: {
  title: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main
      className={`mx-auto flex w-full flex-col gap-4 p-4 sm:p-8 ${wide ? "max-w-6xl" : "max-w-2xl"}`}
    >
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}
