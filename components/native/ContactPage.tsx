import { Section, Points } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "@/components/native/ContactForm";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /contact/ — the approved drawing: the title alone in the hero, the message
 * form directly under it where the eye lands, then the two halves — what to
 * write in beside what to expect, with the cannot-help list quiet underneath.
 */
export default function ContactPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const byId = (id: string): PageSection | undefined =>
    sections.find((section) => section.id === id);
  const write = byId("what-to-write");
  const expect = byId("what-to-expect");
  const cannot = byId("cannot-help");
  const modified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const cta = content.ctas?.[0];

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        {/* The hero is the title alone; the form sits directly beneath it. */}
        <Section id="write" level={1} title={content.h1} lead={content.heroText}>
          {modified ? <p className="em-legal-meta">{formatMessage(t.lastUpdated, { date: modified })}</p> : null}
        </Section>
        <Section id="contact-form" title={t.contactFormTitle}>
          <ContactForm ui={t} />
        </Section>
        <div className="em-duo em-duo-half">
          {write ? (
            <Section id={write.id} title={write.title} lead={write.body}>
              {write.items?.length ? (
                <Points items={write.items.map((item) => ({ title: item.title, text: item.body }))} />
              ) : null}
            </Section>
          ) : null}
          <div className="em-contact-side">
            {expect ? <Section id={expect.id} title={expect.title} lead={expect.body} /> : null}
            {cannot ? (
              <Section id={cannot.id} title={cannot.title} lead={cannot.body} className="em-quiet-section" />
            ) : null}
          </div>
        </div>
        {cta ? (
          <p className="em-closing-ctas">
            <a className="ss-primary" href={cta.href}>{cta.label}</a>
          </p>
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
