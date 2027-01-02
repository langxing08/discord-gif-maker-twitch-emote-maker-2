import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import SevenTvPage from "./SevenTvPage";
import AnimatedPage from "./AnimatedPage";
import DiscordEmojiMakerPage from "./DiscordEmojiMakerPage";
import TwitchEmoteResizerPage from "./TwitchEmoteResizerPage";
import TwitchEmoteSizesPage from "./TwitchEmoteSizesPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import HowToMakeTwitchEmotesPage from "./HowToMakeTwitchEmotesPage";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/7tv-emote-maker/": SevenTvPage,
  "/animated-emote-maker/": AnimatedPage,
  "/discord-emoji-maker/": DiscordEmojiMakerPage,
  "/twitch-emote-resizer/": TwitchEmoteResizerPage,
  "/twitch-emote-sizes/": TwitchEmoteSizesPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/how-to-make-twitch-emotes/": HowToMakeTwitchEmotesPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
};

