import { en } from "@/content/en";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">{en.appName}</h1>
      <p>{en.tagline}</p>
    </main>
  );
}
