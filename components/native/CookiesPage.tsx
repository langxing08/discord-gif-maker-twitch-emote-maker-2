import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { LegalDoc } from "@/components/native/LegalDoc";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

export default function CookiesPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  return (
    <>
      <SiteHeader config={config} t={t} currentPath={route.path} />
      <main id="main"><LegalDoc content={content} t={t} /></main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
