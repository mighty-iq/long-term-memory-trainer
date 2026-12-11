# R6 - UX structure for Machi v1.1 (rules, audit, new information architecture)

Written 2026-12-10 by research agent r6. Extends R5 (app patterns, gamification) without repeating it. Visuals ("gamey feel") are out of scope here except where structure decides them.

## 0. Recommendation (read this first)

1. Add a persistent bottom tab bar with four labelled destinations: **Today, Town, Play, You** (side rail on wide screens). Today replaces the long Home page. Hide the bar only during a session, placement and the Cup (modal-like flows, which Apple's guidance allows).
2. Make Today a short screen with one primary action. Everything that now competes under the Start button (Weekly Cup, Meters chips, Plant cues, Moments, pop log, Welcome back text) becomes a single "Try today" list of at most three small cards, with the Cup first on the day it is available.
3. Give the session a visible goal: a progress bar that fills towards the planned minutes, plus a "Session complete" screen whose primary button is above the fold.
4. Rewrite copy to a stated voice: second person, short sentences, no engine words ("stake score", "lookalike" as a noun, "organic" without a gloss on first use, "tier", "CV", "surveyed"). Ban list in section 3.5.
5. Do the cheap fixes the v1 fresh-player runs found and the fresh audit confirms: "I don't know" on every forced-choice item (community request), captions on scored audio items, stale feedback line, progress counts in Drift, one primary button per screen.

Evidence is of two kinds: published rules (section 1, with how much I read) and what I saw in the app (section 2). My own reasoning is marked "(my reasoning)".

## 1. Rules that change a design decision

Read status: F = fetched page text via WebFetch (a model-written summary of the page, not raw text); S = search listing only (title, not opened); K = from my own knowledge, not opened in this task.

| Rule | What it says | Decision it drives in Machi | Source, read status |
|---|---|---|---|
| Nielsen heuristics 1-10 | Visibility of status; match real world; user control; consistency; error prevention; recognition over recall; flexibility; minimalist design; clear errors; help | 1: progress and goal on every screen. 2: remove engine words. 3: every flow has an exit and "I don't know". 6: show options, do not ask players to remember where a feature lives. 8: shrink Home. | https://www.nngroup.com/articles/ten-usability-heuristics/ (F) |
| Hick's law | More and more complex choices slow decisions | Today shows one primary action; Play lists exercises grouped, not as seven equal buttons | https://lawsofux.com/ (F, one-line definitions) |
| Fitts's law | Closer, larger targets are faster | Primary action large and in the lower half of the phone; tab bar targets large | same (F) |
| Jakob's law | Users expect your app to work like the ones they know | Bottom tabs on phones, a first-screen "Start", a progress bar in sessions: conventional patterns | same (F) |
| Miller's law (chunking) | About 7 +/- 2 items in working memory | Cap Today at one primary plus three cards; group the 14-district town legend into one line; results show at most 3 headline numbers. Note: treat the number as a rough cap, not a rule (my reasoning). | same (F) |
| Tesler's law | Complexity can be moved, not removed | Machi's science is complex; move it behind "Why?" disclosures and the You tab, do not delete it | same (F) |
| Doherty threshold | Respond within ~400 ms | Every tap shows a response within 0.4 s (check clip loading on first audio play; test build is 29.5 MB) (my reasoning for the check) | same (F) |
| Peak-end rule | Experiences are judged by the peak and the end | Session end screen is the "end": one celebration, one clear next step. Do not end on a wall of "What changed" jargon | same (F) |
| Von Restorff | The distinct item is remembered | One filled primary button per screen; all else outlined or text. Today the Free play screen has seven filled red buttons | same (F) |
| Zeigarnik | Unfinished tasks are remembered | A visible "n of 6 steps" on a session pulls players to finish without any streak. Safe: it concerns this session only, nothing punishes a missed day | same (F) |
| Goal-gradient | Motivation rises near the goal | Fill-up bar for the session and for each district's next floor | same (F) |
| Serial position | First and last items are remembered | Put Start first and the Cup second on Today; put the share action last on results | same (F) |
| Aesthetic-usability | Attractive designs feel easier | Supports the gamey visual pass; does not replace the structure fixes | same (F) |
| Proximity, common region | Near or boxed items read as a group | Cards with one heading each; remove stray one-line notes between cards | same (F) |
| Progressive disclosure | Show core options first, move specialised ones to a second level; max two levels; label the way in clearly | "All readouts", mode details, retention, experiments, exam, backup go under You > "Training settings" and "Advanced" | https://www.nngroup.com/articles/progressive-disclosure/ (F) |
| Tab bars | Few top-level destinations; labelled; visible across sections; do not disable or hide tabs; tabs are navigation, not actions; avoid overflow "More" | Four tabs; locked content shows an empty state that explains why (not a disabled tab) | Apple HIG, https://developer.apple.com/design/human-interface-guidelines/tab-bars (F; markdown page, full text returned) |
| Bottom navigation | At most five destinations; labels with icons; same place everywhere; 48 px targets; keep tabs and show empty state | Same | https://www.smashingmagazine.com/2016/11/the-golden-rules-of-mobile-navigation-design/ (F; secondary source for Material guidance) |
| Material 3 navigation bar | Official Material page | Not opened: the page needs JavaScript and both fetches failed. Claim "3 to 5 destinations" is taken from the Smashing summary above and from Apple's text, not from Material itself | https://m3.material.io/components/navigation-bar/guidelines (not opened) |
| Hidden navigation | Menus that hide navigation reduce discoverability; bars suit apps with a few core sections | No hamburger. Secondary links (Sources, Discord) live in You | https://www.nngroup.com/articles/mobile-navigation-patterns/ (F) |
| Thumb reach | In one sample 49 % of touchers held the phone in one hand; the author later says people prefer the centre of the screen and the corner-zone maps were coarse; do not design for the right thumb only | Frequent actions bottom-centre or centre; nothing important in the top-left only; back arrow top-left is acceptable but Pause/End should also be reachable low. Sample was 1,333 observations in public, not a population estimate | https://uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php (F) |
| WCAG 2.2 SC 2.5.8 Target Size (Minimum) | Pointer targets at least 24x24 CSS px, with spacing and inline-text exceptions | Machi's `--tap` tokens already exceed this; keep tab bar items at 48 px or more. Audit found small text links in the Home footer (to verify) | https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html (F) |
| WCAG 2.2 SC 2.4.11 Focus Not Obscured (Minimum) | A focused element must not be completely hidden by author content | A fixed tab bar and the caption box must not cover the focused control. Today the caption box and the Chimera toast overlap content (fp-c) | https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html (F) |
| WCAG motion | Reduced motion respected | Already present in base.css (prefers-reduced-motion). Keep for new "juice" | in-repo check |
| Game player experience | Ferrara's five planes: motivation, meaningful choices, balance, usability (understand why you won or lost, what you can do, what you work toward), aesthetics | Usability plane = the audit's missing session goal and plain feedback. Hodent's "usability and engage-ability" is the same idea | https://uxmag.com/articles/the-elements-of-player-experience (F; about Ferrara, not Hodent) |
| Hodent, "The Gamer's Brain" (usability + engage-ability, signs and feedback, onboarding) | Not opened. Search returned only listings | I use her ideas only through the Ferrara paraphrase above and my reasoning; do not cite her numbers | search listing (S) |
| Onboarding: learn by doing, delay sign-ups and settings; plain language (plainlanguage.gov); Gestalt overview | Not opened in this task | Treated as my reasoning: v1 already does learn-by-doing; the audit supports "delay settings" (placement asks 3 questions, fine) | K |

Caveat on all of these: they are design heuristics, not training-outcome evidence. They justify clarity and navigation; they do not show that a given layout raises retention.

## 2. Audit

Method: built `dist/machi.html`, ran the fresh-player driver at 390x844 (fresh start: welcome, Home, placement, first kana; veteran 300 words: Home top and bottom, Free play, Settings, Meters) and 1366x768 (veteran Home). Screenshots in `tmp/r6-shots/` (not committed). Also read the v1 fresh-player notes `tmp/notes/fp-a.md`, `fp-b.md`, `fp-c.md`; `tmp/notes/fp-d.md` and `ux.md` were skimmed (ux.md lists 14 fixes done in v1). Items marked (v1 note) come from those notes and I did not re-reproduce them; items marked (seen) I saw in this audit.

| # | Screen | Problem | Rule broken | Fix |
|---|---|---|---|---|
| 1 | Home, veteran, phone (seen) | Start is on top, but below it sit Welcome back, Cup (a 60-word paragraph), Meters chips, Plant cues, Moments, pop log, town, 4 readouts, All readouts: about 4 screens of scroll, five red/outlined buttons competing | Hick, minimalist design, von Restorff, Miller | Today: one primary, up to three "Try today" cards, one-line status; town moves to the Town tab |
| 2 | Home, desktop (seen) | Start session sits below the readouts and below the fold at 1366x768 (townhall on the left, readouts first on the right) | Fitts, serial position | Start first in reading order in both layouts |
| 3 | Home, first launch (seen) | Town is 14 dashed empty boxes with a tooltip "Your town starts with your first session" overlapping the grid; legend lists 5 symbols for things that do not exist yet | Visibility, minimalist design, recognition | Before the first session show a single illustrated card ("Your town grows as you learn") and hide the legend until the first building exists |
| 4 | Home navigation (seen) | Free play, Settings, Sources, Discord are small text links in the footer, below the fold on a veteran Home; fp-b and fp-c both could not find Free play without scrolling | Recognition over recall, discoverability (NN/g), Fitts | Persistent tab bar (section 3) |
| 5 | Free play (seen) | Seven equal filled red "Play" buttons; no grouping; blurbs mix jargon ("Wayfinding", "Twins", "Flow", "Drift") | von Restorff, Hick, match real world | Group by what it trains with plain names; one outline button per row, filled only for the recommended one |
| 6 | Meters (seen) | Opens with a 90-word paragraph about intervals and 93 %/98 %; three "Unclear" pills on day one read as broken (fp-c) | Visibility, plain language, Miller | Lead with "Not enough data yet: n more sessions" plus a progress bar; put the method under "How this works" |
| 7 | Settings (seen) | One long page: 5 modes with prose, session length, retention, theme, romaji, experiments, playtest, backup, reset. Mode descriptions mention "6-17 % of new words a month later" | Progressive disclosure, minimalist design | You > "Training" shows session length and mode name with a short line; details one tap deeper |
| 8 | Session screen (seen) | Only a count "0 answers"; no target, no minutes left, no progress bar toward the planned session. Drift ran 23 items with no end (v1 note fp-c) | Visibility of status, goal-gradient, Zeigarnik | Segment bar "1 of 6 steps" plus minutes; each exercise states its length in its intro |
| 9 | Session, primary action position (seen) | Primary buttons ("Said it") sit mid-screen under a block of empty space; content is top-heavy | Fitts, thumb reach (centre preferred) | Keep primary action in the lower-centre band; do not rely on corner reach |
| 10 | Placement and first scored items (v1 note fp-a) | First scored kana sound question had no caption, so a beginner could only guess; same in Ear practice (fp-b) | Match system to real world, error prevention, help | Captions or a "show the sound" fallback on scored audio items; first scored item preceded by a heard-and-seen practice |
| 11 | Every forced-choice item (v1 note fp-a plus community request) | No "I don't know" option; guessing pollutes the memory record | Error prevention, user control | Add a neutral "I don't know" (counts as a miss for scheduling, shows the answer, no penalty tone) on kana reading and every multiple-choice item |
| 12 | Feedback line (v1 notes fp-a) | Previous verdict ("Right. う") stays visible on later items | Visibility of status | Clear the line on item change (v1 `ux.md` says fixed for some paths; verify on kana) |
| 13 | Practice and explainer screens (v1 notes fp-a, fp-b) | Explainers for Twins and Stakes are dense, with score tables (0.75/0.91/0.99); "lookalike" means a learned pair, not visual likeness; "Enter it once yourself" is a tap | Plain language, match real world | Show first, tell in one sentence; rename to "Similar pair"; "Now you pick it again" |
| 14 | Results (v1 note fp-a, code read) | Cards say "New / Newly secured / Answers / Active time", then "What changed" with engine lines (plain.js translates some); "Back to the town" button is below the fold; ended-early sessions say little (fp-c: 46 check answers shown as 2) | Peak-end, minimalist, visibility | Three headline numbers, one "next step" button pinned low, details under "See details"; explain why an unfinished memory check is not counted |
| 15 | Stakes (v1 note fp-a) | Confidence buttons appear only after the answer, with no earlier cue | Visibility, signifiers | Show "then say how sure you are" in the prompt, or put the confidence row in place disabled until answered |
| 16 | Cues / Moments / pop log (v1 note fp-c; code read) | Pop-log button is disabled until a chip is chosen with no reason; "Japanese welcome" placeholder; "kept back as a baseline" tag unexplained; Moments intro dense | Error prevention, plain language | Enable and label "Log a pop-up word"; one-sentence why; rephrase |
| 17 | Overlays (v1 note fp-c) | Chimera toast and the caption box overlap content/controls | WCAG 2.4.11, Gestalt | Reserve a bottom safe zone; toast sits above the tab bar and never over a control |
| 18 | Welcome dialog (seen) | Good: one screen, one primary, Discord link secondary. The tagline and welcome both repeat "memories that come back by themselves" | Consistency, minimalist | Keep; shorten the line once |
| 19 | Terms (seen across screens) | "organic", "deep recalls", "secured", "surveyed", "tier", "stake score", "tide line" appear unglossed | Match real world | Glossary rule in 3.5; first use gets a one-line gloss and a "What is this?" link |
| 20 | Cup (seen on Home, v1 notes) | Presented as a paragraph; unclear what it asks of me or why | Visibility, Hick | Card: title, "6 min", one-line promise, one button |

## 3. Proposed information architecture (v1.1)

### 3.1 Navigation model
Bottom tab bar on phones (four tabs, icon + one-word label, 48 px or taller, always in the same place), left rail at 900 px and wider. Hidden inside a session, placement and the Cup. A tab never disables: empty states explain.

| Tab | Purpose | Contents |
|---|---|---|
| **Today** | What to do now | Greeting line (one sentence), the one primary button (Start session, with minutes), "Try today" cards (max 3: Cup when live, Plant/Notice a moment, Log a pop-up word), "Continue session" card when interrupted |
| **Town** | Where I stand | The town; four headline numbers (met, secured, organic, deep recalls); Meters (near/mid/far) as a summary strip that opens the detail; milestones; personal bests; share card |
| **Play** | Choose an exercise | Recommended-now row; exercises grouped by what they train (Words and kana, Sounds, Reading and stories, Lookalikes and speed, Real-world recall) each with plain name and one line; the Cup |
| **You** | Settings and community | Training (mode, minutes), Look, Sound and captions, Backup and import, Experiments, Moments/cues archive, Pooling, Sources and licences, Chimera Discord (permanent link), version |

Four tabs rather than five: Cup is a card in Today and Play, not a tab, because it is weekly and a tab that is mostly empty breaks the "do not hide or disable" rule (Apple HIG).

### 3.2 Screen inventory: what moves where
- Home -> split into Today (act) and Town (view). The `home.js` readouts and town move to Town; `M.app.home.panel` registrations from other modules (Cup, cues, moments, pop log, welcome back) render as cards on Today with an `order` and a cap of three.
- Free play -> Play tab (same screen code, regrouped).
- Settings, Sources, Pooling -> You tab sections; existing screens become sub-pages, one level deep (progressive disclosure: two levels at most).
- Meters stays a detail page reached from Town; its explainer paragraph moves under "How this works".
- Session, placement, results unchanged in routing; results gets a pinned primary button.
- Router: `HASH` gains `today`, `town`, `play`, `you`; keep `home` as an alias of `today` so old saves and links work (my reasoning; check `router.js` guarded mirror).

### 3.3 Main flows
1. **First launch -> first session -> results -> Today.** Welcome dialog (one tap) -> Today with one card and "Start" -> 3 placement taps -> straight into teaching (no test first) -> a progress bar from the first item -> results: "9 new words met" headline, one next step -> Today showing "Tomorrow: your first review, about 5 minutes". Tabs appear after the first results so day-one has no navigation to learn.
2. **Daily return.** Open on Today. Greeting plus one button. The Cup and cue cards sit below; nothing nags and no streak is shown.
3. **Find a specific exercise.** Play tab, grouped list, reachable from any screen in one tap (tab bar). Search is not needed for 7 exercises.
4. **Check progress.** Town tab: town and four numbers; tap a district for its sheet; tap the meter strip for Meters.
5. **Share.** Share card is offered at results high points and lives in Town (permanent). Share text keeps the Chimera link (fixed rule).

### 3.4 What goes behind progressive disclosure
All readouts; mode details and costs; retention target and projected minutes; experiments; Exam set-up; playtest; pooled export; per-district building detail; meter method and "what goes into it"; engine-change lines in results ("See details"). Each is labelled with what it holds (NN/g: make the way in obvious), at most two levels deep.

### 3.5 Copy rules
- Voice: second person, calm, curious, active verbs; one idea per sentence; no hedging stack (matches the standing "confident, curious" voice).
- Length: button 1-3 words; heading up to 6 words; helper line up to 20 words; explainer step up to 2 sentences; show an example before the rule.
- Say what happens next on every button that starts something ("Start, 10 min").
- Errors and misses: say what the answer was, then what to do ("It was あ. Try it once more."), never "Not this time" alone.
- Avoid (use instead): lookalike as noun -> similar pair; stake score -> confidence score; organic memory -> memory that comes back by itself (short form allowed after the first gloss); secured -> "kept for 3 days"; deep recall -> long-gap recall; surveyed -> visited; tier -> level; calibration -> how well your confidence matched; CV/median/interval -> removed from the main screen; "Enter it once yourself" -> "Now pick it yourself"; "Changed: ... x your median" -> "Next time: ...because ...". `src/app/plain.js` already translates some; extend it as the single place.
- Every number in text matches the code (standing rule); check the mode descriptions.

## 4. Ranked changes (impact / cost, my judgement)

| Rank | Change | Impact | Cost |
|---|---|---|---|
| 1 | Persistent bottom tab bar + Today/Town/Play/You split (3.1-3.2) | High | Medium (router, home split, CSS; screens reused) |
| 2 | Session progress bar / "step n of m" with minutes, on every exercise | High | Low-medium (runner already knows the plan) |
| 3 | "I don't know" on kana reading and all forced-choice items (community request) | High | Low per exercise, medium to test (scheduling treats it as a miss) |
| 4 | Today limited to one primary + 3 cards; Cup as a card | High | Low |
| 5 | Captions or sound fallback on scored audio items; first scored sound item guarded by practice (community feedback on the audio quality, plus fp-a, fp-b) | High | Medium; the audio quality itself is another researcher's question |
| 6 | Results: three headline numbers, pinned next-step button, "See details", reason when a check is not counted | High | Low-medium |
| 7 | Copy pass with the ban list; extend `plain.js`; glossary on first use | High | Medium (many strings) |
| 8 | Play tab regrouped by purpose; one filled button | Medium | Low |
| 9 | First-launch Town: single "grows as you learn" card, legend hidden until a building exists; tabs appear after first results | Medium | Low |
| 10 | Meters: "not enough data yet" with a progress bar, method under "How this works" | Medium | Low |
| 11 | Settings split into Training / Look / Backup / Advanced pages | Medium | Medium |
| 12 | Explainers: show first, one sentence of rule; no tables on first view (Twins, Stakes) | Medium | Medium |
| 13 | Clear stale feedback line on item change; confidence row visible in advance | Medium | Low |
| 14 | Overlay safe zone: toast above tab bar, caption box never over controls | Medium | Low |
| 15 | Pop log enabled with reason; Moments copy and tag explanation | Low-medium | Low |
| 16 | Drift and other open-ended blocks state their length and announce a change (e.g. story radio) | Medium | Low |
| 17 | Primary action in the lower-centre band on session screens | Low-medium | Low |
| 18 | Quiet success feedback within 400 ms of every tap (animation budget lives with the visual researcher) | Medium | Low-medium |

## 5. Open questions
- Does a tab bar help on desktop? I recommend a rail at 900 px and wider; untested here (my reasoning). Test with the fresh-player driver at both sizes.
- Whether tabs should appear only after the first results: no published rule found; this is my reasoning and needs a fresh-agent test (standing two-minute-start rule).
- Material 3 and Hodent primary texts were not opened (see section 1). Neither blocks any change above.
- Not re-audited this run: placement beyond the first kana, a full session segment sequence, results, Cup, cues and moments screens (read from code and v1 notes only); I did not play a full session because of the call budget.
