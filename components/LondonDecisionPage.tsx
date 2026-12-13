import Link from "next/link";
import type { ReactNode } from "react";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo-data";

export function londonDecisionMetadata(title: string, description: string, path: string): Metadata {
  return { title, description, alternates: { canonical: SITE_URL + path } };
}

export default function LondonDecisionPage({ title, intro, children }: {
  title: string; intro: string; children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-slate-950 px-5 py-10 text-slate-100 sm:px-8 print:min-h-0 print:bg-white print:px-0 print:py-0 print:text-black">
      <div className="mx-auto max-w-5xl">
        <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap gap-3 text-sm text-emerald-300 print:hidden">
          <Link href="/">Where in London</Link><Link href="/guides">London guides</Link>
        </nav>
        <h1 className="max-w-3xl text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="mb-8 mt-4 max-w-3xl text-slate-300 print:text-black">{intro}</p>
        {children}
      </div>
    </main>
  );
}
