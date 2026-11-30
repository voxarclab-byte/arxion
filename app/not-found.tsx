import Link from "next/link";

export default function NotFound() {
  return (
    <div>
      <h1 className="display">That page is not here</h1>
      <p className="lede">The link may be old. Today’s papers are still on the home screen.</p>
      <Link href="/" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-teal px-5 font-bold text-white">Back to today</Link>
    </div>
  );
}
