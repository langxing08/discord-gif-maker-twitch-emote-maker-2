"use client";

import { usePathname } from "next/navigation";
import { Header, Footer, Brand } from "@/components/Layout";
import type { SiteConfig } from "@/lib/site-config";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

type ChromeStrings = Pick<UiStrings, "skipToContent" | "navContact" | "headerCta" | "menuLabel" | "footerCopyright" | "footerMadeWith">;

/** The one header link whose page is on screen gets aria-current="page". */
function isCurrent(href: string, path: string): boolean {
  const left = href.endsWith("/") ? href : `${href}/`;
  const right = path.endsWith("/") ? path : `${path}/`;
  return left === right;
}

/**
 * The site's shared header: the skip link first, the brand on the left, the
 * nav links grouped close (config.nav, plus Contact so every visitor can
 * reach it), and the one main action at the right end — the tool. The kit
 * folds the links into a drawer when the row is narrow.
 */
export function SiteHeader({
  config,
  t,
  currentPath,
}: {
  config: SiteConfig;
  t: ChromeStrings;
  /** Optional: overrides usePathname for callers that already know the path. */
  currentPath?: string;
}) {
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "/";
  return (
    <>
      <a className="em-skip" href="#main">{t.skipToContent}</a>
      <Header
        brand={<Brand name={config.brandName} logo={config.brandLogo} href="/" />}
        links={<>
          {config.nav.map((item) => (
            <a key={item.href} href={item.href} aria-current={isCurrent(item.href, path) ? "page" : undefined}>{item.label}</a>
          ))}
          {(config.navGroups ?? []).flatMap((group) => group.items).map((item) => (
            <a key={item.href} href={item.href} aria-current={isCurrent(item.href, path) ? "page" : undefined}>{item.label}</a>
          ))}
          <a href="/contact/" aria-current={isCurrent("/contact/", path) ? "page" : undefined}>{t.navContact}</a>
        </>}
        actions={<a className="ss-primary em-header-cta" href="/#tool">{t.headerCta}</a>}
        menuLabel={t.menuLabel}
      />
    </>
  );
}

/**
 * The site's shared footer: one column per group from config.footerGroups
 * (every page of the site is in one of them), then the small print — the
 * note the site ships with, the year's copyright, and the builder credit
 * the Free plan carries.
 */
export function SiteFooter({ config, t }: { config: SiteConfig; t: ChromeStrings }) {
  return (
    <Footer
      smallprint={<>
        <span>{config.footerNote}</span>
        <span>{formatMessage(t.footerCopyright, { year: new Date().getFullYear() })}</span>
        <a href="https://shipsite.ai" rel="noreferrer">{t.footerMadeWith}</a>
      </>}
    >
      {(config.footerGroups ?? []).map((group) => (
        <div key={group.title} className="em-footer-col">
          <h2 className="em-footer-title">{group.title}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}><a href={link.href}>{link.label}</a></li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
