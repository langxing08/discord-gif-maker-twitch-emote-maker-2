import { Section, Points, Cards, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /7tv-emote-maker/ — the approved 7TV preset of the homepage's browser
 * export pipeline, rendered from content/7tv-emote-maker.json. The tool
 * opens on the 7TV preset (64px + 256px export, 64px chat preview); the
 * quiet in-card preset switch beside it can go back to Twitch without
 * clearing the loaded picture or the framing edits.
 */
export default function SevenTvPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const closing = sections[sections.length - 1];
  const flow = sections.slice(0, -1);

  const renderSection = (section: PageSection) => {
    // The comparison gallery renders as equal-width cards.
    if (section.items?.length && section.id !== "tool") {
      return (
        <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
          <Cards>
            {section.items.map((item) => (
              <article key={item.title} className="ss-card">
                <h3>{item.title}</h3>
                <p>{inline(item.body)}</p>
              </article>
            ))}
          </Cards>
        </Section>
      );
    }
    // The workflow steps sit under their own anchor; #tool itself stays the tool.
    if (section.items?.length) {
      return (
        <Section key={section.id} id="tool-workflow" title={section.title} lead={section.body}>
          <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
        </Section>
      );
    }
    return (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{inline(section.body)}</p>
        {section.lastUpdated ? (
          <p className="em-table-note">
            Last updated{" "}
            <time dateTime={section.lastUpdated}>
              {new Date(`${section.lastUpdated}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
            </time>
          </p>
        ) : null}
      </Section>
    );
  };

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" defaultPreset="7tv" title={content.h1} intro={content.heroText} />
        {flow.map(renderSection)}
        <Section id="related-guide" title="New to emote design?">
          <p>
            If you have not drawn an emote before, the step-by-step guide{" "}
            <a href="/how-to-make-twitch-emotes/">how to make Twitch emotes</a> walks through
            the 112/56/28 px sizes, a simple design workflow, Twitch's upload rules and how to
            export every size at once.
          </p>
        </Section>
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={inline(closing.body)}
            action={<a className="ss-primary" href="#tool">Make your 7TV emote</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
