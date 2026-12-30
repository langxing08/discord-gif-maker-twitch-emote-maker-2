// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's own code uses, in the primary language. */
const primary = {
  // chrome
  skipToContent: "Skip to content",
  menuLabel: "Menu",
  headerCta: "Make an emote",
  navContact: "Contact",
  footerMadeWith: "Made with ShipSite.ai",
  footerCopyright: "© {year} Twitch Emote Maker",
  faqTitle: "Frequently asked questions",

  // the emote tool
  toolLabel: "Twitch emote maker",
  chooseImage: "Choose an image",
  dropHint: "Drop a PNG, JPG, WebP or GIF here. It never leaves your browser.",
  dropOver: "Drop it in",
  replaceImage: "Replace image",
  startOver: "Start over",
  makeEmotes: "Make my emotes",
  makeNotReady: "Add an image first",
  workingLine: "Making your emotes…",
  progressLabel: "Making emotes",
  zoomLabel: "Zoom",
  dragHint: "Drag the picture to move it.",
  stageReady: "Framed for the emote square",
  sourceLabel: "Your picture",
  resultTitle: "Your emote files",
  tileLabel: "{size} × {size} px",
  downloadReady: "Download ready",
  downloadZip: "Download all three sizes (ZIP)",
  downloadOne: "Download the {size} px PNG",
  discordPreset: "Discord (128 × 128, ≤ 256 KB)",
  toolLabel7tv: "7TV emote maker",
  presetLabel: "Preset",
  presetTwitch: "Twitch (28 / 56 / 112 px)",
  preset7tv: "7TV (64 & 256 px)",
  need7tv: "Need 7TV emotes (64 & 256 px) instead?",
  open7tv: "Open the 7TV Emote Maker",
  downloadZip7tv: "Download the 64 px and 256 px files (ZIP)",
  toolLabelDiscord: "Discord emoji maker",
  presetDiscord: "Discord (32 & 128 px)",
  downloadZipDiscord: "Download the 32 px and 128 px files (ZIP)",
  discordGifNote: "Your animated GIF is packed into this ZIP unchanged, so the emoji can animate on Discord.",
  needDiscord: "Need Discord emoji (32 & 128 px) instead?",
  openDiscord: "Open the Discord Emoji Maker",
  discordWorking: "Making the Discord emote…",
  discordTileLabel: "Discord · 128 × 128 px · {kb} KB",
  discordDownload: "Download the Discord emote (128 × 128 PNG)",
  discordFail: "This picture would not fit Discord's 256 KB limit even compressed. Try a flatter, simpler picture or a smaller crop, then run the Discord export again.",
  chooseFile: "Choose file",
  chatLineLabel: "In chat, at real size:",
  chatHandle: "minadev",
  chatMessage: "new emote just dropped",
  sampleLink: "Try it with a sample picture",
  sampleNote: "Runs the same tool on a picture drawn for this site.",
  sampleCaption: "Sample image drawn for this site and released into the public domain — any use permitted, no attribution required.",
  sampleFigureAction: "Make this sample's emotes",
  sampleAlt: "The sample picture: a blocky magenta emote face on a transparent background",

  // the home page's own furniture
  sizesCheckedOn: "Sizes and limits checked {date} against each platform's published requirements.",
  sizesSourceLabel: "Source: Twitch's published emote guidelines",
  ladderCaption: "The three Twitch emote sizes at true relative scale: 112, 56 and 28 pixels.",

  // tool errors (each names the fix)
  errUnsupported: "Choose a PNG, JPEG, WebP or GIF image.",
  errTooLarge: "That image is over 10 MB — choose a smaller one.",
  errDecode: "This browser could not read that image. Try another file.",
  errEncode: "This browser could not write the emote files. Try another picture.",
  errSampleLoad: "The sample picture could not load — check your connection and try again.",
  errZip: "The ZIP could not be packed in this browser — download the sizes one by one instead.",
  errUnknown: "Something went wrong making the emotes. Try again.",
  errTimeout: "The export took too long and was stopped — check your connection, then run it again.",
  errNoImage: "Choose a picture first — the export needs an image to frame.",

  // contact form
  contactFormTitle: "Your message",
  fieldName: "Name",
  fieldOptional: "(optional)",
  fieldEmail: "Your email",
  fieldMessage: "Message",
  messagePlaceholder: "What happened, and what did you expect?",
  send: "Send message",
  sending: "Sending…",
  sentOk: "Message stored — a reply goes to {email}.",
  sentFail: "That did not go through, and nothing was stored. Check your connection and try again.",
  errEmailNeeded: "Add an email address so a reply can reach you.",
  errMessageNeeded: "Write a few words first.",

  // legal pages
  lastUpdated: "Last updated {date}",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.tileLabel, { size: 112 }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
