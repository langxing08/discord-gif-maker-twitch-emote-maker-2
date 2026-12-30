import { Section, Points, Cards, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /discord-emoji-maker/ — the approved Discord preset of the homepage's
 * browser export pipeline, rendered from content/discord-emoji-maker.json.
 * The tool opens on the Discord preset (32px + 128px export, 32px chat
 * preview; animated GIFs packed alongside); the quiet in-card preset switch
 * beside it can go back to Twitch or 7TV without clearing the loaded
 * picture or the framing edits.
 */
export default function DiscordEmojiPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const closing = sections[sections.length - 1];
  const flow = sections.slice(0, -1);

  const renderSection = (section: PageSection) => {
    // Gallery sections render as equal-width cards.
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
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" defaultPreset="discord" title={content.h1} intro={content.heroText} />
        <p className="em-table-note">
          {t.need7tv}{" "}
          <a href="/7tv-emote-maker/">{t.open7tv}</a>
        </p>
        {flow.map(renderSection)}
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
            action={<a className="ss-primary" href="#tool">Make your Discord emoji</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
