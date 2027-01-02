import type { ReactNode } from "react";
import { Section, Faq, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /twitch-emote-resizer/ — the approved drawing: the site's existing
 * browser-side emote engine opened on the Twitch preset — one square crop
 * exporting 112 / 56 / 28 px transparent PNGs (one ZIP plus a download per
 * size, nothing uploaded, no account), then the size ladder with the Discord
 * 128px note, the worked example, the free/local story, questions, and one
 * closing action back to the tool.
 *
 * This page's JSON carries its cross-links inline as [label](/path/) inside
 * body copy, so the copy helper below turns those into real anchors; the
 * approved wording itself renders verbatim.
 */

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

/** A copy section: the approved body line renders as children (not Section's
    lead) so its inline links become anchors, then the items as title/body
    cards in their JSON order. */
function CopySection({ id, section }: { id: string; section: PageSection }) {
  return (
    <Section id={id} title={section.title} lead={undefined}>
      {section.body ? <p>{inlineNodes(section.body, section.id)}</p> : null}
      {section.items?.length ? (
        <div>
          {section.items.map((item, itemIndex) => (
            <div key={item.title}>
              <h3>{item.title}</h3>
              {item.body ? <p>{inlineNodes(item.body, `${section.id}-${itemIndex}`)}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
    </Section>
  );
}

export default function TwitchEmoteResizerPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const closing = sections.find((section) => section.id === "resize-now");

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        {/* First screen: the H1 and the resizer itself, opened on the Twitch
            preset — one framed square writes the 112 / 56 / 28 px set right in
            the browser; the in-card switch can jump to the Discord or 7TV
            sizes without losing the picture. */}
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" defaultPreset="twitch" title={content.h1} intro={content.heroText} />
        {sections.map((section) => {
          if (section.id === "resize-now") return null; // the closing renders once at the end, by its stable id
          if (section.id === "tool") {
            // #tool is the live workbench above, so the copy section takes a workflow id.
            return <CopySection key={section.id} id="tool-workflow" section={section} />;
          }
          return <CopySection key={section.id} id={section.id} section={section} />;
        })}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        <Closing
          id={closing?.id ?? "resize-now"}
          title={closing?.title}
          line={closing?.body}
          action={
            <span className="em-closing-ctas">
              {(content.ctas ?? []).map((cta) => (
                <a key={cta.href} className="ss-secondary" href={cta.href}>{cta.label}</a>
              ))}
              <a className="ss-secondary" href="/twitch-emote-sizes/">Twitch emote sizes chart</a>
            </span>
          }
        />
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
