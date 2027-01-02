import { Section, Points, Faq, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor, formatMessage, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/** The one outside source the size table cites; its visible label comes from ui-strings. */
const TWITCH_EMOTE_GUIDELINES = "https://help.twitch.tv/s/article/emote-guidelines?language=en_US";

/**
 * The three sizes drawn to scale on the transparency checkerboard — the drawing that proves the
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

/** The size spec as label-value pairs on row cards (the drawing's dataGrid; phone turns each pair into a labeled row). */
function SizesGrid({ table, t }: { table: NonNullable<PageSection["table"]>; t: UiStrings }) {
  const columns = table.columns.slice(1);
  const sourceUrl = table.rows.find((row) => row.sourceUrl)?.sourceUrl ?? TWITCH_EMOTE_GUIDELINES;
  return (
    <div className="em-datagrid">
      {table.caption ? <p className="em-datagrid-caption">{table.caption}</p> : null}
      {table.rows.map((row, index) => (
        <div key={index} className="em-datacard">
          <p className="em-datacard-name">{row.cells[0]}</p>
          <dl className="em-pairs">
            {columns.map((column, c) => (
              <div key={column} className="em-pair">
                <dt>{column}</dt>
                <dd>{row.cells[c + 1]}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <p className="em-table-note">
        {table.lastCheckedAt ? (
          <>
            <time dateTime={table.lastCheckedAt}>{formatMessage(t.sizesCheckedOn, { date: table.lastCheckedAt })}</time>{" "}
            <a href={sourceUrl} target="_blank" rel="noreferrer">{t.sizesSourceLabel}</a>
          </>
        ) : (
          <a href={sourceUrl} target="_blank" rel="noreferrer">{t.sizesSourceLabel}</a>
        )}
      </p>
      <p className="em-table-note">
        {t.need7tv} <a href="/7tv-emote-maker/">{t.open7tv}</a>
      </p>
      <p className="em-table-note">
        The full <a href="/twitch-emote-sizes/">twitch emote sizes</a> chart — 7TV and Discord sizes explained.
      </p>
    </div>
  );
}

/** Points helper: the section's steps in order, its items as cards. */
function SectionPoints({ section }: { section: PageSection }) {
  return (
    <>
      {section.steps?.length ? (
        <Points ordered items={section.steps.map((step) => ({ title: step.title, text: step.body }))} />
      ) : null}
      {section.items?.length ? (
        <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
      ) : null}
    </>
  );
}

/** The drawing's pair: the worked examples and the size grid, array order kept, each reading the container's full width. */
function DuoRow({ worked, sizes, t }: { worked?: PageSection; sizes?: PageSection; t: UiStrings }) {
  if (!worked && !sizes) return null;
  return (
    <>
      {worked ? (
        <Section id={worked.id} title={worked.title} lead={worked.body}>
          <LadderFigure caption={t.ladderCaption} />
          <SectionPoints section={worked} />
        </Section>
      ) : null}
      {sizes ? (
        <Section id={sizes.id} title={sizes.title} lead={sizes.body}>
          {sizes.table ? <SizesGrid table={sizes.table} t={t} /> : null}
          <SectionPoints section={sizes} />
        </Section>
      ) : null}
    </>
  );
}

/** A section the drawing does not name still renders, in its array slot, from its own fields. */
function GenericSection({ section, t }: { section: PageSection; t: UiStrings }) {
  return (
    <Section id={section.id} title={section.title} lead={section.body}>
      <SectionPoints section={section} />
      {section.table ? <SizesGrid table={section.table} t={t} /> : null}
    </Section>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  const cta = ctas.find((entry) => entry.primary) ?? ctas[0];
  const secondCta = ctas.find((entry) => !entry.primary);
  const worked = sections.find((section) => section.id === "worked-examples");

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        {/* First screen: the H1 and the tool, nothing above the H1 (EmoteTool renders the HeroTool). */}
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" title={content.h1} intro={content.heroText} />
        {sections.map((section) => {
          if (section.id === "tool") {
            return (
              <Section key={section.id} id="how-it-works" title={section.title} lead={section.body}>
                <SectionPoints section={section} />
              </Section>
            );
          }
          if (section.id === "worked-examples") {
            return <DuoRow key="worked-and-sizes" worked={section} sizes={sections.find((s) => s.id === "sizes")} t={t} />;
          }
          if (section.id === "sizes") {
            return worked ? null : <DuoRow key="worked-and-sizes" sizes={section} t={t} />;
          }
          if (section.id === "faq") {
            return faq.length ? (
              <Section key={section.id} id="faq" title={section.title} lead={section.body}>
                <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
              </Section>
            ) : null;
          }
          return <GenericSection key={section.id} section={section} t={t} />;
        })}
        {cta ? (
          <Closing
            id="emote-action"
            title={t.homeClosingTitle}
            line={t.homeClosingLine}
            action={
              <span className="em-closing-ctas">
                <a className="ss-primary" href={cta.href}>{cta.label}</a>
                {secondCta ? <a className="ss-secondary" href={secondCta.href}>{secondCta.label}</a> : null}
              </span>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
