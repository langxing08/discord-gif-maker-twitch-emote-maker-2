import { Fragment } from "react";
import { Section, Points, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor, formatMessage, type UiStrings } from "@/lib/ui-strings";
import { imageDerivatives } from "@/lib/images";
import type { NativeRouteProps } from "@/components/native/registry";
import type { PageSection } from "@/lib/content";

/** The one outside source the size table cites; its visible label comes from ui-strings. */
const TWITCH_EMOTE_GUIDELINES = "https://help.twitch.tv/s/article/emote-guidelines?language=en_US";

/** The worked example, drawn once in 112-unit space and reused at every size a figure needs. */
function Frog({ id }: { id: string }) {
  return (
    <g id={id} fill="none" stroke="#33241D" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="56" cy="54" rx="40" ry="36" />
      <path d="M28 38q8-10 16 0" />
      <path d="M68 38q8-10 16 0" />
      <ellipse cx="56" cy="72" rx="13" ry="6" fill="#D6246E" stroke="none" />
      <path d="M26 62q30 30 60 0" />
    </g>
  );
}

/** The site's transparency checkerboard, as an SVG pattern scoped to one figure. */
function Checker({ id }: { id: string }) {
  return (
    <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill="#F1E4DA" />
      <rect width="4" height="4" fill="#FFFFFF" />
      <rect x="4" y="4" width="4" height="4" fill="#FFFFFF" />
    </pattern>
  );
}

/**
 * The size ladder, drawn with the worked example in it: the same frog at
 * 112, 56 and 28 px on the transparency checkerboard — the guide's proof
 * that one design survives shrinking.
 */
function GuideLadder({ caption }: { caption: string }) {
  return (
    <figure className="em-ladder">
      <svg viewBox="0 0 300 176" aria-hidden="true" focusable="false">
        <defs>
          <Checker id="em-guide-checker" />
          <Frog id="em-guide-frog" />
        </defs>
        <line x1="10" y1="156" x2="290" y2="156" stroke="#D6246E" strokeWidth="2" />
        <rect x="12" y="40" width="112" height="112" fill="url(#em-guide-checker)" stroke="#E2D4C8" />
        <rect x="140" y="96" width="56" height="56" fill="url(#em-guide-checker)" stroke="#E2D4C8" />
        <rect x="212" y="124" width="28" height="28" fill="url(#em-guide-checker)" stroke="#E2D4C8" />
        <use href="#em-guide-frog" transform="translate(12 40)" />
        <use href="#em-guide-frog" transform="translate(142.2 98.2) scale(0.46)" />
        <use href="#em-guide-frog" transform="translate(214.3 126.3) scale(0.21)" />
        <text x="68" y="172" textAnchor="middle" fontSize="12" fill="#6B5A50">112 px</text>
        <text x="168" y="172" textAnchor="middle" fontSize="12" fill="#6B5A50">56 px</text>
        <text x="226" y="172" textAnchor="middle" fontSize="12" fill="#6B5A50">28 px</text>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/**
 * The worked example's own three stages, drawn in code: rough masses, the
 * inked flat result, and the frog small enough for a chat line — the
 * sketch-to-small loop the workflow section teaches.
 */
function GuideStages({ caption }: { caption: string }) {
  return (
    <figure className="em-stages">
      <svg viewBox="0 0 640 200" aria-hidden="true" focusable="false">
        <defs>
          <Checker id="em-stages-checker" />
          <Frog id="em-stages-frog" />
        </defs>
        <rect x="6" y="12" width="170" height="170" fill="url(#em-stages-checker)" stroke="#E2D4C8" />
        <g fill="none" stroke="#33241D" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 6" transform="translate(35 37)">
          <ellipse cx="56" cy="54" rx="40" ry="36" />
          <path d="M28 38q8-10 16 0" />
          <path d="M68 38q8-10 16 0" />
          <path d="M26 62q30 30 60 0" />
        </g>
        <path d="M186 92h36m0 0-7-7m7 7-7 7" stroke="#D6246E" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="236" y="12" width="170" height="170" fill="url(#em-stages-checker)" stroke="#E2D4C8" />
        <use href="#em-stages-frog" transform="translate(30 26) scale(1.2)" />
        <path d="M416 92h36m0 0-7-7m7 7-7 7" stroke="#D6246E" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="466" y="12" width="170" height="170" fill="url(#em-stages-checker)" stroke="#E2D4C8" />
        <rect x="521" y="86" width="60" height="60" fill="#FFFFFF" stroke="#E2D4C8" />
        <use href="#em-stages-frog" transform="translate(523.6 88.6) scale(0.48)" />
        <line x1="476" y1="156" x2="626" y2="156" stroke="#D6246E" strokeWidth="2" />
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** The guide's workspace photo (planned page-media), with photographer credit and licence. */
const WORKSPACE_PHOTO = {
  src: "/images/guide-workspace.png",
  width: 1600,
  height: 1200,
  artist: "Saurabh Mention",
  photoPage: "https://wordpress.org/photos/photo/9776a9aac6/",
};

function GuidePhoto({ t }: { t: UiStrings }) {
  const derived = imageDerivatives(WORKSPACE_PHOTO.src);
  const [creditBefore, creditAfter] = t.guidePhotoCredit.split("{artist}");
  return (
    <figure className="em-guide-photo">
      <picture>
        {derived?.sources.map((source) => (
          <source
            key={source.type}
            type={source.type}
            srcSet={source.srcSet}
            sizes="(min-width: 940px) 560px, 100vw"
          />
        ))}
        <img
          src={WORKSPACE_PHOTO.src}
          alt={t.guidePhotoAlt}
          width={derived?.width ?? WORKSPACE_PHOTO.width}
          height={derived?.height ?? WORKSPACE_PHOTO.height}
          loading="lazy"
          decoding="async"
        />
      </picture>
      <figcaption className="em-table-note">
        {creditBefore}
        <a href={WORKSPACE_PHOTO.photoPage} target="_blank" rel="noreferrer">
          {WORKSPACE_PHOTO.artist}
        </a>
        {creditAfter}
      </figcaption>
    </figure>
  );
}
function StepGlyph({ index }: { index: number }) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const accent = { ...line, stroke: "#D6246E" };
  switch (index % 8) {
    case 0: // one emotion, exaggerated
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <path d="M25 3 13 25h8l-2 16L32 18h-9z" {...line} />
        </svg>
      );
    case 1: // the square canvas, layers first
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <rect x="5" y="9" width="20" height="20" {...line} />
          <rect x="11" y="15" width="20" height="20" {...accent} />
          <rect x="17" y="21" width="20" height="20" {...line} />
        </svg>
      );
    case 2: // big masses first
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <ellipse cx="22" cy="24" rx="13" ry="12" {...line} />
          <circle cx="17" cy="20" r="1.8" fill="currentColor" />
          <circle cx="27" cy="20" r="1.8" fill="currentColor" />
          <path d="M15 27q7 8 14 0" {...accent} />
        </svg>
      );
    case 3: // the shrink test
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <rect x="4" y="8" width="22" height="22" {...line} />
          <path d="M28 19h7m0 0-3.5-3.5M35 19l-3.5 3.5" {...accent} />
          <rect x="30" y="27" width="10" height="10" {...line} />
        </svg>
      );
    case 4: // ink and flat colour
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <path d="M19 4l7 10-7 26-7-26z" {...line} />
          <path d="M19 16v7" {...line} />
          <circle cx="34" cy="9" r="2.5" fill="#D6246E" />
          <circle cx="39" cy="19" r="2.5" fill="currentColor" />
          <circle cx="36" cy="29" r="2.5" fill="#D6246E" />
        </svg>
      );
    case 5: // export and verify
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <path d="M12 5h13l7 7v27H12z" {...line} />
          <path d="M25 5v7h7" {...line} />
          <path d="M17 27l4 4 8-9" {...accent} />
        </svg>
      );
    case 6: // the matching set
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <rect x="3" y="16" width="11" height="11" {...line} />
          <path d="M6 22q2.5 3 5 0" {...line} />
          <rect x="16.5" y="16" width="11" height="11" {...accent} />
          <circle cx="22" cy="22" r="2" fill="#D6246E" />
          <rect x="30" y="16" width="11" height="11" {...line} />
          <path d="M33 21q3.5 4 7 0" {...accent} />
        </svg>
      );
    default: // keep the master file
      return (
        <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <path d="M5 12h11l3 4h20v17H5z" {...line} />
          <path d="M11 22h22M11 27h16" {...accent} />
        </svg>
      );
  }
}

/** The workflow's numbered steps, each with its glyph, in the section's own order. */
function StepsList({ steps }: { steps: NonNullable<PageSection["steps"]> }) {
  return (
    <ol className="em-steps">
      {steps.map((step, index) => (
        <li key={step.title} className="em-step">
          <span className="em-step-glyph" aria-hidden="true">
            <StepGlyph index={index} />
          </span>
          <div className="em-step-copy">
            <h3>{step.title}</h3>
            <p>{inline(step.body)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The size table with its source line and the date the numbers were checked. */
function TableBlock({ table, t }: { table: NonNullable<PageSection["table"]>; t: UiStrings }) {
  const rowSources: { cells: string[]; sourceUrl: string }[] = [];
  for (const row of table.rows) {
    if (typeof row.sourceUrl === "string") rowSources.push({ cells: row.cells, sourceUrl: row.sourceUrl });
  }
  const uniqueSources = [...new Set(rowSources.map((row) => row.sourceUrl))];
  const sourceUrl = uniqueSources[0] ?? TWITCH_EMOTE_GUIDELINES;
  const multiSource = uniqueSources.length > 1;
  return (
    <>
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
            {table.rows.map((row, index) => (
              <tr key={index}>
                {row.cells.map((cell, c) => (
                  <td key={c}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="em-table-note">
        {table.lastCheckedAt ? (
          <time dateTime={table.lastCheckedAt}>{formatMessage(t.sizesCheckedOn, { date: table.lastCheckedAt })}</time>
        ) : null}{" "}
        {multiSource ? (
          rowSources.map((row, index) => (
            <Fragment key={row.sourceUrl}>
              {index > 0 ? ", " : ""}
              <a href={row.sourceUrl} target="_blank" rel="noreferrer">{row.cells[0]}</a>
            </Fragment>
          ))
        ) : (
          <a href={sourceUrl} target="_blank" rel="noreferrer">{t.sizesSourceLabel}</a>
        )}
      </p>
    </>
  );
}

/**
 * /how-to-make-twitch-emotes/ — the approved guide as a reading page:
 * hero with the two named entries, the sections in content order in a
 * comfortable measure, a sticky step rail beside them (the top TOC on
 * phones), and one closing action into the tool. The tool itself is never
 * re-embedded here; the named links carry the reader to it.
 */
export default function HowToMakeTwitchEmotesPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];

  const renderSection = (section: PageSection) => {
    const faqHere = section.id === "faq" && faq.length > 0;
    return (
      <Section key={section.id} id={section.id} title={section.title} lead={section.body} className="em-guide-section">
        {section.table ? (
          <>
            {section.id === "sizes" ? <GuideLadder caption={t.guideLadderCaption} /> : null}
            <TableBlock table={section.table} t={t} />
          </>
        ) : null}
        {section.steps?.length ? <StepsList steps={section.steps} /> : null}
        {section.steps?.length ? <GuideStages caption={t.guideStageCaption} /> : null}
        {section.steps?.length ? <GuidePhoto t={t} /> : null}
        {section.items?.length ? (
          <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
        ) : null}
        {faqHere ? (
          <Faq
            items={faq.map((entry) => ({ question: inline(entry.question), answer: inline(entry.answer) }))}
          />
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
        <div className="em-guide-grid">
          <div className="em-guide-main">{sections.map(renderSection)}</div>
          <nav className="em-guide-rail" aria-label={t.guideTocLabel}>
            <p>{t.guideTocLabel}</p>
            <ol>
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>
                    <span className="em-rail-n" aria-hidden="true">{index + 1}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <Closing
          id="emote-action"
          title={t.guideClosingTitle}
          line={t.guideClosingLine}
          action={
            <span className="em-closing-ctas">
              <a className="ss-primary" href="/">{t.guideCta}</a>
              <a className="ss-secondary" href="/discord-emoji-maker/">{t.linkDiscordMaker}</a>
              <a className="ss-secondary" href="/twitch-emote-sizes/">Twitch emote sizes chart</a>
            </span>
          }
        />
      </main>
      <SiteFooter config={config} t={t} />
    </>
  );
}
