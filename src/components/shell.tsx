"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AUTHOR, ENGINE } from "@/lib/constants";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/scan", label: "Scanner" },
  { href: "/history", label: "Archive" },
  { href: "/rules", label: "Rule catalog" },
  { href: "/methodology", label: "Method" },
  { href: "/about", label: "About" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="shell">
      <aside className={`sidebar no-print ${open ? "open" : ""}`}>
        <Link href="/" className="brand">
          <Mark />
          <div>
            <strong>CODESENTINEL</strong>
            <span>Static malware analysis</span>
          </div>
        </Link>
        <nav className="nav">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={active ? "active" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="side-foot">
          <p>Made by</p>
          <strong>{AUTHOR.name}</strong>
          <em>{AUTHOR.roll}</em>
        </div>
      </aside>
      {open ? <button className="scrim" type="button" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <div className="main">
        <header className="topbar no-print">
          <div className="row">
            <button className="btn menu-btn" type="button" onClick={() => setOpen(true)}>
              Menu
            </button>
            <span className="engine-pill">Engine {ENGINE.version} · files are not executed</span>
          </div>
          <span className="who">
            {AUTHOR.name} · {AUTHOR.roll}
          </span>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="#090b10" stroke="#2c364a" />
      <path d="M18 6.5 28.5 12.5v11L18 29.5 7.5 23.5v-11L18 6.5Z" fill="none" stroke="#dff56a" strokeWidth="1.6" />
      <circle cx="18" cy="18" r="2.7" fill="#dff56a" />
    </svg>
  );
}
