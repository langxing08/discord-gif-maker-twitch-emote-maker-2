import { Section, Points } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "@/components/native/ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const ctas = content.ctas ?? [];
  return (
    <>
      <SiteHeader config={config} t={t} currentPath={route.path} />
      <main id="main">
        <article className="em-contact-doc">
        <Section id="write" level={1} title={content.h1} lead={content.heroText}>
          {ctas.length ? (
            <p className="em-legal-actions">
              {ctas.map((cta) => <a key={cta.href} className="ss-primary" href="#contact-form">{cta.label}</a>)}
            </p>
          ) : null}
        </Section>
        {/* The form is where the eye lands: name, email, message, and a status line that says whether it stored. */}
        <Section id="contact-form" title={t.contactFormTitle}>
          <ContactForm ui={t} />
        </Section>
        {(content.sections ?? []).map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
            {section.items?.length ? (
              <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
            ) : null}
          </Section>
        ))}
        </article>
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
