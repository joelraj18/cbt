# CBT Toolkit

**Evidence-based CBT exercises, explained simply — private by design.**

A free, static web app that helps people work on seven areas of life with Cognitive Behavioural Therapy (CBT) techniques:

| Area | Examples of exercises |
|---|---|
| **Depression** | Behavioural activation (activity scheduling & monitoring), thought records, problem solving, rumination → action, exercise for mood, sleep diary (CBT-I), self-compassion |
| **Anxiety** | Fear ladder + exposure practice with live fear ratings, behavioural experiments, worry time, worry tree, decatastrophising, safety-behaviour audit, panic-sensation practice, relaxation, breathing pacer |
| **Productivity** | If–then plans, task breakdown, done list, WOOP, focus sprints, distraction design, procrastination thought record, the "procrastination equation" |
| **Self-discipline** | 66-day habit tracker, temptation-proofing, values compass, lapse recovery, temptation bundling, commitment contracts, future-self letter |
| **Time management** | Time audit, weekly time-blocking (exports to your calendar), priority matrix, estimate-vs-actual (personal planning-fallacy multiplier), brain dump, weekly review, batching |
| **Sexual desire & intimacy** | Desire styles, brakes & accelerators, sensate focus, mindful body awareness, connection plan, intimacy thought record, desire diary, unwanted-urge trigger map |
| **Impulsiveness** | Urge surfing (live urge-wave chart), STOP skill, chain analysis, pause rule, episodic future thinking, anger cool-down, HALT vulnerability check, pros & cons |

**7 eight-session CBT courses · 59 interactive exercises · 75 two-minute guided exercises · 75 two-minute reads · 8 guided programmes · 9 questionnaires (PHQ-9, GAD-7, WHO-5, a life impact check and 5 area check-ins) · 14 thinking traps with 504 everyday examples · 772 self-talk lines · a private CBT companion chat · 221 research references** (198 DOI-verified against Crossref; abstracts for 182 retrieved from PubMed or OpenAlex to check key numbers).

### Highlights
- **Find my path — a recommended path, one level at a time.** A short, kind set of questions (4–10, one per screen, every one skippable) recommends **one** path, with the reasons and the research behind it. The questions use the validated PHQ-2 and GAD-2, a kind safety question and questions about everyday impact, time and preferences. You can also describe how you feel in your own words; this is read on your device and never stored. Paths come in four kinds:
  - a **gentle start** for hard days (six levels of 5 minutes or less);
  - a **quick start** (six levels leading into a programme);
  - an **8-session CBT course**;
  - a **daily programme**.

  Your path follows you: a slim **path bar** on every page shows *Level 2 of 6* with the next step one tap away, and levels tick themselves off when you save the exercise or check-in they ask for. Anyone at risk sees support and crisis lines first.
- **CBT companion — a private chatbot (`#/chat`).** Talk things through and practise CBT in a conversation. A floating *Talk it through* button opens it from any page.
  - **Guide mode** works on every device with no download. It walks you through a **thought record** (and saves it to your records), the **worry tree**, **small steps** (behavioural activation) and **self-compassion**; spots thinking traps and shows an example with a kinder reply; offers a breathing pacer; and answers questions from the site's guide, always showing the source.
  - **Optional on-device AI.** Choose a small, balanced or larger open model (Qwen, 0.3–2.3 GB) and it runs *inside your browser* with [WebLLM](https://github.com/mlc-ai/web-llm) and WebGPU. Nothing you type leaves your device; the model downloads once and then works offline.
    - **Quicker replies.** The model keeps its memory of the chat between replies, so each reply only has to read your new message (the prompt is built so earlier messages come back word for word). Site notes are added only when they help, each size has its own settings, a reply cut off by the length limit ends at a full sentence, and the panel says how fast the last reply came, suggesting the smaller size when it is slow.
    - **Free up space.** *Space on this device* lists every downloaded model (and any unfinished download) with its real size and a *Free up 1.0 GB*-style button, plus *Delete all AI files*. It works even on browsers that can't run the AI, and Settings shows the same total with its own button.
  - **A friendly face.** The companion has an original animated face (drawn in code, nothing to download) that listens while you type, thinks, moves its mouth as the words arrive, cheers your progress, looks kind when things are hard, closes its eyes and breathes with the pacer, and stays calm and still with crisis help. It is decoration only (hidden from screen readers), and Calm mode or reduced motion keep it still.
  - **Your CBT library.** Links to free, respected CBT workbooks (Centre for Clinical Interventions, NHS inform, CNTW, Every Mind Matters, Get Self Help, Living Life to the Full, Anxiety Canada). Download a PDF and add it: it is read on your device with pdf.js and the companion can answer from it, citing the page. Workbooks are linked, never copied into the site.
  - **Save as PDF.** *Save as PDF* in the chat's header turns the conversation into a designed PDF, made on your device and saved to your downloads (nothing is uploaded, no print dialog). Name it, and choose whether to keep the notes and sources the AI used. The file looks like the chat: your messages and the companion's replies as bubbles with times and day dividers, its face beside each reply in the mood it had, the thought record, thinking traps, examples, self-talk lines, breathing and crisis help as full cards, links that open the site's pages, and page numbers. The words are real text you can search and copy; emoji and other scripts are drawn as crisp images so nothing is lost.
  - **Safety first.** Crisis words always get crisis help, even halfway through an exercise or with the AI on; the guided exercises and buttons always stay rule-based. Messages are kept on this device, left out of backups and cleared with *New chat*.
- **2-minute exercises (`#/2min`).** 75 short, guided versions of techniques from CBT and related therapies, across all eight topics (everyday skills plus the seven areas). Each has a worked example, why it works with its studies, and a **guided timer**: the current step shown large, a 2:00 clock, Pause and Next step, a breathing circle on steps that use one, optional read-aloud and chime, and a gentle *How do you feel now?* at the end that saves to your journal and counts towards your streak.
- **2-minute reads (`#/reads`).** 75 short reads on how CBT works and how to use it (about 300 words each), every one with an everyday example, one thing to try, a take-away line, the research behind it, and links on to the matching 2-minute and full exercises. Mark reads as read to keep track; the list stays on your device and goes into your backups. *Today* suggests one of each for you, and every area page and the Learn page show a few.
- **Thinking traps (`#/traps`).** All 14 cognitive distortions with 504 everyday examples (36 for each) across 10 parts of life: work, study, relationships, friends, family, health and body, money, online, everyday life and self-worth. Filter by part of life, see 12 at a time with *Show more*, and turn a card over for a balanced reply. Also: questions to ask, lines to answer each trap, a private *check a thought* helper and *spot the trap* practice.
- **Things to say to yourself (`#/lines`).** 772 short, believable self-talk lines for every topic, hard moment, exercise, page and thinking trap. Save favourites, copy, shuffle, or switch to "you" or your first name (distanced self-talk).
- **Colourful, calm and accessible.** A bright, happy palette with gentle motion: animated hero art, scroll reveals, flip cards, celebrations when you finish something and smooth page transitions. *Settings → Motion* offers Auto, Lively or Calm, and reduced-motion preferences are always respected. One clear next step per screen, a 5-item menu and three "doors" on the home page (*I'm having a hard time · I want to work on something · I'm curious about CBT*). It meets WCAG 2.2 AA in light and dark.
- **A CBT course structured the way psychologists deliver it.** Each of the 7 courses runs to 8 weekly sessions:
  1. An assessment with standard questionnaires, a safety and suitability screen, and a recommended level of support based on NICE stepped care.
  2. A personal **CBT map** (case formulation) and measurable goals.
  3. Five skill sessions from the evidence-based treatment for that problem, with practice set and reviewed each week.
  4. A **staying-well plan** with check-ups at 1, 3 and 6 months.

  Every session follows the elements psychologists rate in CBT sessions (Cognitive Therapy Scale–Revised). Scores are tracked with NHS Talking Therapies reliable-change rules, and "not on track" alerts suggest stepping up to a professional. A printable **clinician summary** can be shared with a doctor or therapist.
- **Honest clinical standards.** The `#/standards` page maps the course to the CBT competence framework, NICE, NHS Talking Therapies and APA guidance, rates its own coverage (including its limits), and shows the independent-review status. It never claims endorsement. Psychologists can review it with [`docs/CLINICAL-REVIEW.md`](docs/CLINICAL-REVIEW.md).
- **A daily CBT routine.** The **Today** page takes 10–15 minutes and shows your path at the top: a 30-second check-in, practice picked for you with the reason and the study behind it, a skill of the day, and an evening reflection. It tracks streaks and a weekly goal and welcomes you back after a gap ("never miss twice"). Daily reminders go to your own calendar, and the site installs as an app.
- **Guided programmes.** A 28-day *CBT Foundations* programme and seven 14-day programmes (Mood Lift, Calm, Focus, Build Better Habits, Take Back Your Time, Desire & Connection, Urge Control). One lesson and one task a day; each day unlocks the next calendar day and ticks itself off when you finish the exercise. Each programme starts and ends with a check-in so you can see what changed.
- **Plain language first.** Every area and exercise opens with "In simple words" and an everyday worked example; an interactive *thought → feeling → body → behaviour* cycle shows how problems keep going and how CBT breaks the loop. The research is one click deeper.
- **Honest evidence labels.** Each exercise is graded A (strong) → D (practice-based) and links to the studies behind it, with sample sizes and effect sizes.
- **Fully interactive.** Step-by-step wizards with autosaved drafts, timers, trackers, charts, printable blank worksheets, and calendar (.ics) reminders.
- **Progress reports.** Reliable-change analysis of questionnaire scores (NHS Talking Therapies thresholds), mood trends, exercise insights linked to the research — generated live with every step timed. Print/PDF, HTML, JSON and CSV export.
- **Transparent.** A "What's happening?" panel shows every operation and how long it took (ready in ≈ 0.2 s, search ≈ 7 ms). The search index is built just after the first page appears, so start-up stays quick.
- **Private.** No accounts, no analytics, no server storage. Data lives in the browser (IndexedDB), with optional AES-256 encrypted backups.
- **Built-in search engine.** BM25F ranking, stemming, synonyms ("libido" → sexual desire), typo tolerance, phrase search, facets — entirely client-side.
- **Works offline** (service worker) and is installable as an app. Light/dark themes, larger text option, keyboard shortcuts (Ctrl/⌘ K). Tested with axe-core (0 WCAG 2.2 AA violations) and down to 320 px phone screens.
- **Safety net.** "Get help now" on every page, crisis lines for many countries, a private safety plan, and an automatic crisis prompt if the PHQ-9 self-harm item is endorsed.
- **AdSense-ready.** Reserved ad slots, a consent prompt, ad-free zones for sensitive pages, `ads.txt`, and an automatic CSP switch.

> CBT Toolkit is an educational self-help resource. It is not a diagnosis or a substitute for professional care.

---

## Quick start

Requires Node.js 20+ (only for the dev server and tests — the site itself has no dependencies or build step).

```bash
npm run dev
```

Open http://localhost:8788.

```bash
npm test
```

Runs 65 unit and content-integrity tests covering:

- the search engine, scoring, reliable change and the report engine;
- statistics, calendar export, encryption and backup-import sanitising;
- the daily coach (streaks, suggestions, programme pacing);
- the CBT course engine (stepped-care triage, session plans and measures, pacing, practice tracking, outcomes, safety and not-on-track alerts);
- checks that every exercise, course session, programme day, citation and form is complete.

Optional browser test of the main user flows (needs Playwright):

```bash
npm i -D playwright && npx playwright install chromium
```

```bash
npm run e2e
```

Re-verify every DOI against Crossref (network required):

```bash
npm run verify-citations
```

---

## Deploy to Cloudflare Pages (from GitHub)

The site is the static folder `public/`. Pick **one** of these options.

### Option A — Cloudflare Git integration (recommended, no secrets)
1. Push this repository to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → choose the repository.
3. Build settings:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `public`
4. Deploy. Every push to your production branch redeploys; other branches get preview URLs.

### Option B — GitHub Actions
`.github/workflows/deploy-cloudflare.yml` deploys on every push to `main`. Add two repository secrets:
- `CLOUDFLARE_API_TOKEN` — an API token with **Cloudflare Pages: Edit** permission
- `CLOUDFLARE_ACCOUNT_ID` — your account ID

Without the secrets the workflow simply skips the deploy step. `ci.yml` runs the tests on every push and pull request.

### Option B2 — GitHub Pages (free, no other accounts)
`.github/workflows/deploy-github-pages.yml` publishes `public/` to GitHub Pages on every push to `main`.
1. One-time: repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main`, or run **Actions → Deploy to GitHub Pages → Run workflow**.
3. The site appears at `https://<your-user>.github.io/<repository>/`. Hash routing and relative paths mean the sub-folder needs no changes.

GitHub Pages cannot send the security headers in `public/_headers` (Content-Security-Policy, frame protection). The site works without them, but Cloudflare Pages (Options A–C) applies them.

### Option C — Wrangler CLI
```bash
npx wrangler pages deploy public --project-name cbt-toolkit
```

After deploying, set `SITE.url` in `public/js/config.js` to your domain and run `npm run build` (updates `sitemap.xml` / `robots.txt`).

**Why it works on any static host:** routing uses URL hashes (`#/area/anxiety`), so no server rewrites are needed; search, storage, reports and exports all run in the browser. `public/_headers` sets security headers (Cloudflare Pages reads it automatically).

**The companion's optional AI** needs no server either. The strict Content-Security-Policy allows exactly what it needs and nothing more: `'wasm-unsafe-eval'` (to compile WebAssembly — JavaScript `eval` stays blocked) and downloads from `huggingface.co`, `*.hf.co` and `raw.githubusercontent.com` (the model files). The large libraries in `public/vendor/` are loaded only when someone uses the AI or adds a PDF; they are not precached, and the service worker keeps them across app updates.

---

## Enable Google AdSense

Ad space is already reserved (dashed "Ad space reserved" boxes) on content pages only: home, area pages, research library, learn and search.

1. Apply at [adsense.google.com](https://adsense.google.com) and wait for approval.
2. In `public/js/config.js` set `ADS.client` to your publisher ID (`ca-pub-…`) and paste your ad-unit slot IDs into `ADS.slots` (`banner`, `inArticle`, `sidebar`, `footer`).
3. In `public/ads.txt` replace `pub-0000000000000000` with your ID and remove the leading `#`.
4. Run `npm run build` (Cloudflare runs it automatically with Option A). This switches the Content-Security-Policy in `_headers` from *strict* to *AdSense-compatible*. Google's reference AdSense CSP uses per-request nonces, which a static site cannot generate, so the build uses Google's documented fallback sources instead.
5. In AdSense → **Privacy & messaging**, turn on the European regulations (GDPR) message (and US state messages if relevant) — Google's certified consent management for EEA/UK/Swiss visitors.

How ads behave:
- Nothing loads until a publisher ID is set **and** the visitor clicks **Allow ads** in the consent prompt (choice stored locally; changeable in Settings).
- **Ad-free zones** (configurable in `ADS.adFreeRoutes`): Today, the CBT course, clinical standards, programmes, crisis help, exercises, toolbox, check-ins, journal, mood, plan, reports, settings, privacy. Sensitive pages and practice never show ads.
- Slots keep a fixed height, so pages don't jump when ads load. Set `ADS.showPlaceholders = false` to hide the empty boxes before approval.
- The privacy policy page already includes Google's required third-party cookie disclosures.

---

## Customise
- **Name and branding:** `SITE` in `public/js/config.js`, plus the `<title>`/meta tags in `public/index.html`. Colours are CSS tokens at the top of `public/css/app.css` (light and dark).
- **Crisis lines:** `public/js/data/resources.js` — put your country first.
- **Clinical review:** once a psychologist has reviewed the site with `docs/CLINICAL-REVIEW.md` and agreed in writing to be named, add them to `CLINICAL_REVIEW` in `public/js/config.js`. Never list anyone without consent.
- **Add an exercise:** add an object to the right file in `public/js/data/exercises/` (title, plain-language `simple`, `why`, `steps`, `example`, `tips`, evidence `level`, `refs`, and a `form` schema). `npm test` checks it is complete and that every reference exists.
- **Add research:** add an entry to `public/js/data/research.js` (include the DOI), then run `npm run verify-citations`.

## Project structure
```
public/                 ← the deployable site (Cloudflare Pages output directory)
  index.html            app shell (no inline scripts; strict CSP)
  css/app.css           design system (light/dark tokens, print styles)
  js/app.js             boot sequence, header/nav, search palette, live activity panel
  js/config.js          site name + Google AdSense settings
  js/core/              router (hash), IndexedDB store, safe HTML templating, perf log, icons
  js/lib/               search engine, stemmer, charts (SVG), stats, report engine, daily coach, paths and Find my path (paths.js), CBT course engine (therapy.js), thinking-trap detector (traps.js), self-talk (selftalk.js), companion guide (chat.js), its knowledge search (knowledge.js), on-device AI wrapper (llm.js), the companion's moods and face shapes (face.js), PDF reader (pdf.js), the chat as a PDF (chatpdf.js) with its small PDF writer (pdfdoc.js, Helvetica widths in pdffonts.js), the AI-text parser the chat and the PDF share (aitext.js), .ics, crypto, backup sanitiser, install prompt, ads
  js/workers/           the on-device AI worker
  js/ui/                form/wizard engine, cycle diagram, shared components, path bar, 2-minute cards and read progress (twomin.js), the companion's face (face.js), text drawn as images for the PDF (textimage.js), 10 interactive widgets
  js/views/             pages: home, Find my path (start), my path, explore, today, 2-minute reads (reads.js) and exercises with the guided timer (quick.js), CBT course (hub, sessions, notes, clinician summary), clinical standards, programmes, home, areas, exercise, check-ins, mood, plan, journal, reports, research, search, toolbox, learn, help, settings…
  js/data/              areas, Find-my-path questions and word lists, 7 CBT courses, 59 exercises, 75 two-minute reads (reads/) and 75 two-minute exercises (quick/), one file per topic, 8 programmes, daily skills, questionnaires, 221 research references, learning content, thinking traps, self-talk lines, companion resources and prompt, crisis lines
  fonts/                Fraunces display font (self-hosted, SIL OFL 1.1)
  vendor/               WebLLM 0.2.89 and pdf.js 6.5.438, unmodified, with their licences (loaded only when used; not precached)
  sw.js · manifest.webmanifest · _headers · ads.txt · robots.txt · sitemap.xml · icons/
scripts/                dev server, build (sw precache, CSP, sitemap), citation verifier
tests/                  node:test unit tests + optional Playwright e2e flows
docs/REPORT.md          project report: plan, research method, evidence summary, QA results
docs/AUDIT.md           site audit (accessibility, security, mobile, bugs, UX) and the daily-practice upgrade
docs/CLINICAL-REVIEW.md review kit and sign-off form for psychologists
docs/UI-AUDIT.md       UI audits, before/after metrics, the Find-my-path design and the CBT companion's design
```

## Credits & licences
- PHQ-9 and GAD-7: developed by Drs. Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke and colleagues, with an educational grant from Pfizer Inc. No permission required to reproduce, translate, display or distribute.
- WHO-5 Well-Being Index © Psychiatric Research Unit, WHO Collaborating Centre in Mental Health — free to use.
- Research metadata from Crossref, PubMed and OpenAlex; plain-language summaries are original.
- Fraunces typeface © The Fraunces Project Authors, SIL Open Font License 1.1 (`public/fonts/Fraunces-OFL.txt`).
- [WebLLM](https://github.com/mlc-ai/web-llm) © MLC contributors and [pdf.js](https://github.com/mozilla/pdf.js) © Mozilla, both Apache License 2.0 (licence files in `public/vendor/`). The optional AI models (Qwen2.5 and Qwen3 by Alibaba Cloud, Apache 2.0, compiled by MLC) are downloaded by the visitor's browser from Hugging Face; they are not part of this repository.
- The Helvetica glyph widths in `public/js/lib/pdffonts.js` come from pdf.js (Apache License 2.0), which takes them from Adobe's Core 14 font metrics. Saved PDFs name the standard fonts and do not embed any font files.
- The CBT workbooks in the companion's library are linked to their publishers' own pages and are not redistributed.
- Code: MIT licence.
