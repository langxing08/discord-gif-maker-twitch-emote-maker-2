import { Section, Points, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import EmoteTool from "@/components/native/EmoteTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/**
 * The one square Discord displays every custom emoji in, at true scale on
 * the transparency checkerboard — the same code-drawn motif as the home
 * page's size ladder, making this page's whole point visible: one square,
 * 128 × 128.
 */
function SquareFigure({ caption }: { caption: string }) {
  return (
    <figure className="em-ladder">
      <svg viewBox="0 0 300 172" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="dem-square-checker" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="var(--checker-b, #F1E4DA)" />
            <rect width="4" height="4" fill="var(--checker-a, #FFFFFF)" />
            <rect x="4" y="4" width="4" height="4" fill="var(--checker-a, #FFFFFF)" />
          </pattern>
        </defs>
        <rect x="86" y="20" width="128" height="128" fill="url(#dem-square-checker)" stroke="var(--line, #E2D4C8)" />
        <text x="150" y="166" textAnchor="middle" fontSize="12" fill="var(--em-muted, #6B5A50)">128 × 128 px</text>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** Sections render in the content array's order; each one's shape picks its presentation. */
function DiscordSection({ section, first, t }: { section: PageSection; first: boolean; t: ReturnType<typeof uiStringsFor> }) {
  if (section.items?.length) {
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
        <Points ordered items={section.items.map((step) => ({ title: step.title, text: step.body }))} />
      </Section>
    );
  }
  return (
    <Section key={section.id} id={section.id} title={section.title} aside={first ? <SquareFigure caption={t.discordSquareCaption} /> : undefined}>
      <p>{inline(section.body)}</p>
    </Section>
  );
}

export default function DiscordEmojiMakerPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];

  // Sections stay in the content array's order; the last plain section is the
  // page's one closing action, and the questions sit just before it. The
  // closing action returns to the tool on this page; the content's own CTA
  // hands the same picture to the Twitch emote maker next door.
  const isPlain = (section: PageSection) => !section.items?.length && !section.table && !section.steps?.length;
  const last = sections[sections.length - 1];
  const closing = last && isPlain(last) ? last : null;
  const flow = closing ? sections.slice(0, -1) : sections;
  const cta = ctas[0];

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <EmoteTool
          ui={t}
          variant="discord"
          sampleSrc="/samples/emote-sample.png"
          title={content.h1}
          intro={content.heroText}
        />
        {flow.map((section, index) => <DiscordSection key={section.id} section={section} first={index === 0} t={t} />)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={<>{inline(closing.body)}{" "}<a href="/">{cta?.label}</a></>}
            action={<a className="ss-primary" href="#tool">{t.backToTool}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
