import { Section, Points, Cards, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/** Sections whose items render as equal-width Cards; everything else reads as prose or steps. */
const CARD_SECTIONS = new Set(["sizes-specs", "common-mistakes"]);
/** Numbered workflow sections render as Points (their titles carry the step numbers). */
const STEP_SECTIONS = new Set(["design-workflow", "walkthrough"]);

/** Key upload facts beside the prose, drawn from the section's own copy. */
const UPLOAD_FACTS: [string, string][] = [
  ["File format", "PNG"],
  ["Sizes", "112, 56 and 28 px"],
  ["Background", "Transparent"],
  ["Eligibility", "Affiliate or Partner"],
];

/**
 * /how-to-make-twitch-emotes/ — the approved guide, rendered as it is
 * written in content/how-to-make-twitch-emotes.json, in the site's own
 * family: header and footer from the site chrome, sections from the
 * Layout kit, the closing action back to the two makers.
 */
export default function HowToMakeTwitchEmotesPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const closing = sections[sections.length - 1];
  const flow = sections.slice(0, -1);
  const ctas = content.ctas ?? [];

  const renderSection = (section: PageSection) => {
    if (section.items?.length && CARD_SECTIONS.has(section.id)) {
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
    if (section.items?.length && STEP_SECTIONS.has(section.id)) {
      return (
        <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
          <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
        </Section>
      );
    }
    // The upload rules read beside their key numbers, so no screen of prose runs alone.
    return (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{inline(section.body)}</p>
        {section.id === "upload-requirements" ? (
          <aside aria-label="Upload requirements at a glance">
            <div className="ss-scroll">
              <table>
                <tbody>
                  {UPLOAD_FACTS.map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </aside>
        ) : null}
      </Section>
    );
  };

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <Section id="intro" level={1} title={content.h1} lead={content.heroText}>
          <div className="ss-action">
            {ctas.map((cta) => (
              <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                {cta.label}
              </a>
            ))}
          </div>
        </Section>
        {flow.map(renderSection)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq
              items={faq.map((entry) => ({ question: inline(entry.question), answer: inline(entry.answer) }))}
            />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={inline(closing.body)}
            action={
              <>
                <a className="ss-primary" href="/">Open the emote maker</a>
                <a className="ss-secondary" href="/7tv-emote-maker/">7TV emote maker</a>
              </>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
