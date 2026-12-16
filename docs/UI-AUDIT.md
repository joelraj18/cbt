# UI audits: calm redesign (round 1), colourful re-audit (round 2), and light, glass and grain (round 3)

*December 2026*

## The brief

- **Simple and beautiful.** Easy and calm, never overwhelming. It should not feel basic or boring, and not childish either.
- **Usable in any state of mind.** That includes someone who is really struggling today.
- **A recommended path.** The user sees one, chooses it, and then has it on every page as *level 1 → level 2 → level 3*.
- **A way to change it.** If the path doesn't fit, the user can say how they feel in their own words, or answer research-based questions, and get a personalised path.

## How the audit was done

- **Expert review.** Every main page was reviewed at desktop (1280 px) and phone (390 px and 320 px) widths, in light and dark themes. The review used usability heuristics and WCAG 2.2 AA, with first-time and returning visitors.
- **Measurement.** A script measured each page for a first-time visitor, on the previous release and on this one:
  - page height;
  - visible controls;
  - controls on the first screen;
  - primary buttons;
  - words.
- **Automated checks:**
  - axe-core;
  - horizontal overflow on every route at 320 and 375 px;
  - an offline run;
  - unit tests and end-to-end browser flows.

This was an expert review, **not** a study with users. See *Next steps*.

## Findings and fixes

| # | Finding | Severity | Fix |
|---|---|---|---|
| 1 | **No clear first step.** The home page offered 55 controls, two primary buttons, 755 words and an 8-item menu. People with low mood or anxiety find many choices especially tiring. | High | **One primary action:** *Find my path · 2 min*. There are three plain-language "doors": *I'm having a hard time*, *I want to work on something* and *I'm curious about CBT*. A crisis line sits beneath them, and the menu has five items (Today · My path · Explore · Learn · Progress). |
| 2 | **No guided journey.** Users had to put together their own plan from areas, the toolbox, programmes and courses. | High | **Find my path** recommends **one** path (see below). The path appears as numbered levels in a **path bar** under the header on every page, with the next level one tap away. |
| 3 | **Nothing designed for someone in distress.** | High | A **gentle path**: six levels of five minutes or less. Safety is asked kindly and early. Any sign of risk (an answer, or crisis words typed in free text) leads to a support screen with crisis lines before anything else. |
| 4 | **Today had competing calls to action.** There were 8 primary buttons and every option was visible at once. | Medium | Today now has 2 primary buttons. Optional check-in questions, the evening reflection (before 5 pm), reminders and "why it works" are folded away. Suggestions are capped at 3 and never repeat the path's current level. |
| 5 | **Long topic pages.** A topic page was 12,090 px tall on a phone. | Medium | **Progressive disclosure.** The page keeps "In simple words", two numbered *best first steps*, *Start a path for this*, the everyday example and the six best exercises. Signs, how CBT helps, facts, myths, the research and the remaining exercises are folded away. |
| 6 | **The Learn page was a wall of text:** 16,057 px tall on a phone, 2,563 words. | Medium | The two core ideas and the interactive example stay open. Ten deeper sections become folds. Deep links (`#/learn?s=traps`) open their section and move focus to it. |
| 7 | **A generic look.** Dense layout, tight corners, plain type. | Medium | A calm visual system: warm neutral surfaces, deep teal, a terracotta accent, a self-hosted display serif (Fraunces) for headings, generous spacing, 18 px corners, soft shadows, an illustrated path, and gentle motion that is switched off under `prefers-reduced-motion`. |
| 8 | **Free-text answers were kept in session storage**, despite the promise "isn't sent or saved anywhere". | Medium | Free text and the words picked out of it are now never stored. Only the user's choices are kept, so Back and reload still work. |
| 9 | **A path was lost on backup and restore.** | Low | `path` and `path-history` are included in backups. They are validated on import, and crafted values are dropped. |
| 10 | **Gaps in reading free text.** "putting things off" (the example shown in the box) was not recognised, and some common crisis wordings were missed ("end it", "nothing to live for", "unalive"). | Medium | The word list and crisis patterns were extended. Unit tests check that the crisis wordings are caught and that everyday idioms ("this deadline is killing me", "end it with my boyfriend") do not trigger it. |
| 11 | **The footer was overloaded.** | Low | The "Your tools" column has 7 links instead of 11. Everything else is one tap away in Explore. |

## Before and after: first-time visitor

Desktop at 1280 px, phone at 390 px. Controls are visible links, buttons, inputs and fold headings in the main content.

| Page | Height (desktop) | Height (phone) | Controls | Primary buttons | Words |
|---|---|---|---|---|---|
| Home | 4,091 → **2,107** px | 8,203 → **4,131** px | 55 → **17** | 2 → **1** | 755 → **249** |
| Today | 3,370 → **2,439** px | 6,258 → **4,230** px | 55 → **27** | 8 → **2** | 575 → **300** |
| Topic page (anxiety) | 5,387 → **3,473** px | 12,090 → **6,460** px | 59 → **22** | 1 → 1 | 1,343 → **557** |
| Learn | 10,121 → **3,750** px | 16,057 → **5,693** px | 48 → **22** | 1 → 1 | 2,563 → **518** visible (the rest is one tap away) |
| Main menu | 8 items → **5** | | | | |

Exercise pages were already focused (16 controls, one primary action). They are unchanged apart from the new type and a "Back to your path" button when opened from a path.

## Find my path

The questions come from validated instruments and published research, not guesswork. There are 4 to 10 questions depending on the answers, one per screen. Every screen has a large tap target, *Back* and *Skip*, and a "Why I'm asking" note citing the study.

| Question | When it's asked | Why (source) |
|---|---|---|
| How are you feeling today? | Always | Sets the pace. On hard days, concentration and planning take more effort (Rock et al., 2014). |
| Are you safe right now? | When feeling is low, or the PHQ-2 is 3 or more | Asking about suicide does not increase it (Dazzi et al., 2014). Safety planning helps (Stanley et al., 2018). |
| What would you like help with? (or "tell me in your own words") | Always | Naming the problem comes first (Hofmann et al., 2012). |
| Which matters most? | When more than one is chosen | Agreed goals predict outcome (Tryon et al., 2018). |
| PHQ-2 (two items, verbatim) | Low mood, unsure, or feeling low | Cut-off 3 (Kroenke et al., 2003). |
| GAD-2 (two items, verbatim) | Anxiety, or unsure | Cut-off 3 (Kroenke et al., 2007). |
| How much does it get in the way? | Unless "feeling better overall" | Functional impairment (Mundt et al., 2002; NICE CG113). |
| How much time most days? | Always | Small, regular practice (Mausbach et al., 2010; Lally et al., 2010). |
| What would help most? | Always | Matching preferences reduces drop-out (Swift et al., 2018). |

**What it recommends.** The rules are open and unit-tested:

- **Gentle start:** when someone is really struggling, has just been through the safety screen, has 2–5 minutes, asks for tiny steps, or is low on energy.
- **CBT course (8 sessions):** when someone asks for structure, or has 20–30 minutes and scores at or above a screening cut-off.
- **Quick start:** otherwise. This is six levels leading into a 14- or 28-day programme.
- **Daily programme:** always offered among the alternatives.

Support alongside is suggested when the PHQ-2 or GAD-2 is 5 or more, or the impact is "very much".

**Why one path and not a menu.** Defaults strongly shape what people choose (Jachimowicz et al., 2019), so the default should be a carefully chosen one. Many options can make choosing harder, especially when people are unsure what they want (Chernev et al., 2015). So the result shows **one** recommended path with its reasons, and up to four alternatives behind "Show me other paths".

**Levels complete themselves.** Saving the exercise, check-in or mood log a level asks for ticks it off. A toast celebrates it, and the next level appears in the path bar. Reading levels have a "Done — next level" button. Course and programme paths follow their own progress.

## The CBT companion: answering the case against a chatbot

The first round had no chatbot, for four reasons: safety, privacy, devices and transparency. The next brief asked for a chatbot "with a local LLM and renowned CBT PDFs in it", so the companion (`#/chat`) was designed to meet each of those concerns rather than set them aside.

| Concern | How the companion handles it |
|---|---|
| **Safety.** Generative models can give wrong or unsafe advice. | Every message is checked for crisis words first, in code, before anything else. That includes messages halfway through an exercise or with the AI switched on, and the check is unit-tested. The guided exercises (thought record, worry tree, small steps, self-compassion, breathing) and all buttons are always rule-based. The AI only handles open conversation, with a short system prompt (kind, not a therapist, no medical advice, crisis instruction), and every reply is labelled as AI. |
| **Privacy.** A capable model is a large download, and anything smaller usually means sending words to a server. | Nothing is sent anywhere. Guide mode needs no download. The AI is opt-in and runs inside the browser (WebLLM on WebGPU). The model downloads once from Hugging Face, which sees an ordinary file request, never a message. Conversations stay on the device, are left out of backups and are cleared with *New chat*. PDFs are read on the device. |
| **Devices.** Browser models need WebGPU and a newer device. | Guide mode works on every device. The AI panel checks for WebGPU and explains plainly when it is missing. It offers three sizes (0.3, 1 and 2.3 GB downloads) and falls back to 32-bit shaders where 16-bit ones are not supported. |
| **Transparency.** | Guide answers come from the site's own guide or the person's library, and always show the source: a link, or the PDF name and page. The AI is given numbered notes, and the notes it uses are listed under its reply. |

**"Renowned CBT PDFs".** Copying workbooks into the site would breach their copyright. Instead, the library panel links to free workbooks from respected publishers: the Centre for Clinical Interventions (8 named workbooks), NHS inform (4 guides), CNTW, Every Mind Matters, Get Self Help, Living Life to the Full and Anxiety Canada. People download a PDF from the publisher and add it to their own library, where pdf.js reads the text on the device. The companion can then answer from it and cite the page.

**What the companion can do in guide mode:**
- **Thought record.** Situation, thought, feelings with ratings, evidence for and against, a balanced thought with an example from the matching thinking trap, then a re-rating. It ends with a summary card that saves a real thought record, so it shows up in progress reports.
- **Worry tree.** Can I do something about this? It either makes a plan or suggests letting the worry go, with worry time.
- **Small steps** (behavioural activation), matched to energy level.
- **Self-compassion.** What would you say to a friend?
- **Spotting thinking traps.** It names the trap in what someone writes and shows an everyday example card that flips to a kinder reply.
- **Lines to say to yourself**, including lines for any named trap.
- **A breathing pacer.**
- **Answers to questions** from 131 passages of the site's guide, plus the person's library.

## Round 2 re-audit: colour, motion, self-talk, thinking traps and the companion

The second brief asked for animation and movement that "make the website look cool", for everything to be colourful and happy, for a chatbot, for many self-talk lines for every topic and section, and for many cognitive-distortion examples. It also asked for the UI to be audited again.

**What was added:**
- **A colourful motion layer.**
  - Bright, happy colour tokens that pass AA in light and dark.
  - Gradient buttons and animated hero art.
  - Scroll reveals, flip cards, confetti for milestones and smooth view transitions.
  - *Settings → Motion* offers Auto, Lively or Calm, and `prefers-reduced-motion` always wins.
- **772 self-talk lines** (`#/lines`), on every topic, exercise and page.
- **14 thinking traps with 168 examples** (`#/traps`).
- **The CBT companion** (`#/chat`), opened from any page by a floating *Talk it through* button.

**Findings and fixes in this round:**

| # | Finding | Severity | Fix |
|---|---|---|---|
| 1 | Toggle chips rendered `aria-pressed=""`, because the HTML helper drops boolean values. Screen readers announced no state. | High | All state attributes now render `"true"` or `"false"`, and a test guards this. |
| 2 | Leaving the Progress page while a report was being generated threw `Cannot set properties of null`. | Medium | Each report run checks that it is still current and that the page is still open before writing. |
| 3 | First automated pass: 322 contrast failures on 14 pages. | — | All were text measured mid-animation (for example, a chip at 1.67:1 while fading in). With reduced motion, and again with full motion after animations settle, there are **0**. Static colours all pass. |
| 4 | The floating chat button sat outside any landmark (axe `region`, on every page). | Moderate | It now sits in its own small `aside` landmark labelled "CBT companion". |
| 5 | The chat box grew to three lines on small phones, because Chrome counts the placeholder in `scrollHeight`. The safety note also wrapped badly at 320 px. | Low | An empty box resets to one line, the placeholder is shorter, and the note flows as normal text. |
| 6 | `store.count()` could run before the database opened, logging a warning on start-up. | Low | It returns 0 until the store is ready. |
| 7 | The thought-trap detector put "I'll never get this job" under over-generalising rather than fortune telling, and read "so I must be stupid" as a should-statement. | Medium | Traps are ranked by how much of the thought matches, and "should" patterns need a subject. Both cases are unit-tested. |
| 8 | The "already downloaded" check looked for `ndarray-cache.json`, but WebLLM 0.2.89 renamed it `tensor-cache.json`. A downloaded model always looked missing: the panel offered the 1 GB download again, and the AI never restarted on its own. | High | The check reads the manifest and confirms every weight shard is stored, the same test WebLLM uses. It also tells a finished download from one that stopped part-way. It was checked against WebLLM's own answer on a real download, and tests now fail if WebLLM renames the file again. |
| 9 | A download that stopped part-way looked like a finished one, so the AI would restart it on the next visit without asking. Deleting a model also left its manifest behind. | Medium | A part-way download offers *Finish the download and switch on* and never resumes by itself (on mobile data, say). *Delete download* removes everything stored for that model, plus its compiled library, with no network request. Other models are untouched. |
| 10 | If the graphics chip failed mid-reply, the AI stayed switched on in settings, so a device that keeps failing would restart it on every visit. | Medium | A failure now switches the AI off, and the guide answers instead. The message says memory may be the cause and suggests the smaller size. |
| 11 | The "recommended" badge stretched across the whole model card. | Low | It sits beside the model name. |

## Round 3: light, glass and grain

The third brief was about how great UI visuals are made: **gradients** to create light and depth, **blur** to soften transitions, and **texture** to bring the visuals to life. These are simple techniques, layered thoughtfully. A second set of notes came from a UI designer's advanced tips:
- match the font to the brand;
- find the gold in the font;
- follow the logic of spacing;
- do what is hard to do in a design tool;
- borrow real-world materials;
- use "design judo": emphasise one thing by styling another.

**What changed:**
- **Light (gradients).**
  - The page has a soft sky light from the top and five faint coloured lights (sky, lavender, pink, sun, mint) behind everything.
  - The home hero has a *prism light*: four large, soft primary-colour lights, mixed the way light mixes (multiply on the light theme, screen on the dark one). They are radial gradients rather than blurred shapes, which are cheaper to draw.
  - A spectrum rim and a warm sun glow sit around the hero illustration.
  - Every card is lit from above. The shared shadow tokens add a one-pixel top sheen, a faint darker bottom edge and layered soft shadows.
- **Blur.**
  - Content comes into focus as it scrolls into view (from an 8 px blur to sharp). Pages also blur out and in as you move between them. Both happen only when motion is on.
  - **Frosted glass** is used on eight small or passing surfaces: the header, the hero's label pill, the *Just explore* button, search, dialogs, the consent banner, the phone menu and toasts. Each is built the way the designer described:
    - background blur with a little extra saturation;
    - a low-opacity fill tinted with the page colour;
    - a white top sheen with no blur, and a softer bottom sheen;
    - a convex white-to-transparent gradient.
  - Behind search, dialogs and the phone menu, the page is blurred and dimmed.
- **Texture.**
  - A fine film grain covers the page. It comes from an inline SVG noise filter, so it needs no download.
    - On the light theme the grain is tone-neutral, so it keeps the page warm instead of greying it.
    - On the dark theme it shows as faint light speckles.
  - Gradient surfaces get a soft-light grain. Their gradients don't band, and they feel printed rather than flat. These surfaces are:
    - the main buttons;
    - your own chat bubbles, and the floating chat button;
    - the path card;
    - the self-talk hero, the *Find my path* invitation and the companion's header.
- **Real-world materials.**
  - **Metal buttons.** A light-to-darker gradient in one hue, with dark text and a darker bottom edge. A tight shadow sits under the button and a larger soft one around it. A pressed button sinks into a well.
  - **Glossy main buttons.** Grain, a gloss highlight and the brand gradient, with a bright top edge and a dark bottom edge.
  - **Wells.** Text fields, drop-downs, the search box and progress bars are pressed into the page. Focus adds a ring around the well.
  - **Indented dividers.** A darker top pixel over a lighter bottom pixel, because light comes from the sky. They are used on rules, tabs, step headers and footers, the trust line, pagers, dialog footers and the header's bottom edge.
- **Design judo.** A dot grid sits under the hero and fades out towards the edges. It barely shows itself, but it makes the glass above it read as glass.
- **Type, from the designer's tips.**
  - *Font matched to the brand.* Fraunces is a warm, old-style serif with soft, slightly wonky details. It reads as trustworthy and human, and gentle rather than clinical. It is paired with the system sans for reading.
  - *The gold in the font:*
    - *Optical size.* Big headlines now use the font's display design, with finer contrast, instead of its small-text design.
    - *Real italics for accents.* These are the hero's "better,", the rotating word, quotes in line cards, and the aside on the Today page.
    - *Weights tuned to size.* 500 for display, 520 for small display and 540 for page headings.
  - *Spacing logic:*
    - Large headlines are tracked tighter (−1.8% to −2.4%) and set near 1.0 line height.
    - Small uppercase labels move to the sans, with +7.5% tracking, because uppercase reads better in a sans than in a serif.
    - Headlines wrap in balanced lines. Where the browser supports it, paragraphs avoid one-word last lines.
  - *Em dashes and italics separate information.* For example: "Thursday, December 10 — *about 10–15 minutes, one step at a time.*"

**Findings and fixes in this round:**

| # | Finding | Severity | Fix |
|---|---|---|---|
| 1 | Headings used Fraunces' small-text design at every size. The old font file had only the weight axis, fixed at the 9 pt optical size, so large headlines looked heavy and blunt. | Medium | Replaced with the full files (weight and optical size, roman and italic), with `font-optical-sizing: auto`. |
| 2 | A stray "0" showed under the filters on the self-talk page (this bug was there before this round). The count-up animation treated every `[data-count]` as a number. The bare attribute is also a hook for live text, such as the line total and the breathing pacer, so that text was overwritten with 0. | Medium | Only numeric values count up. An end-to-end check now guards the line total. |
| 3 | With no filter set, the line total read "383  lines", with a double space. | Low | Empty parts are now skipped. |
| 4 | In forced colours (Windows contrast themes), the main buttons and the chat button kept their gradients, with the text on a backplate. The cause was the grain: it is a `url()` image, so Chromium kept the whole gradient stack. Separately, and before this round, the chat button's only shape was its gradient, so in forced colours just its text showed. | Medium | In forced colours, gradient surfaces drop their images and use system colours. The chat button and your own chat bubbles get a real border and fill. |

**Guard rails:**

| Setting | What happens |
|---|---|
| No backdrop blur in the browser | Glass surfaces become solid. |
| `prefers-reduced-transparency` | Glass becomes solid, and the blurred backdrops become a plain dim. |
| `prefers-contrast: more` | Glass becomes solid, with stronger borders. Grain, the dot grid, the hero lights and the illustration glows are off. |
| Forced colours | Decoration is off and system colours take over (see finding 4). |
| Reduced motion | No blur transitions, like all other motion. |
| Print | Decoration and shadows are dropped. |

**Cost:**
- The grain and lights add no requests: the grain is inline SVG, and the lights are CSS gradients.
- The hero lights float by moving only, with no per-frame blur.
- The fonts grow from 36 KB to 66 KB for the roman, which is preloaded. The italic adds 80 KB and is only fetched on pages that use serif italics (the home page does).

## Round 4: two-minute reads and exercises

The brief was 75 two-minute reads and 75 two-minute exercises, each with an example. The design choices:

- **Two clear libraries.** `#/reads` sits under Learn and `#/2min` under Explore. Each opens with *Today’s read* or *Today’s two minutes*, a progress count, topic chips with counts and a *Not read yet* or *Not tried yet* filter. Showing all topics at once groups the cards under topic headings, so 75 cards still have a shape.
- **A read is one idea.** Four short paragraphs at a comfortable 68-character measure, then the everyday example, *Try this* and a take-away line. Research sits in a fold at the end, so it is one click deeper, as everywhere else on the site. *Mark as read* is a deliberate tap, not a guess from scrolling.
- **The timer shows one step at a time.** The current step is shown large, with a 2:00 clock and the step list underneath. Exercises with a breathing step keep the breathing circle on screen from the start, so nothing jumps when breathing begins. On a phone, Start brings the clock into view. Focus moves to Pause, and then to *How do you feel now?* at the end. Each step change is announced to screen readers, and the ticking clock is not.
- **Kind endings.** *Worse* is a valid answer: it saves, thanks the person, and offers quick tools, the companion and help, without confetti.
- **Ads.** The timer pages are ad-free. Reads carry one in-article slot, except the read about getting more help, which shows crisis lines instead.
- **Found on the way.** On phones the header’s *Get help now* button shows only its icon, and it had no accessible name. This was there from the first version. It now has one.

## Round 5: three times the thinking-trap examples

Each trap went from 12 to 36 everyday examples, 504 in all, with at least 3 from every part of life. The design choices:

- **12 at a time.** A trap shows its first 12 cards, then *Show 12 more* with a *Showing 24 of 36* count beside it, so the page does not become a wall of 36 cards. Focus moves to the first new card, and new cards follow *Show all balanced thoughts* if it is on. Choosing a part of life shows all of its cards (3 or 4), and choosing another trap starts again at 12.
- **A fair quiz.** *Spot the trap* never offers a near-twin as a wrong answer, but 23 older thoughts also contained the tell-tale words of an unrelated trap (for example “everyone” or “ruined”), so a “wrong” answer could also be right. Those 23 were reworded, and a unit test now checks all 504.
- **Cost.** The trap data grows by 23 KB gzipped. Time to a ready page is unchanged (215 ms median); the search index, built after the page is ready, takes about 12 ms longer.

## Round 6: the companion's face, quicker AI replies and freeing space

Three requests: a clear way to free the gigabyte a model takes, faster and better on-device replies, and an animated face for the AI that talks, thinks, cheers and shows healthy expressions.

- **Free up space, in plain sight.** The AI panel now has *Space on this device*: each downloaded model, and any download that stopped part-way, with its real size and a red *Free up 1.0 GB* button; *Delete all AI files* when there is more than one. A confirm dialog says how much will be freed and whether the AI will switch off, and a message afterwards says how much was freed. Sizes come from WebLLM's own manifest, so no gigabyte has to be read to measure it, and the list shows even on browsers that can't run the AI (space still needs freeing there). Settings shows the same total under *Your data on this device* with its own button. Sizes from 1,000 MB up read in GB, so a model never shows as “1020.4 MB”.
- **Quicker replies.** Before, every reply re-read the whole prompt, because the site's notes sat in the system prompt (different every time) and the history window slid on by a message each turn. Now the system prompt never changes, notes travel inside the new message (and are stored with it), the model's replies are sent back exactly as it holds them, and the history window starts on one of the person's messages and moves a whole page at a time. WebLLM can then keep its memory (KV cache) and only read the new message: in a simulated 60-message chat the model read about three quarters less before each reply (about 1,900 characters instead of 8,000). Small talk ("thanks", "ok") gets no notes, and statements only get strongly matching ones. Each size has its own reply length and sampling settings, a reply cut off by the length limit now ends at its last full sentence or finished list item, and the panel says how fast the last reply came ("started after 0.8 s, about 18 words a second"), suggesting the smaller size when replies are slow. If a long chat, or text in a language that takes more tokens per character, is too long for the model's 4,096-token window, the companion sends it again with less of the chat instead of switching the AI off.
- **A face with healthy expressions.** An original character, a periwinkle rounded face with a two-leaf sprout, drawn in about 2.3 KB of inline SVG. One drawing holds every expression and CSS picks the parts: *idle* (smile, blink, sprout sways), *listen* while you type (wider eyes, brows up), *think* (looks up, thought dots), *talk* (the mouth moves as each piece of the reply arrives, and goes back to thinking if the words pause), *cheer* (happy eyes, a hop and sparkles, for a finished thought record or good news you share), *care* (soft eyes, kind brows, a head tilt and a small heart, when something is hard), *calm* (eyes closed, breathing in for 4 seconds and out for 6 with the pacer) and *steady* (calm and still, no bouncing, with crisis help). The faces model healthy responses rather than mirroring distress: never a sad or alarmed face, and a cheer only for news the person reports about themselves (“What helps…?” or “I don't feel better” don't count).
- **Where it moves.** Only the face in the chat header moves. The faces beside messages stay still, the floating button's face stays still (the button already bobs) and hops once when pointed at, and with *Calm* or reduced motion every face holds its pose. The face is decoration, hidden from screen readers; in forced colours it is drawn in the system's text colours.

## Round 7: saving the chat as a PDF

The request: a save feature for the companion that keeps the chat as a PDF, with a good UI.

- **One button, one short dialog.** *Save as PDF* sits beside *New chat* in the chat's header. It opens a dialog with:
  - a small paper sheet that shows what the file will look like;
  - a *Title*, filled in as "My CBT companion chat";
  - an option to keep the notes and sources the companion used, shown only when there are some;
  - a reminder that the file holds what you wrote.

  Focus starts in the title, Enter saves, and Cancel or Escape puts focus back on the button. *Save PDF* makes the file and saves it to your downloads, for example `my-cbt-companion-chat-2026-12-16.pdf`. A message gives the file name and the number of pages, and the face cheers. If you haven't said anything yet, a gentle note says there is nothing to save instead of making an empty file.
- **No print dialog, and nothing uploaded.** Printing the page was ruled out: browsers add their own headers and footers, the result follows the screen layout rather than a document, and people would have to find "Save as PDF" in a print menu. Instead a small PDF writer in the site's own code makes the file on the device. It is about 20 KB compressed and loads only when you save.
- **It looks like the chat.** The pages are A4.
  - The header band uses the site's teal-to-violet gradient and shows the companion's face, the title, when the chat was saved and how many messages it has.
  - Your messages sit on the right in the same gradient as on screen. The companion's replies sit on the left, each with its face in the mood it had. The face is drawn from the same shapes as the face on the page, now shared in `lib/face.js`. AI replies carry a small badge.
  - Each message has its time above it, and each new day has a divider.
  - The thought record summary, thinking traps, worked examples, self-talk lines, breathing and crisis help appear as full cards in their on-screen colours. Reply buttons are left out.
  - Links in the file open the site's pages: crisis lines, sources and the breathing pacer.
  - Every page has a footer with the title and *Page 2 of 5*. The file ends with a short note on what it is (a private copy; a self-help guide, not a therapist) and where to get help now.
- **Text that stays text.** The words are real text in the standard Helvetica fonts, laid out with their real glyph widths. Lines wrap exactly, and the text can be searched and copied. Those fonts can't show emoji or other scripts (Arabic, Cyrillic or Japanese, for example), so that text is drawn on a canvas at three times the size and placed as images, and nothing is lost.
- **Page breaks.** A message splits between pages only between lines. Small cards and headings stay whole, and no page starts or ends with a single stray line of a message. A line that introduces what follows ("An everyday example of the same trap:", "Try this:") always starts on the same page as the card or list it introduces.
- **Size and speed.** A short chat makes one page of about 5 KB, and a six-page chat with every kind of card makes about 24 KB. A 162-message chat made 15 pages and 49 KB in about 60 ms.
- **A fix found on the way.** In the chat, an AI reply whose list came after a lead-in line ("Try this:", then "- one") showed the dashes as text. One parser (`lib/aitext.js`) now formats AI replies for both the chat and the PDF, and numbered lists show as numbered lists.
- **The header on phones.** With two buttons in the header, the labels wrapped between 375 and 560 px, and *On-device AI* overlapped the buttons between 361 and 375 px. Below 560 px the labels now shorten to *PDF* and *New*. Below 370 px they become icons, with their full names kept for screen readers. The header stays on one row from 320 px up.

## Accessibility and quality results

Latest results, from the round 3 pass:

| Check | Result |
|---|---|
| axe-core (WCAG 2.0/2.1/2.2 A and AA, plus best practice) | **0 violations** on 40 key routes in light and dark, including `#/chat`, `#/traps` and `#/lines`. Also 0 on 9 routes with full motion (glass, grain and blur reveals all on) after animations settle, and 0 on the companion's AI mode (starting up, a reply with its sources open, and after a GPU failure) with a stand-in engine. |
| Round 4 (two-minute pages) | **0 axe violations** on the reads and exercise lists, three reads, two timers (idle, running and finished), Today, Learn, an area page, Explore, Toolbox, Progress, Journal and search, in light and dark at 1280 px and 390 px (64 scans). **0 overflow** across 326 renders of every new page at 320 px and 375 px. |
| Round 5 (thinking traps) | **0 axe violations** on `#/traps` with 12 cards and with all 36 turned over, in light and dark at 1280 px and 390 px. **0 overflow** with every trap fully expanded at 320 px and 375 px. |
| Round 6 (face, speed, space) | **0 axe violations** on the floating button, the companion (faces in several moods, the space list), Settings (the AI files row, and with the delete dialog open) in light and dark at 1280 px and 390 px, and on AI mode with the speed line (20 scans). **0 overflow** on the companion, Settings and a content page at 320 px and 375 px. 128/128 unit tests and 100/100 end-to-end checks, including each face change, the model carrying on from its memory, the speed line and the slow-reply hint, and freeing a model from the companion and from Settings. |
| Round 7 (save as PDF) | **0 axe violations** on the companion with the Save-as-PDF dialog open, in light and dark at 1280, 390, 375 and 320 px (6 scans). **0 overflow** of the page or the dialog at those widths, and the header stays one row from 320 px to 980 px. Every test file passed pypdf's strict reader and poppler (`pdfinfo`, `pdftotext` and rendering), and pdf.js read back the file the end-to-end test downloads. 143/143 unit tests (15 new: the writer's structure and encoding, wrapping, the AI-text parser, whole chats read back, page breaks that keep each introducing line with what it introduces, the crisis text matching the site, and the face in every mood) and 106/106 end-to-end checks (6 new). |
| Horizontal overflow | **0** across 248 page renders: every page, area, exercise, check-in, trap and programme, at 320 px (light) and 375 px (dark). |
| Internal links | 0 broken |
| Unit tests | **112 pass**, including 16 for the companion: crisis first even mid-exercise, the full thought record and its saved data, the worry tree, small steps, self-kindness, trap replies, retrieval from the guide and from a PDF, AI prompt building, routing, the AI download check and delete, and backups. |
| End-to-end flows | **68 of 68** pass. They include the thinking traps page and checker, self-talk lines (and a check that the line total keeps its number), and a full companion thought record that saves a real record, shows crisis help and answers a question with its source. They also cover AI mode with a stand-in engine in place of WebLLM: progress, a streamed reply with formatting, note numbers and sources, crisis words kept from the model, *Stop*, a graphics-chip failure falling back to the guide, and the AI staying off afterwards. |
| Companion in a real browser | Guide mode, saving, the breathing pacer, flip cards, adding a PDF and answering from it, crisis mid-flow, reload persistence and export exclusion were all checked with no console errors. This ran under the production Content-Security-Policy, at 1280, 375 and 320 px. |
| On-device AI | A real model (SmolLM2 360M, 195 MB) downloaded through the production CSP in about 6 seconds, then loaded and prepared on a software GPU in headless Chromium. Before, after and after deleting it, the download check matched WebLLM's own check. **Generating a reply could not be tested here.** In three runs, Chromium's software GPU crashed at the same point after 7 to 12 minutes without producing a word, even with a two-word prompt. AI mode itself was tested end to end with a stand-in engine (see *End-to-end flows*). Reply speed and quality still need real devices; see *Next steps*. |
| Contrast and colour modes | High contrast, reduced transparency and forced colours were each rendered in light and dark. Glass turns solid, decoration switches off, and every button and chat bubble keeps a visible edge. |
| Frosted glass | Background blur was checked in headless Chromium at 1× scale. Headless capture at 2× scale under-scales backdrop blur, on a minimal test page too, so 2× screenshots of the header are not representative. |
| Motion | Under `prefers-reduced-motion` or *Calm*, all entrance animations, flip animations, confetti and the button bob are off. The breathing pacer keeps its timing and words but does not grow and shrink. |

## Design system summary

- **Colour.**
  - Light theme: warm neutrals (`#f7f5f1` background, white surfaces) and deep teal primary `#23676f`.
  - Dark theme: near-black `#0f1312` and teal `#6cbcb8`.
  - A terracotta accent, used sparingly.
  - Round 2 adds a happy palette — sky, mint, sun, coral, pink and lavender — for tints, gradients, chips, cards and illustrations, each with a soft background and an "ink" text colour for light and dark.
  - All text meets AA contrast.
- **Type.**
  - Reading text uses the system sans, at 16 px with 1.65 line height.
  - Headings and italic accents use **Fraunces**, self-hosted under SIL OFL 1.1. It is variable in weight and optical size, with a roman (66 KB) and an italic (80 KB).
  - Big headlines are tracked tighter. Small uppercase labels use the sans, with wide tracking.
- **Light and materials.**
  - Light comes from above: sheened cards, metal buttons, glossy main buttons, wells for inputs, and indented dividers.
  - Glass is used only on small or passing surfaces.
  - Fine grain covers the page and the gradient surfaces.
- **Shape.** 18 / 12 / 8 px corner radii, soft layered shadows, 44 px or larger touch targets.
- **Hierarchy.** One primary button per screen where possible. Secondary actions are *soft* or *ghost*. Optional content goes in folds.

## Next steps

- **Test with real people.** Five to eight people, including some with low mood or anxiety, should try the first five minutes (home → Find my path → level 1). Measure time to first completed level and where they hesitate.
- **Clinical review.** Have a clinician review the path rules and the gentle path, using the existing [clinical review kit](CLINICAL-REVIEW.md).
- **Try the on-device AI on real devices.** Test it on a mid-range laptop, an Android phone and an iPhone with WebGPU. Measure download and first-reply times, and read 50 replies against the system prompt's rules (kind, short, no medical advice, crisis instruction).
- **Open saved chats in more PDF readers.** Saved files were checked here with pypdf, poppler and pdf.js. Open one, including a chat with emoji, in Adobe Acrobat, Apple Preview (macOS and iOS), the built-in viewers in Chrome and Edge, and an Android viewer. The file is not a tagged PDF (it has no structure tree for screen readers), so for now the chat page is the accessible version. Tagging would be the next step.
- **Clinical review of the companion.** Ask a clinician to review the guided scripts and the AI system prompt with the [clinical review kit](CLINICAL-REVIEW.md), before promoting the companion widely.
