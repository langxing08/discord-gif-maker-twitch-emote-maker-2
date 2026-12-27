# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-27 · QA keeps finding: route-1:jtbd-e2e-failed:file-transform:emote-export:tool_primary_action_no_terminal_state: after clicking this surface's primary action its data-state stayed "(none)" for 11.5s (expected "success" or "e — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_a386c69d-d59-infra-qa)

## Lessons
- 2026-12-27 · The platform re-check quoted a sentence ("The square-crop engine on this page is preset for Discord's emoji spec…") and a route (/discord-emoji-maker/) that do not exist in this site's source or any commit; do not hunt f — why: git log --all -S on "square-crop engine" and "discord-emoji-maker" is empty and site-config declares only /, /contact/, /privacy/, /terms/, /cookies/; the site's only processing claim is the consistent in-browser fact (hero, privacy section, privacyNote, foote (from run_90d02913-c0a)
- 2026-12-26 · 本站视觉方向定为「Ladder & Checkerboard」：28/56/112 尺寸梯与透明棋盘格（代码绘制）是唯一母题，暖纸底 #FFF9F4 + 洋红 #D6246E，Fredoka/Karla；不要换成深底霓虹或平台徽章行。 — why: check_design 通过的契约以此为系统；近期站点已有酸 lime、深底等 9 种底色，撞型会被判模板。 (from run_dc991223-c66-design)
