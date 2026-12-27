import { Section, Points, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/** The one outside source the size table cites; its label comes from ui-strings. */
const TWITCH_EMOTE_GUIDELINES = "https://help.twitch.tv/s/article/emote-guidelines?language=en_US";

/**
 * The three Twitch emote sizes at their true relative scale, sitting on one
 * baseline over the transparency checkerboard — the drawing that proves the
 * page's whole point: one picture in, 112 / 56 / 28 px out.
 */
function LadderFigure({ caption }: { caption: string }) {
  return (
    <figure className="em-ladder">
      <svg viewBox="0 0 300 172" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="em-ladder-checker" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="var(--checker-b, #F1E4DA)" />
            <rect width="4" height="4" fill="var(--checker-a, #FFFFFF)" />
            <rect x="4" y="4" width="4" height="4" fill="var(--checker-a, #FFFFFF)" />
          </pattern>
        </defs>
        <line x1="10" y1="152" x2="290" y2="152" stroke="var(--accent, #D6246E)" strokeWidth="2" />
        <rect x="12" y="40" width="112" height="112" fill="url(#em-ladder-checker)" stroke="var(--line, #E2D4C8)" />
        <rect x="140" y="96" width="56" height="56" fill="url(#em-ladder-checker)" stroke="var(--line, #E2D4C8)" />
        <rect x="212" y="124" width="28" height="28" fill="url(#em-ladder-checker)" stroke="var(--line, #E2D4C8)" />
        <text x="68" y="168" textAnchor="middle" fontSize="12" fill="var(--em-muted, #6B5A50)">112 px</text>
        <text x="168" y="168" textAnchor="middle" fontSize="12" fill="var(--em-muted, #6B5A50)">56 px</text>
        <text x="226" y="168" textAnchor="middle" fontSize="12" fill="var(--em-muted, #6B5A50)">28 px</text>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** Sections render in the content array's order; each one's shape picks its presentation. */
function HomeSection({ section, t }: { section: PageSection; t: ReturnType<typeof uiStringsFor> }) {
  if (section.steps?.length) {
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
        <Points ordered items={section.steps.map((step) => ({ title: step.title, text: step.body }))} />
      </Section>
    );
  }
  if (section.table) {
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body} aside={<LadderFigure caption={t.ladderCaption} />}>
        <div className="ss-scroll">
          <table>
            {section.table.caption ? <caption>{section.table.caption}</caption> : null}
            <thead>
              <tr>{section.table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
            </thead>
            <tbody>
              {section.table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.cells.map((cell, cellIndex) => cellIndex === 0
                    ? <th key={cellIndex} scope="row">{inline(cell)}</th>
                    : <td key={cellIndex}>{inline(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {section.table.lastCheckedAt ? (
          <p className="em-table-note">
            <time dateTime={section.table.lastCheckedAt}>{formatMessage(t.sizesCheckedOn, { date: section.table.lastCheckedAt })}</time>{" "}
            <a href={TWITCH_EMOTE_GUIDELINES} target="_blank" rel="noreferrer">{t.sizesSourceLabel}</a>
          </p>
        ) : null}
      </Section>
    );
  }
  if (section.items?.length) {
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
        <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
      </Section>
    );
  }
  return (
    <Section key={section.id} id={section.id} title={section.title}>
      <p>{inline(section.body)}</p>
    </Section>
  );
}

function RelatedLine({ template, href, label }: { template: string; href: string; label: string }) {
  const at = template.indexOf("{tool}");
  if (at < 0) return <p>{inline(template)}</p>;
  return (
    <p>
      {inline(template.slice(0, at))}
      <a href={href}>{label}</a>
      {inline(template.slice(at + "{tool}".length))}
    </p>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];

  // Sections stay in the content array's order; the last plain section is the
  // page's one closing action, and the questions sit just before it.
  const isPlain = (section: PageSection) => !section.items?.length && !section.table && !section.steps?.length;
  const last = sections[sections.length - 1];
  const closing = last && isPlain(last) ? last : null;
  const flow = closing ? sections.slice(0, -1) : sections;
  const cta = ctas.find((entry) => entry.primary) ?? ctas[0];

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" title={content.h1} intro={content.heroText} />
        {flow.map((section) => <HomeSection key={section.id} section={section} t={t} />)}
        <Section id="related-tools" title={t.relatedTitle}>
          <RelatedLine template={t.sevenTvRelated} href="/7tv-emote-maker/" label={t.sevenTvLinkLabel} />
        </Section>
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing && cta ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={<a className="ss-primary" href="#tool">{cta.label}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
