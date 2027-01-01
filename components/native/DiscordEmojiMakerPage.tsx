import { Section, Points, Faq, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * /discord-emoji-maker/ — the approved drawing: the homepage's export engine
 * opened preset for Discord (one 128 × 128 upload-ready PNG, plus the looping
 * GIF when the input carries frames), then the spec, the worked example, the
 * platform comparison, the free/local story, questions, the later examples,
 * and one closing action by the section's stable id.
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

/** A section the drawing does not name specially still renders, in its array slot, from its own fields. */
function GenericSection({ section }: { section: PageSection }) {
  return (
    <Section id={section.id} title={section.title} lead={section.body}>
      <SectionPoints section={section} />
    </Section>
  );
}

export default function DiscordEmojiMakerPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const closing = sections.find((section) => section.id === "make-yours");

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        {/* First screen: the H1 and the tool, opened on the Discord preset; the in-card switch can go back to Twitch or 7TV without losing the picture. */}
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" defaultPreset="discord" title={content.h1} intro={content.heroText} />
        {sections.map((section) => {
          if (section.id === "make-yours") return null; // the closing renders once at the end, by its stable id
          if (section.id === "tool") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <SectionPoints section={section} />
              </Section>
            );
          }
          return <GenericSection key={section.id} section={section} />;
        })}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        <Closing
          id={closing?.id ?? "make-yours"}
          title={closing?.title}
          line={closing?.body}
          action={
            <span className="em-closing-ctas">
              {(content.ctas ?? []).map((cta) => (
                <a key={cta.href} className="ss-secondary" href={cta.href}>{cta.label}</a>
              ))}
            </span>
          }
        />
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}

/** Keep the UiStrings import used even if only faqHeading is needed here. */
export type { UiStrings };
