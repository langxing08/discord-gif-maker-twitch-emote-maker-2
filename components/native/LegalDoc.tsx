import { Section, inline } from "@/components/Layout";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import type { PageContent } from "@/lib/content";

/**
 * A legal document as its draft draws it: the h1 with its lede, the date it
 * was last updated, any call to action the copy carries, then each section
 * — heading, body and titled items — in the content array's order.
 */
export function LegalDoc({ content, t }: { content: PageContent; t: UiStrings }) {
  const modified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const ctas = content.ctas ?? [];
  return (
    <article className="em-legal-doc">
      <Section id="policy" level={1} title={content.h1} lead={content.heroText}>
        {modified ? <p className="em-legal-meta">{formatMessage(t.lastUpdated, { date: modified })}</p> : null}
        {ctas.length ? (
          <p className="em-legal-actions">
            {ctas.map((cta) => <a key={cta.href} className="ss-primary" href={cta.href}>{cta.label}</a>)}
          </p>
        ) : null}
      </Section>
      {(content.sections ?? []).map((section) => (
        <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
          {section.items?.length ? (
            <ul className="em-legal-list">
              {section.items.map((item) => (
                <li key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{inline(item.body)}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </Section>
      ))}
      </article>
  );
}
