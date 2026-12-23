"use client";
import { useEffect, useState, type ReactNode } from "react";

/** Stays under the header while the page scrolls: where you are, and the models every chart shows. */
export function SectionBar({ items, children }: { items: { id: string; label: string }[]; children: ReactNode }) {
  const [on, setOn] = useState(items[0].id);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.35;
      let now = items[0].id;
      for (const { id } of items) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line) now = id;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) now = items[items.length - 1].id;
      setOn(now);
    };
    const later = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => { window.removeEventListener("scroll", later); window.removeEventListener("resize", later); cancelAnimationFrame(frame); };
  }, [items]);
  return (
    <div className="oa-secbar">
      <nav aria-label="Sections">{items.map((i) => <a key={i.id} href={`#${i.id}`} aria-current={on === i.id ? "location" : undefined}>{i.label}</a>)}</nav>
      <select className="oa-select" aria-label="Section" value={on} onChange={(e) => document.getElementById(e.target.value)?.scrollIntoView()}>{items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}</select>
      {children}
    </div>
  );
}
