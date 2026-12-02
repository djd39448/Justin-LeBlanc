# Progress

## 2026-12-01 — hosted course and replacement delivery

- Published the complete learner course at **https://course.trustcore.50by50.dev/** using the isolated `trustcore-course` Cloudflare Worker, static assets, and managed custom-domain certificate. Existing sites, mail, routes, and provider plans were preserved; Astra used its existing refreshed Wrangler login with no new grants or credential transfer.
- The allowlisted package contains all ten lessons, approved videos and unchanged Brian narration, interactive presentations, captions, transcripts, guide, and a homepage skill-ZIP download. Public delivery requires no sign-in; a paywall is not configured.
- Added streaming media range responses and a generated exact-size manifest after local testing showed that the Assets binding omits internal Content-Length. All 36 unit tests, lint, formatting, syntax, and repository type checking pass. The actual local Cloudflare runtime passed 93 asset checks and 80 media-range checks.
- Independently verified public HTTPS, all 93 served assets, 80 range checks across all 20 MP4/M4A files, all captions, the byte-identical skill download, homepage entry, and real 404 behavior. Browser checks passed the Begin link, all ten narrated presentations and third-chapter selections, representative MP4 playback in lessons 1, 2, and 6, pilot keyboard seeking, and zero console errors. This does not claim a complete human watch-through or physical-device/Safari testing.
- Sent Leah a new Gmail email after live verification, explaining that the online course replaces the Google Drive course download. Reattached the 6,623-byte skill ZIP; Gmail SENT readback confirmed the message, link, and attachment. The existing Drive archive remains available as a backup.
- Source release: `1e1755c`; deployment `68a370b1-0bc9-4980-ba89-e7fb6341c044`; Worker version `e77d65d0-3fc0-4693-a196-c5d0499cad03`. See `hosting/README.md` and `hosting/release-evidence.json` for reproduction, verification, and rollback. Shared Codex allowance rose from 1% to 4%; no reset credits or new paid services were used.

## 2026-11-07 — requested browser recheck

- Opened the finished course in the visible in-app browser, with generated lesson presentations and a local media server. Verified real MP4 playback, pause/keyboard seeking, captions, HTML animation, fullscreen controls, chapter navigation, and reduced motion.
- Found and fixed a paused chapter-selection bug caused by media timestamps falling just below exact audio sample boundaries. Chapter lookup now allows 1 ms of seek quantization and passes a normalized start into the approved opening. Audio files and narration timing are preserved.
- Exercised all 130 chapter selections in the browser after the fix: every dropdown and displayed visual chapter matched while paused. The course regression suite now has 12 passing tests, including all compiled chapter boundaries and the original opening.
- The shared visual source changed, so all ten MP4s were re-exported and verified against updated fingerprints. All ten output hashes, full decodes, and AAC packet comparisons pass; all 507 original files are unchanged. Final evidence and the catalog are reconciled. The refreshed videos total 143,444,866 bytes and remain 66 minutes 58 seconds long.
- Local preview on port 4175 is left running for Dave’s requested browser review. Follow-up usage checks: 53% at dispatch, 54% after the browser/regression work; no reset credits or voice-provider requests.

## 2026-11-07 — approved animated rollout

- Dave approved the animated style preview and authorized applying it to all ten HTML presentations and videos, preserving Brian’s existing narration.
- Completed 130 curated narration sections with 563 phrase-timed item reveals and 19 teaching callouts. Ten visual treatments include staged conversations, progressive workflows, document construction, comparisons, routing, usage gauges, evidence, and checkpoints. Lesson 1 retains the approved opening.
- All ten HTML presentations and MP4s are complete: 66 minutes 58 seconds, 143.45 MB, 1280 × 720 at 30 fps. Every export passed full decoding, stream/timing checks, original-source checks, exact AAC packet comparison, meaningful within-scene motion verification, and current-source/output fingerprint checks.
- All 507 retained source files, including 130 original MP3s, remain byte-for-byte unchanged. No narration rewrite, new speech generation, or voice-provider request.
- Independent composition review covered all 130 sections. The layout audit passed 838 states; a separate integration review passed 21 pages, 217 local references, lecture/alignment hashes, and cue bounds. Representative browser checks covered chapter seeking, playback/pause, captions, reduced motion, fullscreen, and a 390 × 844 viewport.
- Offline pipeline regression tests, targeted lint/format checks, and the secret scan passed. `motion/review-notes.md` records coverage and the tightly bounded Chromium pixel-rasterization tolerance. Final batch measurements are retained in `motion/rollout-evidence.json`. Repository-wide lint, type checking, and build pass; the broader test run reports 164 passes and six unrelated failures from expired October consultation fixtures in unchanged `tests/booking.test.ts`. The nine course regression tests pass under the repository Vitest runner.
- Three scoped Codex workers handled storyboards and offline production. Shared allowance was 47% used at the opening check and 51% at the latest checkpoint; exact per-worker model/token use was not exposed. All media rendering ran locally. No reset credits were redeemed.
- Detailed human caption review, real beginner comprehension, physical-device testing, and hosting/paywall integration remain separate from this completed visual design and export work.

## 2026-11-07 — animated style preview

- Dave accepted the course and Brian narration, then requested more engaging visual teaching and authorized a 60–90-second style preview before a course-wide rollout.
- Created `style-preview/` from the first two retained narration clips: approximately 69 seconds, seven varied compositions, an original fictional performer illustration, phrase-timed reveals, moving inquiry examples, and a progressively explained diagram.
- A deterministic HTML timeline drives both the browser presentation and the 30 fps MP4 export. The package includes captions, transcript, source timing and fingerprints, a range-capable local server, reproduction commands, and review evidence.
- Browser checks covered playback, seeking, captions, reduced motion, fullscreen controls, and an emulated phone viewport. Independent review led to fixes for duplicate-example ambiguity, caption clearance, contrast, and controls. See `style-preview/review-notes.md` and `render-report.json` for details.
- At this earlier milestone the preview awaited review. Dave subsequently approved it and authorized the full rollout recorded above.

## 2026-11-07 — pilot accepted

- Dave approved the Lesson 1 pilot and authorized the remaining course production.
- A fresh agent explicitly invoked the installed `idea-to-build` skill on an ambiguous simulated project and returned the requested readback before proposing architecture. Automatic discovery remains untested.
- fal's [ElevenLabs page](https://fal.ai/elevenlabs) states that content generated through its API can be used commercially; confirm the account's terms and any voice-specific restrictions before launch. [Published Multilingual v2 pricing](https://fal.ai/pricing) is $0.10 per 1,000 characters at this checkpoint; actual account charges are not exposed.
- Produced lessons 2–10 from the approved Brian voice and visual model: 117 completed scene receipts, matching script hashes, VTT captions, editable HTML presentations, transcripts, cue manifests, and H.264/AAC MP4s with English subtitle tracks. Full video decoding and stream checks passed. Lessons 2–10 total about 59 minutes 46 seconds; with the 7:13 pilot the course is about 67 minutes. Each lesson is around 6–7 minutes, below the earlier proposed 8–15-minute target.
- The nine scripts contain approximately 56,800 characters. At the published $0.10 per 1,000 characters, a single narration pass is approximately $5.68; actual account charges were not exposed and may differ.
- Reconciled a versioned curriculum manifest and browser companion against the local lesson and media assets; the course index reads the manifest and retains a static fallback.
- Human listening, caption review, individual lesson review, real beginner testing, account billing, and any voice-specific commercial restrictions remain unverified. The course has not been hosted and has no paywall.

## 2026-11-07 — earlier pilot and lesson-draft milestone

- Created the course homepage, lesson navigation, responsive styling, and browser-local self-reported completion controls.
- Drafted all ten beginner lessons with objectives, lesson plans, lectures, exercises, and rubrics. Lessons 2–10 remain drafts and have no narrated presentations or videos yet.
- An independent beginner-focused review led to concrete sample answers, clearer instructions for saving and reopening work, corrected exercise/rubric mismatches, honest evidence labels, and a 2–4 hour capstone estimate. A live novice has not yet reviewed the course.
- Generated the Lesson 1 pilot with 13 Brian narration clips, an interactive HTML presentation, a 7:13 H.264/AAC MP4, an English caption track and separate WebVTT, transcript, timing data, and reproducible rendering source. The MP4 uses slowly animated captures of the HTML scenes, while the live HTML adds entry animation.
- Created the portable `idea-to-build` skill and installed a matching personal copy. A fresh-context static review covered ambiguous discovery, already-aligned work, explicit build authorization, usage constraints, recovery, and routine-task triggering. The reviewer identified unclear handling for unobservable usage, which was corrected. This is not evidence of a full fresh-session invocation test.
- Usage observed at dispatch: Codex shared allowance 44% used; other routes and actual fal.ai audio cost were not exposed here. No reset credit redeemed.
- Pending: Dave's review of the pilot voice, pace, visual style, captions, and content; full beginner comprehension testing; commercial voice rights and billing; lesson 2–10 production; live hosting and access controls.
