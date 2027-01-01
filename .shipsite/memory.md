# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-31 · 保持免费，等市场机会验证后再收费；高级功能先做 waiting list — owner's words: "好的，我已经按照你的建议点击改成免费版了，但你要记住市场机会验证后再收费" — examples, not rules: GIF 导出做成 waiting list — why: 站长定下收费原则：先免费攒用户，验证需求后才收费 (from dijiang:turn_43175af974a045749a80)

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
_(none yet)_

## Lessons
- 2026-12-31 · route-1:jtbd-e2e-failed:file-transform:emote-export terminal-state fix holds: PrimaryAction carries data-state={phase}, every run path (sample/twitch/discord) sets its own terminal phase, and the onClick .catch() forces phase="error" so a throwing run can never leave the button stateless. Verified on built dist 2026-12-31 (idle→success 0.2s, "Download ready", 0 page errors). Any edit to EmoteTool/AnimatedEmoteTool must keep a terminal s — why: this finding blocked 3 QA rounds before the fix. (from run_35b979d7-807)
- 2026-12-31 · content:search-identity requires keyword density 1–3%: when it flags ~0.9%, the fix is to ADD the page's phrase in new sentences (aim ≥1.1%), never to thin it out — thinning pushes it further below 1%. — why: Round run_aeccbe2e-1c0 QA flagged all three keyword pages at 0.91–0.97% (below 1%); repairs that removed phrase hits measured 0.42–0.51% and would have failed again; adding hits in new sentences measured 1.16–1.36% and the build check passed. (from run_83cab1b9-50e)
- 2026-12-31 · Nested-composition trap: any block that nests kit Sections inside a non-.ss-lines wrapper (the em-guide-grid on /how-to-make-twitch-emotes/, the em-duo on /7tv-emote-maker/) must give each nested section's container `gri — why: Build check 2026-12-31 flagged div.em-guide-grid text at x=156 vs the shared x=120 edge; Playwright on the rebuilt dist showed guide h2s/paragraphs at 156 until the guide rule gained grid-column: full, mirroring the em-duo rule already shipped for the 7tv page (from run_aeccbe2e-1c0)
- 2026-12-31 · todo 的 items 必须一行一条、不要整段引号包裹；含「deferred: <原因>」时也要单独成行，否则整段被当成一个未完成任务，finish 会被拦。 — why: turn 1 的 finish 连续两次被 1 open item 拦下，turn 2 改为一行一条后 todo 判 0 open。 (from run_435c934d-983-design)
- 2026-12-27 · The platform re-check quoted a sentence ("The square-crop engine on this page is preset for Discord's emoji spec…") and a route (/discord-emoji-maker/) that do not exist in this site's source or any commit; do not hunt f — why: git log --all -S on "square-crop engine" and "discord-emoji-maker" is empty and site-config declares only /, /contact/, /privacy/, /terms/, /cookies/; the site's only processing claim is the consistent in-browser fact (hero, privacy section, privacyNote, foote (from run_90d02913-c0a)
- 2026-12-26 · 本站视觉方向定为「Ladder & Checkerboard」：28/56/112 尺寸梯与透明棋盘格（代码绘制）是唯一母题，暖纸底 #FFF9F4 + 洋红 #D6246E，Fredoka/Karla；不要换成深底霓虹或平台徽章行。 — why: check_design 通过的契约以此为系统；近期站点已有酸 lime、深底等 9 种底色，撞型会被判模板。 (from run_dc991223-c66-design)
