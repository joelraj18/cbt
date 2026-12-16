# CBT Toolkit — Project Report

*Plan, research method, evidence base, build and quality assurance for an evidence-based CBT exercise website (static, Cloudflare Pages + GitHub, browser-only storage).*

---

## 1. Summary

CBT Toolkit is a free, private web app with **59 interactive CBT exercises** across seven areas — depression, anxiety, productivity, self-discipline, time management, sexual desire & intimacy, and impulsiveness. It includes **7 eight-session CBT courses** structured the way psychologists deliver CBT, **75 two-minute guided exercises** and **75 two-minute reads**, **9 questionnaires**, a **progress-report engine**, a **daily practice hub (Today)** with **8 guided programmes**, a **thinking-traps** page with 504 everyday examples, **772 self-talk lines**, a private **CBT companion** chat with optional on-device AI, and a **research library of 221 references**. All 198 references with a DOI were verified against Crossref's DOI registry, and the key numbers in 182 were checked against their PubMed (152) or OpenAlex (30) abstracts.

The guiding principle is to **explain things simply and show the science openly**. Every area and exercise starts with a plain-language explanation and an everyday example. Every claim links to its source, and every operation the app performs is timed and shown to the user.

| What | Result |
|---|---|
| CBT courses | 7 × 8 weekly sessions. Each has an assessment with stepped-care triage, a CBT map and goals, 5 evidence-based skill sessions and a staying-well plan, plus not-on-track alerts and a printable clinician summary. |
| Exercises | 59 (12 rated A · 37 B · 9 C · 1 D) |
| Questionnaires | PHQ-9, GAD-7, WHO-5 (validated, verbatim), plus an original life impact check and 5 original area check-ins |
| References | 221: meta-analyses, reviews and guidelines; randomised trials; and other studies, books and measures |
| Verification | 198 DOIs resolved via Crossref · abstracts for 182 retrieved to check key numbers (152 PubMed, 30 OpenAlex) |
| CBT companion | A private chat (`#/chat`). **Guide mode** needs no download. It guides a thought record (saved as a real record), the worry tree, small steps, self-compassion and breathing; names thinking traps; and answers questions from 131 passages of the site's guide, showing the source. The **optional on-device AI** is an open model (Qwen, 0.3–2.3 GB) run in the browser by WebLLM on WebGPU; the model keeps its memory of the chat between replies, the panel shows how fast replies come, and *Space on this device* lists each download with its size and a button to free it (also in Settings). An original animated **face** listens, thinks, talks, cheers, cares, breathes with the pacer and stays calm with crisis help. The **CBT library** links to free workbooks from respected publishers; people add a PDF, which is read on the device. **Save as PDF** turns the chat into a designed PDF made on the device (nothing is uploaded), with the faces, every card, working links and page numbers. Crisis words always get crisis help first. |
| 2-minute exercises and reads | 75 guided exercises (`#/2min`) and 75 short reads (`#/reads`): 12 everyday ones and 9 for each of the seven areas. Each exercise has a worked example and a step timer that adds up to exactly 2:00 (with a breathing circle on breathing steps), and saves how you felt to your journal. Each read is about 300 words with an everyday example, one thing to try and a take-away. Every piece cites research (146 distinct references, all already in the library) and links on to related practice. |
| Thinking traps and self-talk | 14 traps × 36 everyday examples (at least 3 from each of 10 parts of life) with balanced replies, questions, a private thought checker and *Spot the trap* practice that never offers a wrong answer the thought could also fit · 772 self-talk lines for every topic, moment, exercise, page and trap |
| Find my path | 4–10 adaptive questions (PHQ-2, GAD-2, a safety question, impact, time, preferences) or your own words read on the device. It recommends one of four path kinds: a gentle start, a quick start, an 8-session course or a programme. Levels follow you on every page and tick themselves off. |
| Design | Calm redesign: a 5-item menu, one primary action per screen, progressive disclosure. The home page is 50% shorter on phones (55 → 17 controls), topic pages 47% shorter and Learn 65% shorter. Round 2 added a colourful palette and gentle motion (reveals, flip cards, celebrations, view transitions), with Auto / Lively / Calm motion settings. See [`UI-AUDIT.md`](UI-AUDIT.md). |
| Daily practice | Today hub (check-in → personalised practice → skill of the day → reflection), streaks and weekly goal, 8 programmes (126 programme days), calendar reminders, installable app |
| App start-up | ≈ 205 ms to interactive (local, headless Chromium, median of 7). The search index is now built just after the first page appears: with the CPU slowed 4× to mimic a phone, start-up went from 1,012 ms to 657 ms even with 150 more documents. |
| Search | 557 documents · 4,136 terms indexed in ≈ 93 ms, after the first page is shown · ≈ 4.7 ms per query (max 8.4 ms over 12 test queries) |
| Tests | 143/143 unit tests · 106/106 end-to-end checks (including a full Find-my-path journey, a companion thought record, the companion's face, AI mode with a stand-in engine that checks the model can carry on from its memory, freeing a downloaded model, the 2-minute timer from Start to a saved session, and saving the chat as a PDF that pdf.js reads back) · 0 axe-core violations on the Save-as-PDF dialog in light and dark at 1280, 390, 375 and 320 px (6 scans) · 0 axe-core violations on the companion, Settings and the floating button with the new face and space controls, in light and dark, desktop and phone (20 scans) · 0 axe-core violations on the new and changed pages and timer states in light and dark, desktop and phone (64 scans) · 326 renders of every new page at 320 px and 375 px with no sideways scrolling · 0 axe-core violations on 40 key routes in light and dark (and on 60 Find-my-path screens and every course-session step in earlier rounds) · 248 page renders with no sideways scrolling at 320 px and 375 px · full 8-session course walk-throughs for 5 courses (25/25 each) |
| Privacy | 0 bytes of user data sent anywhere; IndexedDB + optional AES-256-GCM encrypted backups. The only optional download is the AI model, which the visitor's browser fetches from Hugging Face. |

---

## 2. Requirements

| Requirement | How it is met |
|---|---|
| CBT behaviour exercises for 7 areas, "every single detail" | 59 exercises. Each has a plain summary, why it works, steps, a worked example, tips, pitfalls, evidence grade, studies and an interactive form or tool. |
| Exercises are actually done on the site | Step-by-step wizards with autosaved drafts, validation and live computed results. Ten custom tools: fear ladder, habit tracker, priority matrix, breathing pacer, guided muscle relaxation, focus timer, urge and anxiety trackers, thinking-traps quiz, motivation calculator and values compass. |
| Information stored in the browser alone | IndexedDB (with a localStorage fallback). No accounts, analytics or server storage. Export, encrypted backup, restore and delete-all are all available. |
| Search engine, Cloudflare/GitHub compatible | A custom client-side engine (BM25F, stemming, synonyms, typo tolerance, phrases, facets). The site is fully static with hash routing, so it needs no server and runs on any host. |
| Research papers: proven, scientific, most impactful | 188 verified references. Exercises are graded A–D and ordered by evidence and impact, with "Start here" picks per area. |
| Show research details, "what's going on", load numbers | Paper cards show sample size, effect size, DOI, PubMed and "cite this". The "What's happening?" panel times every operation. Search shows result counts and milliseconds, and reports show a live, timed generation pipeline. |
| "I also want to have this report" | In-app progress reports (print/PDF, HTML, JSON, CSV), plus this project report. |
| *Added:* simple and understandable, with examples (like the Mind video) | A "What is CBT?" guide in plain words: the thought–feeling–behaviour cycle, how it becomes a habit, how CBT breaks it, and whether CBT is right for you. An interactive cycle diagram has 8 everyday examples, and every exercise has a worked example. All text is original. |
| *Added:* room for Google AdSense | Reserved fixed-height slots, a consent prompt and ad-free sensitive pages. Also `ads.txt`, the privacy disclosures, and a build-time CSP switch. |
| *Added:* make it therapy level, backed by psychologists | No site can truthfully claim every psychologist's backing, so the site claims none. Instead, 7 courses × 8 sessions follow psychologists' own standards:<br>• session elements of the Cognitive Therapy Scale–Revised;<br>• the five-domain CBT competence framework;<br>• NICE NG222/CG113 stepped care and NHS Talking Therapies measures;<br>• APA guidance.<br><br>It also provides an assessment with safety and suitability screening, a case formulation, goals, weekly measures with reliable-change and not-on-track alerts, homework review, relapse prevention, and a clinician summary for sharing. The Clinical standards page rates its own coverage and limits. A review kit (`docs/CLINICAL-REVIEW.md`) lets real psychologists review and sign off, and they are named only with consent. |
| *Added:* a UI expert audit; simple, beautiful and beginner-friendly; a recommended path with levels, personalised by research-based questions | See [`UI-AUDIT.md`](UI-AUDIT.md). One recommended next step everywhere. **Find my path** asks validated, adaptive questions or reads your own words on the device, then recommends a path. The path's levels (*Level 1 → 2 → 3*) follow you on every page in a path bar and complete themselves from your saved work. A gentle path and a crisis screen cover hard days. There is no chatbot, for safety, privacy and device-support reasons; the rules are open and unit-tested. |
| *Added:* audit and improve; help me do CBT daily | A full audit with fixes (see `docs/AUDIT.md`). A **Today** page is the app's start page: a 30-second check-in, up to four suggestions each with a reason and its study, a skill of the day, and an evening reflection. Also streaks, a weekly goal, guided day-by-day programmes, daily calendar reminders and an install prompt. |

---

## 3. Research method

1. **Candidate list.** About 165 key papers were drafted from the CBT and behaviour-science literature: meta-analyses first, then landmark RCTs, treatment manuals and measurement papers for each area.
2. **Bibliographic verification (Crossref).** Every paper was looked up by title, first author and year. The DOI, journal, volume, issue, pages and full author list in the database come from the Crossref record, not from memory. About ten mismatches (reprints, book chapters, typos in the registry) were corrected by hand and re-checked by DOI.
3. **Numeric verification (PubMed/OpenAlex).** Abstracts were retrieved for 147 papers. Every number shown on the site was checked against them: effect sizes, sample sizes, percentages and response rates. Figures that only appear in paper bodies were confirmed separately. Examples include Buehler et al.'s thesis estimate of 33.9 days against an actual 55.5 days, and the Natsal-3 figures for lacking interest in sex (15.0% of men, 34.2% of women), which turned out to come from Graham et al. 2017 rather than Mitchell et al. 2013. Claims that could not be confirmed were removed or reworded; for example, an "80–95% of students procrastinate" figure was replaced.
4. **Current statistics.** WHO prevalence figures were updated to the current fact sheets: depression ≈ 5.7% of adults, about 332 million people; anxiety 359 million in 2021. The NHS Talking Therapies thresholds were confirmed: PHQ-9 caseness ≥ 10 with reliable change ≥ 6, and GAD-7 caseness ≥ 8 with reliable change ≥ 4.
5. **Original summaries.** Each reference has a one-line plain-language takeaway and a short technical finding written for this site. Publishers' abstracts are not reproduced.
6. **Ongoing verification.** `npm run verify-citations` re-checks every DOI's title and year against Crossref.

**Evidence grades used on every exercise**

| Grade | Meaning |
|---|---|
| A — Strong | Several randomised trials or meta-analyses for this problem |
| B — Good | RCTs or experiments, or a core ingredient of proven CBT programmes |
| C — Emerging | Promising experiments or small trials; mixed or limited findings |
| D — Practice-based | Widely used clinically, little direct testing |

---

## 4. Evidence summary by area (what is most impactful)

| Area | Best-supported techniques (site order) | Key numbers |
|---|---|---|
| **Depression** | Behavioural activation, thought records, problem solving, exercise, CBT-I | CBT vs control g = 0.79 across 409 trials with 52,702 patients (Cuijpers 2023). BA vs control SMD −0.74 (Ekers 2014). BA was non-inferior to CBT, at 0.1 PHQ-9 points (Richards 2016). Walking/jogging g −0.62 (Noetel 2024). PST g = 0.79, or 0.34 in low-bias trials (Cuijpers 2018). |
| **Anxiety** | Exposure (fear ladder + practice), behavioural experiments, worry time, safety-behaviour dropping, interoceptive exposure | CBT vs placebo g = 0.73 (Hofmann 2008) and g = 0.56 (Carpenter 2018). GAD therapy g = 0.84 (Cuijpers 2014). 77% of GAD patients recovered with IU-focused CBT (Ladouceur 2000). Social phobia CT: 84% vs 42% recovered (Clark 2006). |
| **Productivity** | If–then plans, task breakdown, progress monitoring, WOOP | Implementation intentions d = 0.65 across 94 tests (Gollwitzer 2006). Progress monitoring d = 0.40 across 138 studies (Harkin 2016). MCII g = 0.34 (Wang 2021). Internet CBT for procrastination d up to 0.81 (Rozental 2015). |
| **Self-discipline** | Habit formation, situation selection, values, lapse recovery, temptation bundling, commitment devices | Habits took a median of 66 days (18–254) to become automatic (Lally 2010). Self-control works mainly through habits (de Ridder 2012, 102 studies). Ego depletion d = 0.04 across 23 labs (Hagger 2016). Temptation bundling gave +51% gym visits at first (Milkman 2014). |
| **Time management** | Time audit, time blocking, planning-fallacy correction, brain dump, weekly review | Time management is linked more to wellbeing than to performance (Aeon 2021). Planning fallacy: 33.9 days predicted vs 55.5 actual (Buehler 1994). A bedtime to-do list sped sleep onset (Scullin 2018). |
| **Sexual desire & intimacy** | Psychoeducation (responsive desire, brakes and accelerators), sensate focus, mindfulness, communication and novelty; CBT/ACT for unwanted urges | Psychological treatments d = 0.58 (Frühauf 2013). Mindfulness group therapy improved desire in 117 women (Brotto 2014). Sexual communication is linked to sexual function (r = .35). ACT cut problematic porn use 93% vs 21% (Crosby 2016). |
| **Impulsiveness** | Urge surfing, DBT STOP and chain analysis, if–then plans, episodic future thinking, CBT for anger | Urge surfing reduced smoking without reducing urges (Bowen 2009). MBRP had the most durable effect at 12 months (Bowen 2014). DBT halved suicide attempts (Linehan 2006). CBT for anger d ≈ 0.70 (Beck & Fernandez 1998). |

Cross-cutting evidence that shaped the design:
- **Practice predicts outcome**: homework d = 0.48 and compliance r = .26 (Kazantzis 2010; Mausbach 2010). This motivated the plans, reminders and streaks.
- **Measurement improves outcomes**: routine outcome monitoring reduces deterioration (Lambert 2018). This motivated the check-ins and reliable-change reports.
- **Self-help works, and works better with support**: guided self-help performs like face-to-face CBT, and unguided self-help still helps with NNT 8 (Cuijpers 2019; Karyotaki 2017). This motivated the therapist-friendly worksheets and reports.
- **Safety**: safety planning with follow-up was linked to 45% fewer suicidal behaviours (Stanley 2018). This motivated the private safety-plan tool.

---

## 5. Architecture

- **Static single-page app.** Plain HTML, CSS and ES modules with no framework and no build step required. Hash routing (`#/exercise/thought-record`) works on any static host.
- **Data layer.** IndexedDB with `records` (kind, type, area, timestamps, data, metrics) and `kv` (persistent tools such as the ladder, habits, matrix, plan and safety plan), plus an in-memory mirror for instant queries. It falls back to localStorage. Backups are JSON, optionally encrypted with PBKDF2-SHA-256 (310k iterations) and AES-256-GCM.
- **Content as data.** Areas, exercises (with form schemas and metric, summary and insight functions), questionnaires, research and learning content live in `public/js/data/`, and tests check their integrity.
- **Form engine.** Schema-driven wizards supporting 17 field types: sliders, chips, lists, emotion pickers, timed trackers, computed fields and more. Drafts autosave and entries can be edited later.
- **Search engine.** BM25F with field boosts (title ×3, tags ×2.2, summary ×1.6), Porter stemming, UK/US spelling normalisation, synonyms, prefix expansion, Damerau–Levenshtein typo tolerance against surface words and stems, phrase filtering, facets and snippets. The user's own entries get a separate, in-memory personal index.
- **Charts.** Dependency-free SVG line charts (severity bands and a keyboard-accessible crosshair tooltip), bars and columns, and a calendar heatmap. Every chart has a data-table view, and the colours come from a CVD-validated categorical palette.
- **Reports.** A pure, unit-tested engine produces the overview, questionnaire trends with Jacobson–Truax/NHS reliable change, mood trend (least-squares slope), exercise findings and research-linked insights. The UI reveals each step with its measured time.
- **CBT course engine.** `lib/therapy.js` holds pure, unit-tested functions:
  - session plans and measurement schedules;
  - weekly pacing and practice adherence;
  - stepped-care triage (NICE thresholds, and Karyotaki et al., 2021 on when support helps);
  - NHS Talking Therapies reliable change and recovery;
  - safety and not-on-track alerts (Lambert et al., 2018; de Jong et al., 2021);
  - calendar reminders.

  Sessions run in the shared form engine with autosaved drafts. Questionnaire answers become ordinary check-in records, so reports and history include them.
- **Daily coach.** `lib/coach.js` holds pure, unit-tested functions. They compute streaks and the weekly goal, today's steps, and programme progress. Pacing is one programme day per calendar day, and days tick themselves off when the matching exercise or check-in is saved. They also rank suggestions from today's check-in, the weekly plan, the programme, measurement due dates and the time of day. Every suggestion carries a reason and a citation. Safety comes first: a recently endorsed PHQ-9 item 9 puts "Talk to someone today" at the top.
- **CBT companion.** Six small modules:
  - `lib/chat.js`: a pure, unit-tested guide engine (intents, guided flows, crisis-first checks) that returns typed message parts for the view to render.
  - `lib/knowledge.js`: passage retrieval over the site's guide and the person's PDFs, using one shared BM25 index.
  - `lib/llm.js`: WebLLM in a module worker, with prompt building, note citations and cache management. The prompt is built so WebLLM can reuse its KV cache: the system prompt never changes, notes travel inside the new message, each message is sent back exactly as before (the model's own reply as it holds it), and the history window moves a whole page at a time. In a simulated 60-message chat the model read about three quarters less before each reply. A prompt the model refuses as too long is sent again with less of the chat. `storageReport()` measures each download from WebLLM's own manifest, so space can be shown and freed without a graphics chip.
  - `lib/face.js` and `ui/face.js`: the face's moods (pure rules, unit-tested) and the inline-SVG face, animated by CSS only when motion is on.
  - `lib/pdf.js`: pdf.js text extraction with `isEvalSupported: false`.
  - `lib/chatpdf.js` and `lib/pdfdoc.js`: the chat saved as a PDF, made on the device. `pdfdoc.js` is a small PDF 1.7 writer: the standard Helvetica fonts with their real glyph widths (so wrapping is exact), rounded shapes, gradients, transparency, links, images with soft masks, compressed streams and a document title. `chatpdf.js` lays the chat out in rows that split between pages only between lines, keeps small cards and headings whole, and never leaves a single line behind; it draws the face from the same shapes as the page (`lib/face.js`). Text the standard fonts can't show goes to `ui/textimage.js`, which draws it on a canvas as images. `lib/aitext.js` parses AI replies (paragraphs, bulleted and numbered lists) for both the chat and the PDF.

  The AI only answers open conversation. Safety checks, guided exercises and buttons stay rule-based. WebLLM 0.2.89 and pdf.js 6.5.438 are vendored unmodified in `public/vendor/` (Apache-2.0). They are loaded only on use and kept out of the precache.
- **Offline/PWA.** A service worker precaches every app file with a content-hash version. The app opens on Today, with shortcuts to Today, mood log, toolbox and help. Navigations are network-first and assets stale-while-revalidate. The app has a manifest, icons and shortcuts.
- **Security.** No inline scripts, and all interpolations are escaped by the safe `html` tagged template, including computed exercise outputs. Imported backups are validated and sanitised: known kinds only, schema-typed fields, no prototype keys, capped depth. The CSP is strict (`script-src 'self' 'wasm-unsafe-eval'`, so WebAssembly can compile for the optional AI while JavaScript `eval` stays blocked; `connect-src` adds only the model hosts) unless AdSense is configured. Chat history and the PDF library are left out of backups, and imported companion settings are validated. Cloudflare `_headers` add nosniff, referrer and permissions policies, frame protection and COOP.

---

## 6. Google AdSense design

- Slots are reserved at a fixed height (no layout shift) on home, area, research, learn and search pages only.
- Ad-free routes include Today, programmes, help/crisis, exercises, toolbox, check-ins, journal, mood, plan, reports, settings, privacy and the CBT companion chat.
- No script loads until a publisher ID is configured **and** the visitor consents. Consent is stored locally and can be changed in Settings. Google's certified CMP (Privacy & messaging) should be enabled for EEA/UK/CH.
- SPA-safe activation pushes each `<ins class="adsbygoogle">` exactly once per page view.
- `scripts/build.mjs` switches `_headers` to an AdSense-compatible CSP when `ADS.client` is set. Google's reference policy needs per-request nonces, which static hosting cannot provide.
- `ads.txt` is a template, and the privacy policy includes Google's required disclosures and opt-out links.

---

## 7. Quality assurance

*The table below is from the first release. The latest results are 143/143 unit tests, 106/106 end-to-end checks, 0 axe violations on 40 routes in light and dark (plus 64 scans of the 2-minute pages and timer states), and 0 overflow across 248 + 326 phone-width renders. The UI rounds' results are in [`UI-AUDIT.md`](UI-AUDIT.md).*

| Check | Result |
|---|---|
| Unit tests (`npm test`) | **55/55 pass**: the daily coach (streaks, weekly goal, suggestions, safety-first, programme pacing and catch-up, programme and citation integrity, reminders), backup-import sanitising, search relevance, typo tolerance, synonyms, phrases, facets and speed; PHQ-9/GAD-7/WHO-5 scoring and bands; self-harm flag; reliable change and recovery; report engine; sleep efficiency; statistics; .ics validity; encryption round-trip. Content integrity covers every exercise's fields, forms, references and functions, every reference is used, and crisis lines exist. |
| Route smoke test (headless Chromium) | **288/288** views render (every area, all 59 exercises × 4 tabs, every check-in, programme and page, plus unknown IDs) with **0** JavaScript errors |
| End-to-end flows (`npm run e2e`) | **32/32**: quick mood, 5-step thought record, history, PHQ-9 scoring, search palette, fear ladder, habit tracker, urge-surfing tracker, breathing pacer. The full daily loop: check-in, suggestions, programme start, day 1 ticking itself off, skill, reflection, streak and calendar reminders. Then report pipeline and backup → delete-all → restore. |
| Accessibility (axe-core, WCAG 2.2 AA + best practice) | **0 violations** on 38 routes in light and dark, plus first-visit, active-programme and active-course states, and every step of all 8 course sessions (147 found and fixed in the audit) |
| Mobile | No horizontal page overflow on any of 224 routes at 320 px and 375 px, including every step of a course session |
| Performance (median of 3) | Ready in 142 ms · index 47.8 ms · DOMContentLoaded 67 ms · query avg 6.5 ms (max 12.5 ms) · report compute 1.1 ms · planning a day from 1,000 entries 2–4 ms · 843 KB uncompressed over 66 files (compressed further by Cloudflare) |

**Bugs found and fixed during QA**

1. **Startup freeze (~46 s).** The footer's live-stats listener requested the search index while it was being built, which started recursive rebuilds until the stack overflowed. The engine is now stored before the event fires, and activity listeners are notified asynchronously in batches. Start-up went from about 46 s to about 0.2 s.
2. **Blocking storage persistence.** `navigator.storage.persist()` could stall start-up in some browsers. It is now fire-and-forget.
3. A mixed `??`/`||` syntax error in the charts module, a citation-spacing issue, organisation names shortened incorrectly ("NHS England" shown as "NHS"), header nav wrapping at 1280 px, and visible focus rings on programmatically focused headings.
4. Interactive quick tools now open straight on "Do it", which suits hard moments better.

The later audit (accessibility, security, mobile, links, bugs and daily-use UX) and its fixes are written up in [`AUDIT.md`](AUDIT.md). The UI audit, calm redesign and Find my path, with before/after metrics and their own QA results, are in [`UI-AUDIT.md`](UI-AUDIT.md).

---

## 8. Limitations and next steps

- **The companion's AI can be wrong.** Small on-device models are less capable than large cloud ones. Replies are labelled, safety stays rule-based, and the system prompt forbids medical advice, but no prompt guarantees behaviour. The test machine has no graphics chip. A real model downloaded, loaded and was recognised as downloaded, but Chromium's software GPU crashed before producing a reply, in three runs. The conversation itself was tested with a stand-in engine. Reply speed and quality still need to be checked on real devices; the speed-ups from reusing the model's memory were measured by simulation and by checking each request against WebLLM's own reuse rule, not timed on a GPU.
- **2-minute versions are not the full techniques.** Each 2-minute exercise is a short way into a technique from CBT and related therapies. The studies it lists are about the full technique, not the 2-minute version, and the pages say so.
- **Search builds after start-up.** On a slow phone, building the search index is about 0.6 s of work just after the first page appears. Searching before it finishes builds it straight away, so results are never missing, but a tap in that moment can feel slow. Building it in smaller pieces would smooth this out.
- **Not a clinical service.** Content is educational. A licensed psychologist should review it (using `docs/CLINICAL-REVIEW.md`) before the site is promoted as a clinical tool.
- **The courses themselves are untested.** Each course combines methods with trial evidence, but the courses have not been evaluated in their own trial. Self-guided CBT works better with human support (Gellatly et al., 2007; Karyotaki et al., 2021), so the course recommends a supporter at moderate or higher scores.
- **Area check-ins are original and unvalidated** for productivity, self-discipline, time management, desire and impulsiveness. Validated scales such as the Pure Procrastination Scale, Brief Self-Control Scale, BIS-11 and FSFI may require licences or permission.
- **SEO.** Hash routes are not indexed individually. Pre-rendering static HTML pages per area and exercise would improve discoverability.
- **Languages.** English only. The content-as-data design makes translation straightforward.
- **Device-bound data.** Browser storage can be cleared, so users are prompted to make backups. Optional end-to-end-encrypted sync would be a future feature.
- **Reminders without a server.** Daily reminders are calendar events (`.ics`), not push notifications. Web push needs a server that stores subscriptions, which would break the "nothing leaves your device" promise.
- **Evidence moves.** Re-run `npm run verify-citations` periodically and review new meta-analyses (for example, newer procrastination and sex-therapy trials).

---

## 9. Deployment checklist

1. Push to GitHub. Connect the repository in Cloudflare Pages with build `npm run build` and output `public`, or add the API token and account ID secrets for the Actions workflow. For GitHub Pages instead, set Settings → Pages → Source to "GitHub Actions"; `deploy-github-pages.yml` then publishes `public/` on every push to `main`.
2. Set `SITE.url` in `public/js/config.js` and run `npm run build`.
3. For AdSense, after approval: set `ADS.client` and the slot IDs, update `ads.txt`, run `npm run build`, and enable Privacy & messaging in AdSense.
4. Put your country's crisis lines first in `public/js/data/resources.js`.
5. Optionally run `npm run verify-citations` and `npm run e2e` before launch.
