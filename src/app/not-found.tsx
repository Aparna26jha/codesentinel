import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card">
      <p className="kicker">404</p>
      <h1>That page is not here</h1>
      <p className="sub">The scanner, the archive, and the method page are the parts worth opening.</p>
      <Link className="btn btn-primary" href="/" style={{ marginTop: 16 }}>
        Back to overview
      </Link>
    </div>
  );
}
