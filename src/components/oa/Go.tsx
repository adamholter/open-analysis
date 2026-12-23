"use client";
import type { Route } from "next";
import Link from "next/link";
import { useState, type ComponentProps } from "react";

/** A link that prefetches its page when the pointer or focus reaches it, so a long list doesn't prefetch every row. */
export function Go(props: Omit<ComponentProps<typeof Link>, "prefetch" | "href"> & { href: `/models/${string}` | `/benchmarks/${string}` }) {
  const [warm, setWarm] = useState(false), heat = () => setWarm(true);
  return <Link {...props} href={props.href as Route} prefetch={warm ? null : false} onPointerEnter={(e) => { heat(); props.onPointerEnter?.(e); }} onTouchStart={heat} onFocus={heat} />;
}
