import { Section, Points, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "@/components/native/ContactForm";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

export default function ContactPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const ctas = content.ctas ?? [];
  // The same last-updated marker the legal pages render (LegalDoc), driven by
  // the page's own schema.dateModified.
  const modified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <article className="em-contact-doc">
        <Section id="write" level={1} title={content.h1}>
          <p>{inline(content.heroText)}</p>
          {modified ? <p className="em-legal-meta">{formatMessage(t.lastUpdated, { date: modified })}</p> : null}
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
