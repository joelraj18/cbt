# UI audit and calm redesign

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

## Why there is no chatbot or large language model

The brief suggested "some local LLM" to ask questions. A model would add cost and risk without making the paths better, so the conversation is built from validated questions plus on-device word matching:

1. **Safety.** Generative models can give wrong or unsafe advice, and people in crisis are exactly who this app must not fail. Crisis handling here is deterministic, tested, and the same every time.
2. **Privacy.** A capable on-device model is a download of roughly 1–4 GB, and anything smaller usually means sending your words to a server. This approach sends nothing and stores none of your words.
3. **Works for everyone.** Browser-based models need WebGPU and a fairly new device, which would leave out people on older or low-end phones.
4. **Transparency.** Every recommendation shows its reasons and the studies behind them. Free text shows the words it noticed, and the user can correct the topics.

An optional on-device model could be added later as an enhancement. It would rephrase questions or ask a follow-up, behind the same deterministic safety layer, and the app would work fully without it.

## Accessibility and quality results

| Check | Result |
|---|---|
| axe-core (WCAG 2.0/2.1/2.2 A and AA, plus best practice) | **0 violations** on 43 key routes in light and dark, and on 60 Find-my-path screens and path states |
| Horizontal overflow | **0** across 231 routes at 320 px and at 375 px |
| Smoke test | 303 routes, 0 errors |
| Unit tests | 79 pass (13 new for paths, 1 new for backups) |
| End-to-end flows | 50 of 50 pass, including the full path journey (questions → accept → level 1 page → done → check-in completes level 2) |
| Offline | Find my path, paths, Explore and the display font all work offline (84 files precached) |
| Motion | All entrance animations are switched off under `prefers-reduced-motion` |

## Design system summary

- **Colour.**
  - Light theme: warm neutrals (`#f7f5f1` background, white surfaces) and deep teal primary `#23676f`.
  - Dark theme: near-black `#0f1312` and teal `#6cbcb8`.
  - A terracotta accent, used sparingly.
  - All text meets AA contrast.
- **Type.** System sans for reading, at 16 px with 1.65 line height. **Fraunces** (variable, self-hosted, 36 KB, SIL OFL 1.1) for page and section headings only.
- **Shape.** 18 / 12 / 8 px corner radii, soft layered shadows, 44 px or larger touch targets.
- **Hierarchy.** One primary button per screen where possible. Secondary actions are *soft* or *ghost*. Optional content goes in folds.

## Next steps

- **Test with real people.** Five to eight people, including some with low mood or anxiety, should try the first five minutes (home → Find my path → level 1). Measure time to first completed level and where they hesitate.
- **Clinical review.** Have a clinician review the path rules and the gentle path, using the existing [clinical review kit](CLINICAL-REVIEW.md).
- **Optional on-device model.** Consider it only after the above, and only behind the deterministic safety layer.
