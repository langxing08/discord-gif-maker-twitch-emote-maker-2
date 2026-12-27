"use client";
import { useEffect } from "react";

/** GA4 (owner requests orq_re5obvv1f8 / orq_r1apl7h01n): the standard
 *  gtag.js snippet, mounted from the site's analyticsTags on production
 *  builds only — a preview build never reports (PageRenderer gates it). An
 *  empty id renders nothing and loads nothing. The script is appended
 *  async, so it never blocks the page; lib/shipsite-events.ts reuses the
 *  same window.gtag once it exists. */
export default function SiteAnalytics({ ga4 }: { ga4: string }) {
  useEffect(() => {
    if (!ga4 || !/^[A-Z]-[A-Za-z0-9]{4,}$/.test(ga4)) return;
    const w = window as Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    const push = (...args: unknown[]) => { w.dataLayer!.push(args); };
    if (!w.gtag) w.gtag = push;
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
    document.head.appendChild(script);
    push("js", new Date());
    push("config", ga4);
    return () => { script.remove(); };
  }, [ga4]);
  return null;
}
