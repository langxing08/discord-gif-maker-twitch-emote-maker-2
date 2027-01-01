import { Section, Points, Faq, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor, formatMessage, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /7tv-emote-maker/ — the approved drawing: the homepage's export pipeline
 * opened preset for 7TV (64 px chat file + 256 px detail file, one crop, one
 * ZIP), then the spec pair — the two files as label-value cards beside the
 * platform comparison — questions, and one closing action back to the tool.
 */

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

/** The 7TV file spec as label-value pairs on row cards (the drawing's dataGrid; phones stack each card). */
function SpecGrid({ table, t }: { table: NonNullable<PageSection["table"]>; t: UiStrings }) {
  const columns = table.columns.slice(1);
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
      {table.lastCheckedAt ? (
        <p className="em-table-note">
          <time dateTime={table.lastCheckedAt}>
            {formatMessage(t.sevenTvSpecChecked, { date: table.lastCheckedAt })}
          </time>
        </p>
      ) : null}
    </div>
  );
}

/** The platform comparison keeps its real table; each outside source stays a working link. */
function ComparisonTable({ table, t }: { table: NonNullable<PageSection["table"]>; t: UiStrings }) {
  const sources = Array.from(
    new Set(
      table.rows
        .map((row) => row.sourceUrl)
        .filter((url): url is string => typeof url === "string" && !url.includes("emotemaker.org")),
    ),
  );
  return (
    <div className="ss-scroll">
      <table>
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.cells.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="em-table-note">
        {table.lastCheckedAt ? (
          <time dateTime={table.lastCheckedAt}>
            {formatMessage(t.sizesCheckedOn, { date: table.lastCheckedAt })}
          </time>
        ) : null}
        {sources.length ? (
          <>
            {" "}
            <a href={sources[0]} target="_blank" rel="noreferrer">{t.platformSourceLabel}</a>
          </>
        ) : null}
      </p>
    </div>
  );
}

/** The drawing's pair: the file spec in the narrow column beside the wide comparison (array order kept). */
function DuoRow({ specs, comparison, t }: { specs?: PageSection; comparison?: PageSection; t: UiStrings }) {
  if (!specs && !comparison) return null;
  return (
    <div className="em-duo em-duo-7tv">
      {specs ? (
        <Section id={specs.id} title={specs.title} lead={specs.body}>
          {specs.table ? <SpecGrid table={specs.table} t={t} /> : null}
          <SectionPoints section={specs} />
        </Section>
      ) : null}
      {comparison ? (
        <Section id={comparison.id} title={comparison.title} lead={comparison.body}>
          <SectionPoints section={comparison} />
          {comparison.table ? <ComparisonTable table={comparison.table} t={t} /> : null}
        </Section>
      ) : null}
    </div>
  );
}

/** A section the drawing does not name still renders, in its array slot, from its own fields. */
function GenericSection({ section, t }: { section: PageSection; t: UiStrings }) {
  return (
    <Section id={section.id} title={section.title} lead={section.body}>
      <SectionPoints section={section} />
      {section.table ? <ComparisonTable table={section.table} t={t} /> : null}
    </Section>
  );
}

export default function SevenTvPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const specs = sections.find((section) => section.id === "specs");

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        {/* First screen: the H1 and the tool, opened on the 7TV preset; the in-card switch can go back to Twitch without losing the picture. */}
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" defaultPreset="7tv" title={content.h1} intro={content.heroText} />
        {sections.map((section) => {
          if (section.id === "tool") {
            return (
              <Section key={section.id} id="tool-workflow" title={section.title} lead={section.body}>
                <SectionPoints section={section} />
              </Section>
            );
          }
          if (section.id === "specs") {
            return (
              <DuoRow
                key="specs-and-comparison"
                specs={section}
                comparison={sections.find((s) => s.id === "comparison")}
                t={t}
              />
            );
          }
          if (section.id === "comparison") {
            return specs ? null : <DuoRow key="specs-and-comparison" comparison={section} t={t} />;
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
        <Closing
          id="emote-action"
          title={t.sevenTvClosingTitle}
          line={t.sevenTvClosingLine}
          action={
            <span className="em-closing-ctas">
              <a className="ss-primary" href="#tool">{t.sevenTvCta}</a>
              <a className="ss-secondary" href="/discord-emoji-maker/">{t.linkDiscordMaker}</a>
            </span>
          }
        />
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
