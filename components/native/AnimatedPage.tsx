import { Section, Points, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import AnimatedEmoteTool from "@/components/native/AnimatedEmoteTool";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

/**
 * The animated emote page: the tool first (frames in, loop out), then the
 * worked examples beside the spec table, then the spec notes, questions and
 * one closing action. Sections render in the content array's order:
 * tool → worked-examples → specs.
 */
export default function AnimatedPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const byId = new Map(sections.map((section) => [section.id, section]));
  const tool = byId.get("tool");
  const worked = byId.get("worked-examples");
  const specs = byId.get("specs");
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  const cta = ctas.find((entry) => entry.primary) ?? ctas[0];

  const leadParagraph = <p className="em-hero-lead">{inline(content.heroText ?? "")}</p>;
  const ctaRow = ctas.length ? (
    <p className="em-hero-ctas">
      {ctas.map((entry) => (
        <a key={entry.href} className="ss-secondary" href={entry.href}>
          {entry.label}
        </a>
      ))}
    </p>
  ) : null;

  return (
    <>
      <SiteHeader config={config} t={t} />
      <main id="main">
        <AnimatedEmoteTool ui={t} title={content.h1} lead={leadParagraph} intro={ctaRow} />

        {tool ? (
          <Section id={tool.id} title={tool.title} lead={tool.body}>
            {tool.steps?.length ? (
              <Points ordered items={tool.steps.map((step) => ({ title: step.title, text: step.body }))} />
            ) : null}
            {tool.items?.length ? (
              <Points items={tool.items.map((item) => ({ title: item.title, text: item.body }))} />
            ) : null}
          </Section>
        ) : null}

        {worked || specs ? (
          <div className="em-duo">
            {worked ? (
              <Section id={worked.id} title={worked.title} lead={worked.body}>
                {worked.steps?.length ? (
                  <Points ordered items={worked.steps.map((step) => ({ title: step.title, text: step.body }))} />
                ) : null}
              </Section>
            ) : null}
            {specs ? (
              <Section id={specs.id} title={specs.title} lead={specs.body}>
                {specs.table ? (
                  <div className="em-specs-aside">
                    <div className="ss-scroll">
                      <table>
                        {specs.table.caption ? <caption>{specs.table.caption}</caption> : null}
                        <thead>
                          <tr>
                            {specs.table.columns.map((column) => (
                              <th key={column} scope="col">
                                {column}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {specs.table.rows.map((row, rowIndex) => (
                            <tr key={rowIndex}>
                              {row.cells.map((cell, cellIndex) =>
                                cellIndex === 0 ? (
                                  <th key={cellIndex} scope="row">
                                    {inline(cell)}
                                  </th>
                                ) : (
                                  <td key={cellIndex}>{inline(cell)}</td>
                                ),
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {specs.table.lastCheckedAt ? (
                      <p className="em-table-note">
                        <time dateTime={specs.table.lastCheckedAt}>
                          {formatMessage(t.sizesCheckedOn, { date: specs.table.lastCheckedAt })}
                        </time>
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </Section>
            ) : null}
            {specs?.items?.length ? (
              <div className="em-specs-items">
                <Points items={specs.items.map((item) => ({ title: item.title, text: item.body }))} />
              </div>
            ) : null}
          </div>
        ) : null}

        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}

        {cta ? (
          <Closing
            id="animated-emote-action"
            title={cta.label}
            action={
              <a className="ss-primary" href="#tool">
                {t.animatedMakeEmotes}
              </a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
