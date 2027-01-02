import type { ReactNode } from "react";
import { Section, Points, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor, formatMessage, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /twitch-emote-sizes/ — the twitch emote sizes reference page: the
 * 112 / 56 / 28 px chart with each size's role and file cap, the 7TV and
 * Discord size explanations, and one closing action into the resizer, the
 * guide and the home-page maker. Follows the resizer page's pattern: the
 * approved copy renders verbatim, and inline [label](/path/) links in the
 * JSON become anchors.
 */

/** The one outside source the size chart cites. */
const TWITCH_EMOTE_GUIDELINES = "https://help.twitch.tv/s/article/emote-guidelines?language=en_US";

/** Inline [label](/href/) links become anchors; every other character of the
    approved copy stays exactly as written. */
function inlineNodes(text: string, keyBase: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let cursor = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    nodes.push(
      <a key={`${keyBase}-link-${index}`} href={match[2]}>{match[1]}</a>,
    );
    cursor = match.index + match[0].length;
    index += 1;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

/** A copy section: the approved body renders as children so its inline links
    become anchors; the table keeps its real markup with the source note; the
    items render as the kit's Points cards in their JSON order. */
function CopySection({ id, section, t }: { id: string; section: PageSection; t: UiStrings }) {
  const table = section.table;
  const sourceUrl =
    table?.rows.map((row) => row.sourceUrl).find((url): url is string => typeof url === "string") ??
    TWITCH_EMOTE_GUIDELINES;
  return (
    <Section id={id} title={section.title} lead={undefined}>
      {section.body ? <p>{inlineNodes(section.body, section.id)}</p> : null}
      {table ? (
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
            ) : null}{" "}
            <a href={sourceUrl} target="_blank" rel="noreferrer">{t.sizesSourceLabel}</a>
          </p>
        </div>
      ) : null}
      {section.items?.length ? (
        <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
      ) : null}
    </Section>
  );
}

export default function TwitchEmoteSizesPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  const closing = sections.find((section) => section.id === "sizes-now");

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        {/* First screen: the H1 around the twitch emote sizes keyword, with the
            two named entries — the maker for a full export, the resizer for a
            finished picture. */}
        <Section id="intro" level={1} title={content.h1} lead={content.heroText}>
          <div className="ss-action">
            {ctas.map((cta) => (
              <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                {cta.label}
              </a>
            ))}
          </div>
        </Section>
        {sections.map((section) => {
          if (section.id === "sizes-now") return null; // the closing renders once at the end
          return <CopySection key={section.id} id={section.id} section={section} t={t} />;
        })}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq
              items={faq.map((entry) => ({ question: inline(entry.question), answer: inline(entry.answer) }))}
            />
          </Section>
        ) : null}
        <Closing
          id={closing?.id ?? "sizes-now"}
          title={closing?.title}
          line={closing?.body}
          action={
            <span className="em-closing-ctas">
              <a className="ss-primary" href="/twitch-emote-resizer/">Run the twitch emote resizer</a>
              <a className="ss-secondary" href="/how-to-make-twitch-emotes/">Read how to make Twitch emotes</a>
              <a className="ss-secondary" href="/">Open the free emote maker</a>
            </span>
          }
        />
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
