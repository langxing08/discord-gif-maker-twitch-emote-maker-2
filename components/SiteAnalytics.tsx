"use client";
import { useEffect } from "react";

/** Every analytics tag Shipsite keeps current in lib/site-config.json,
 *  rendered from the site's analyticsTags on production builds only — a
 *  preview build never reports (PageRenderer gates it too). Each configured
 *  vendor gets its ordinary bootstrap written as code below (never as script
 *  text), then its script is appended async to the head, so nothing blocks
 *  the page. An unset id loads nothing. A script is only appended when the
 *  same src is not already in the head, so re-mounts never duplicate a tag.
 *  lib/shipsite-events.ts reuses window.gtag and window.clarity from here. */

type AnalyticsTags = {
  ga4?: string | null;
  clarity?: string | null;
  cloudflare?: string | null;
  gtm?: string | null;
  plausible?: { src: string; domain: string } | null;
};

type ClarityWindow = Window & {
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

export default function SiteAnalytics({ tags }: { tags: AnalyticsTags }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const w = window as ClarityWindow;
    const appended = (src: string) =>
      Array.from(document.head.querySelectorAll("script[src]")).some((s) => (s as HTMLScriptElement).src === src);
    const add = (src: string, attrs: Record<string, string> = {}) => {
      if (appended(src)) return;
      const script = document.createElement("script");
      script.async = true;
      script.src = src;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };

    const ga4 = tags.ga4?.trim();
    if (ga4 && /^[A-Z]-[A-Za-z0-9]{4,}$/.test(ga4)) {
      w.dataLayer = w.dataLayer || [];
      if (!w.gtag) w.gtag = function (...args: unknown[]) { w.dataLayer!.push(args); };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      add(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    const clarity = tags.clarity?.trim();
    if (clarity && /^[A-Za-z0-9]{6,}$/.test(clarity)) {
      const queue: NonNullable<ClarityWindow["clarity"]> = function (...args: unknown[]) { queue.q?.push(args); };
      queue.q = queue.q || [];
      w.clarity = w.clarity || queue;
      add(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    const gtm = tags.gtm?.trim();
    if (gtm && /^[A-Z0-9_-]{4,}$/.test(gtm)) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      add(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    const cloudflare = tags.cloudflare?.trim();
    if (cloudflare) {
      add("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }

    const plausible = tags.plausible;
    if (plausible) {
      try {
        const url = new URL(plausible.src);
        if (url.protocol === "https:" && plausible.domain) {
          add(plausible.src, { "data-domain": plausible.domain });
        }
      } catch {
        // An invalid plausible.src is skipped, never guessed at.
      }
    }
  }, [tags]);
  return null;
}
