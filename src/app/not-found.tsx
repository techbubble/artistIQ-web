import Link from "next/link";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl space-y-6 pt-16 text-center">
      <h1 className="h-page">Not found</h1>
      <p className="text-lg text-muted">This page does not exist, or it belongs to a private DNA.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/draw" className="btn-primary btn-lg">Draw</Link>
        <Link href="/" className="btn-ghost btn-lg">Home</Link>
      </div>
    </div>
  );
}
