import Link from "next/link";

export default function NotFound() {
  return (
    <main className="route-status">
      <span className="eyebrow">Page not found</span>
      <h1>Let’s get back to the house.</h1>
      <p>The page you requested does not exist. Your saved design is available from the studio.</p>
      <div className="route-status__actions">
        <Link href="/studio" className="button button--primary">Open design studio</Link>
        <Link href="/" className="button button--text">Return home</Link>
      </div>
    </main>
  );
}
