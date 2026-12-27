import { Section, Points, Cards, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/** The one outside source the preset section cites. */
const SEVENTV_HELP = "https://7tv.app/help";

/** "homepage Twitch emote maker" in the last answer links back to the tool. */
const HOME_TOOL_PHRASE = "homepage Twitch emote maker";

function answerNode(answer: string) {
  const at = answer.indexOf(HOME_TOOL_PHRASE);
  if (at < 0) return inline(answer);
  return (
    <>
      {inline(answer.slice(0, at))}
      <a href="/">{inline(answer.slice(at, at + HOME_TOOL_PHRASE.length))}</a>
      {inline(answer.slice(at + HOME_TOOL_PHRASE.length))}
    </>
  );
}

/** Sections render in the content array's order; each one's shape picks its presentation. */
function SevenTvSection({ section }: { section: PageSection }) {
  if (section.id === "steps") {
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
        <Points ordered items={section.items?.map((item) => ({ title: item.title, text: item.body })) ?? []} />
      </Section>
    );
  }
  if (section.items?.length) {
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
        <Cards>
          {section.items.map((item) => (
            <article key={item.title}>
              <h3>{item.title}</h3>
              <p>{inline(item.body)}</p>
            </article>
          ))}
        </Cards>
      </Section>
    );
  }
  return (
    <Section key={section.id} id={section.id} title={section.title}>
      <p>{inline(section.body)}</p>
    </Section>
  );
}

export default function SevenTvEmoteMakerPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];

  // Sections stay in the content array's order; the last plain section is the
  // page's one closing action, and the questions sit just before it.
  const isPlain = (section: PageSection) => !section.items?.length;
  const last = sections[sections.length - 1];
  const closing = last && isPlain(last) ? last : null;
  const flow = closing ? sections.slice(0, -1) : sections;

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <EmoteTool ui={t} sampleSrc="/samples/emote-sample.png" title={content.h1} intro={content.heroText} variant="sevenTv" />
        {flow.map((section) => <SevenTvSection key={section.id} section={section} />)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: answerNode(entry.answer) }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={<a className="ss-primary" href="#tool">{t.makeEmotes}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
