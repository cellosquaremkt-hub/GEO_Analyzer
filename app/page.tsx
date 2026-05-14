import { UrlInputForm } from "@/components/UrlInputForm";

export default function Home() {
  return (
    <main className="min-h-screen bg-geo-bg px-4 py-6 text-geo-ink sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-3xl flex-col justify-center">
        <UrlInputForm />
      </div>
    </main>
  );
}
