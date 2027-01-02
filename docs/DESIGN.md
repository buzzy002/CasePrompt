# DESIGN.md: CasePrompt

The visual identity and interface rules of the front end (`frontend/`). It describes what exists in the code today, so that a new screen looks like the others, and how the screens still to build should look.

Three sources, in this order:

1. **`docs/SPEC.md` wins over everything.** The rules quoted here (API-050 to API-057, PRIV-004, PRIV-005, ENG-063, ENG-090, ENG-091) are requirements, and the review agent checks them in the Vue code.
2. **The code comes next**: `frontend/src/style.css` and `frontend/src/components/common/`. If this file and the code disagree, the code is right and this file must be fixed.
3. **This file** comes last. The parts marked *Proposal* describe screens that do not exist yet; they are guidance, not requirements. The parts marked *Agreed*, with a step (N4, N12, N15, N16, accepted in N1, and N19), are visual changes that are not in the code yet: until that step is merged, the current look stays right.

> Status (27 December 2026): the identity is **provisional**. The shared components exist; the cases page, the games page (F5) and the reading part of the game screen (F6) use them. The rest of the game screen (F7, F8) and the other views are still to build.

## 1. The idea

A detective's case file on a desk at night.

- **The desk**: a near-black, warm page background (`bg-dark`), with a black top bar (`noir`).
- **Paper**: the content sits on cards of old, beige paper (`paper`), with a paperclip. Not white: a white sheet on the dark desk is harsh on the eyes.
- **Kraft**: the brown of a file folder, for the secondary accent. On the game screen it is a real folder, open on the desk, with the history inside.
- **The stamp**: a single red, the colour of a rubber stamp, for what is serious: errors, deletion, a lost case.
- **The typewriter**: one monospace font everywhere, Courier Prime.

The theme is dark only: there is no light theme.

## 2. Colours

Every colour comes from the Tailwind v4 theme in `frontend/src/style.css` (`@theme static`), used through Tailwind classes such as `bg-kraft` or `text-stamp`. Do not add a new hexadecimal value in a component: add a theme variable instead.

| Variable | Value | Tailwind classes | Role |
| --- | --- | --- | --- |
| `--color-bg-dark` | `#1a1613` | `bg-bg-dark` | Page background (`html`, `body`) |
| `--color-noir` | `#141414` | `bg-noir`, `text-noir` | Top bar; primary button; text on paper and on kraft; the player's messages in the history |
| `--color-noir-light` | `#332d27` | `bg-noir-light` | Hover of the primary button |
| `--color-cream` | `#f4eedb` | `text-cream`, `bg-cream` | Main text on dark backgrounds; text of the primary button and of the player's messages |
| `--color-white` | `#ffffff` | `text-white` | Text of the danger button, nothing else (section 10) |
| `--color-kraft` | `#dec594` | `bg-kraft`, `text-kraft` | Secondary accent: kraft button, navigation hover, the folder and the case's slips (section 7) |
| `--color-kraft-dark` | `#cbb384` | `bg-kraft-dark`, `border-kraft-dark` | Hover of the kraft button; fold of the folder, line of the game master, scroll bars |
| `--color-paper` | `#efe8d5` | `bg-paper` | Paper card background (`PaperCard`) |
| `--color-paper-edge` | `#d4cab4` | `border-paper-edge` | Paper card border |
| `--color-clip` | `#7d838c` | `stroke-clip` | Paperclip wire |
| `--color-clip-shine` | `#b9bec5` | `stroke-clip-shine` | Light on the paperclip |
| `--color-clip-shadow` | `rgba(0, 0, 0, 0.35)` | `var(--color-clip-shadow)` in `drop-shadow-[…]` | Shadow of the paperclip on the paper |
| `--color-stamp` | `#b93b2a` | `bg-stamp`, `text-stamp`, `border-stamp` | Danger button, focused input, errors on paper, "Lost" outcome, mark of an evidence item, line of a found result |
| `--color-stamp-dark` | `#9c2e20` | `bg-stamp-dark` | Hover of the danger button |
| `--color-stamp-light` | `#cf5a48` | `text-stamp-light` | Turn counter at 3 turns or fewer (section 7). On the desk, only in bold at `text-xl` or larger (see below) |
| `--color-won` | `#755510` | `text-won` | "Won" outcome, on paper: a dark kraft |
| `--color-mixed` | `#545b66` | `text-mixed` | "Mixed" outcome, on paper: a dark paperclip grey |

### Contrasts (computed, WCAG 2)

| Text | Background | Ratio |
| --- | --- | --- |
| `cream` | `bg-dark` / `noir` | 15.5 / 15.9 |
| `kraft` | `bg-dark` / `noir` | 10.7 / 11.0 |
| `noir` | `paper` / `cream` / `kraft` | 15.1 / 15.9 / 11.0 |
| `stamp` | `paper` / `cream` | 4.6 / 4.9 |
| `won` | `paper` / `cream` | 5.6 / 5.9 |
| `mixed` | `paper` / `cream` | 5.6 / 5.9 |
| white / `cream` | `stamp` | 5.6 / 4.9 |
| `cream` | `noir-light` | 11.7 |
| white | `stamp-dark` | 7.4 |
| `won` / `mixed` | `bg-dark` | **2.6** / **2.6** |
| `stamp-light` | `bg-dark` | **4.46** |
| `stamp` | `bg-dark` | **3.2** |

What to remember:

- **Never write `text-stamp` on a dark background** (3.2, below the 4.5 minimum). On the desk, red text uses `text-stamp-light`, only in bold at `text-xl` or larger: its 4.46 is below WCAG AA for normal text (4.5) and passes only for large text (3); or the error goes on a paper card, where `text-stamp` reaches 4.6.
- **`text-won` and `text-mixed` are for paper only** (2.6 on the desk): an outcome is always shown on a paper card.
- **The paper can hardly get darker** than `#efe8d5` without a darker red for errors: from about `#ebe4d1`, `text-stamp` falls below 4.5 on it.
- A colour is never the only signal: an error also has a text, an outcome also has its label written out.

## 3. Typography

**One family: Courier Prime** (`font-mono`, defined as `--font-mono` with `Courier, monospace` as fallbacks).

- It is served by the site itself through `@fontsource/courier-prime`, imported in `style.css`. **No request goes to Google Fonts**, so visitors' IP addresses are not sent to a third party (O7). Keep it that way: never add a `<link>` to fonts.googleapis.com.
- Loaded weights: **400, 700 and 400 italic**. Use only `font-normal`, `font-bold` and `italic`. `font-medium` or `font-semibold` would be faked by the browser.
- Sizes in use, from the Tailwind scale: `text-xs` for input labels, `text-sm` for buttons, inputs and navigation, and `text-lg` for the logo. Page titles (`h1`) are `text-2xl` bold on the desk (cases, games) and `text-xl` bold on a paper form (login, sign-up); card titles (`h2`) are `text-lg` bold. On the game screen, the case title (`h1`) stays at the default size, in bold: the history matters more there. The browser's default size applies to the body.

With a single font, the player cannot tell the authors' text from the model's text by the typeface. The difference comes from the **"AI-generated" label** on every narration (API-053, PRIV-005) and from the layout of the history (section 7).

## 4. Shapes, spacing and motion

- **Corners**: square. Buttons and cards have no rounded corners. The only round shape is the paperclip.
  - *Agreed (N16)*: the buttons get slightly rounded corners, from 2 to 4 px; N16 picks the value from screenshots, before and after. The same value goes everywhere at once: every `BaseButton`, the tabs of the admin page (top corners only), the slip of the user menu, the list of `BaseSelect` and the "Close" button of the enlarged image. What is paper or cardboard stays square: cards, sticky notes, the folder, the slips of the history, the fields, and the scene image, even if a click enlarges it.
  - *Agreed (N12)*: a second round shape, the pin of the sticky notes (section 5).
- **Inputs**: no box, only a 2 px line underneath (`border-b-2`), like a form to fill in.
- **Shadow**: only the paper card has one (`shadow-2xl`): it is a sheet of paper lying on the desk. No other element gets a shadow. The paperclip has only a thin one of its own on the sheet (`clip-shadow`), and the pin gets the same (*agreed, N12*).
- **Spacing**: the Tailwind scale. Top bar: `px-6 py-4`. Page content (`main`): `p-6`. Paper card: `p-8`, `sm:p-10`, or `p-5` when `compact` (game screen).
- **Motion**: almost none. Colour transitions of 150 ms on buttons and inputs, nothing else. No entrance animation.
  - *Agreed (N4)*: one exception, the `_` of the logo, which blinks like the cursor of a terminal (section 9): about once a second, in CSS only. It stays still, and visible, for a visitor who asked for less motion (`prefers-reduced-motion`). Nothing else blinks.
- **Scroll bars**: `kraft-dark` on a transparent track, set once in `style.css`: the default white one is glaring on the desk.
- **Blur**: only behind an enlarged image (section 7).

## 5. Components

In `frontend/src/components/common/`:

| Component | Look | When |
| --- | --- | --- |
| `BaseButton` `variant="primary"` (default) | `noir` background, `cream` text, bold | The main action of a group. One per group. |
| `BaseButton` `variant="kraft"` | `kraft` background, `noir` text | A secondary action next to a primary one |
| `BaseButton` `variant="danger"` | `stamp` background, white text | Deleting, or another action that cannot be undone |
| `BaseInput` | Bold `text-xs` label above, underlined field; the line turns `stamp` on focus | Every text field. The `<label>` is tied to the field with `useId()`. |
| `PaperCard` | Beige paper (`paper`), fine border (`paper-edge`), shadow, optional paperclip at the top right (`hasPaperclip`, on by default): its inner loop lies on the paper and its outer loop goes behind the sheet. `compact` reduces the padding | Every block of content: forms, game history, legal text, dashboard tiles |
| `ErrorCard` | A `PaperCard` without paperclip, holding the message chosen from the `code` (API-051) in bold `text-stamp`, with `role="alert"`; an optional slot for a follow-up link | Every error shown on a page: errors never go on the dark desk |

*Agreed*, still to build:

| Component | Look | When |
| --- | --- | --- |
| Pin (N12) | A round `stamp` head with a `stamp-light` highlight and the thin shadow of the paperclip, centred at the top of the note. It never touches the number or the title, even in a low window. Decoration only: `aria-hidden="true"` | On the three sticky notes of the landing page ("How it works"), and nowhere else: a paper card has its paperclip |
| Tour bubble (N15) | A small sheet of `paper` with a `paper-edge` border, `noir` text in Courier Prime and square corners, without shadow or paperclip. Its buttons are `BaseButton`s, or look the same | The guided tour of the game screen (section 7) |
| Magnifying glass (N19) | A thin line icon in `noir`, at the right end of the line. Decoration only: `aria-hidden="true"`, the whole line is the button | In the evidence file, on an item that has a description or an image, and nowhere else |

In `frontend/src/components/game/`, for the game screen only:

| Component | Look | When |
| --- | --- | --- |
| `FolderPanel` | An open `kraft` folder: a tab with a slanted edge carries the title (`h2`), an older sheet lies slightly askew under the main one, the bottom fold is `kraft-dark`. The `aside` slot puts a short text on the desk, to the right of the tab | Around the history |
| `SceneImage` | The scene image with an "Enlarge" tag in its corner; a click shows it whole, over the blurred page | In the scene card, and for the image of an item (*agreed, N19*) |

Rules for using them:

- **`BaseInput` goes on paper.** Its label is `noir`, so it is unreadable on the dark desk (1.1:1). Put forms inside a `PaperCard`.
- **Lengths are counted in code points** (section 0, API-057), never with the native `minlength` or `maxlength` attributes, which count UTF-16 units on untrimmed text. Count with `[...value.trim()].length`, or `[...value].length` for passwords, which are never trimmed. The comment in `BaseInput.vue` says the same.
- **A button that navigates is a link**: `BaseButton` with a `to` prop renders a `RouterLink` with the same look ("Resume"). Never copy the button classes onto a `RouterLink` by hand.
- **Disabled**: opacity 50% and a not-allowed cursor, on buttons and inputs.
- **Focus**: inputs show the `stamp` line. Buttons have no focus style of their own yet: only the browser's default outline. Never remove it with `outline-none` (section 11).
- **Confirmation (proposal)**: no modal window. A heavy action is confirmed in place: the button is replaced by the question and two choices. This applies to "Go to trial" (API-054, required) and to deleting the account. The enlarged image, of the scene or of an item (*agreed, N19*), is the only dialog: it shows, it never asks.
- **Active page** (*agreed, N4*): in the top bar, the link of the current page has a 2 px `kraft` line under it. The text stays `cream`, so the line is not mistaken for the hover, and `aria-current="page"` says the same to screen readers. In the slip of the user menu (Profile, My games), the line is `noir`: `kraft` cannot be seen on `kraft`.

## 6. What the spec requires on screen

The API cannot enforce these rules, so the review agent checks them in the Vue code (5.7).

| Rule | On screen |
| --- | --- |
| API-050 | After a failed turn, the player's text stays in the input field. |
| API-051 | An error message is chosen from the `code`, through `frontend/src/api/errorMessages.ts`. Never show the API's `message`, and never write a new error text in a component. |
| API-052 | Narration, `result`, item names and ending texts are rendered with `{{ }}`, never with `v-html` (`CLAUDE.md` too). |
| API-053, PRIV-005 | Every narration carries the "AI-generated" label. |
| API-054 | "Go to trial" asks for confirmation before calling the API. |
| API-055 | Plan names come from `GET /api/plans` ("Rookie", "Detective" by default). `FREE` and `PREMIUM` never appear on screen. |
| API-056 | The checkout page shows the plan, its price, a discount code field with an "Apply" button, and the total. "Confirm" is enabled only once a valid code brings the total to 0. There is no card, bank or billing field, and the page says: "This is a school project: no payment is taken." |
| API-057 | The input field shows and enforces `GameView.playerTextMax`, counted in code points after trimming. Never hard-code 500. |
| ENG-063 | The player sees the scene only through its image, the case `title` and `story.intro`. |
| ENG-090 | The evidence file lists the owned items by `name` and marks the evidence ones. It never shows `meaning`. |
| ENG-091 | The history shows, in order, each turn's player text, the narration with its label, and the `result` of the triggered action, if any. |
| OPS-023 | The admin dashboard is hidden from players. |
| PRIV-004 | The legal page (`/legal`) is linked from the landing page and from the sign-up form. |

## 7. The game screen

`GameView.vue` shows the `GameView` shape of the API (5.3). The reading part exists (F6); what F7 and F8 will add is marked *Proposal*.

- **Layout**: from `md` up, two columns fill the window and the page itself does not scroll, unless the window is very low. On the left, the scene card, then the evidence file. On the right, the history in its folder; it scrolls, and opens on the last turn. The evidence list scrolls too (*agreed, N19*). Below `md`, see section 8.
- **Scene**: a compact card with the case image (`GET /api/images/:fileName`), the title, and the intro folded under "The case". The intro is unfolded as long as nothing has been played.
- **Enlarged image**: a click on the image shows it whole, with a `paper` border, over the page, which stays visible: blurred, under a 30% `noir` veil. "Close", a click anywhere or Escape closes it. It is a native `<dialog>`, so the focus stays inside, then comes back to the image.
- **Phase and counter**: on the desk, to the right of the folder's tab: "Investigation" and the turns left (`actionsLeft`), then "Trial" and `resolutionTurnsLeft`, or "Case closed". The counter turns `stamp-light` at 3 turns or fewer, in bold at `text-xl` (section 2), and always keeps its number.
- **Evidence file**: a list on a compact `PaperCard`. From `md` up, when it grows, the list scrolls in its card and the scene image keeps its height (*agreed, N19*; until then the list has no scroll bar and the image gives up its height). When items are gained, the list scrolls to them. The image only shrinks, down to 6rem, when the list is already at its smallest, for example with "The case" unfolded in a low window. An evidence item is in bold, marked with a `stamp` square and the word "Evidence" for screen readers; a small legend next to the title says what the square means. A plain item is in normal text.
- **Looking at an item** (*agreed, N19*): an item with a description or an image (API-063) opens in place, under its line in the evidence file, at the trial and after the end too.
  - The whole line is a button, with the magnifying glass at its right end and a `paper-edge` background on hover. Its name for screen readers is the one of the item, with "Evidence" if it is one, and `aria-expanded` says whether it is open. An item with nothing to show stays a plain line.
  - Only one item is open at a time: opening one closes the other, a second click closes it. No animation.
  - The description is in `text-sm`, in `noir`, along a 2 px `kraft-dark` line on its left. It keeps its line breaks, so a letter can be read there.
  - The image, if there is one, is small, above the text. It is a `SceneImage`: a click enlarges it exactly like the scene. Its `alt` is the name of the item.
  - The open part is shown whole, without a scroll bar of its own: it is the list that scrolls, just enough to show it. Below `md`, the page scrolls.
- **The four voices of the history**, all in the folder:

| Who speaks | Look |
| --- | --- |
| The player | A `noir` slip on the right, `cream` text, "You" above in `text-xs` bold `kraft` |
| The game master (AI) | Written on the paper, on the left, with a `kraft-dark` line of 3 px. Above, in `text-xs`: "Game master" in bold, then "· AI-generated" (API-053) |
| The case (`result` written by the authors) | A slip of `kraft` paper, `noir` text, `italic`, with a `stamp` line of 3 px on the left and "What you found" above in `text-xs` bold |
| The system (*proposal*) | Centred, `text-sm`, `text-stamp`: "Added to the file: Brass key", "The trial" |

- **Trial** (*proposal*): the image and the caption switch to the courtroom and the character.
- **Input** (*proposal*): a field on paper, with its counter ("123 / 500", from `playerTextMax`), the "Send" button, and "Go to trial" as a `kraft` button with its confirmation in place.
- **Waiting** (*proposal*): while the game master answers, the "Send" button is disabled and a short line says so. Nothing else moves.
- **Errors**: the message chosen from the `code` (API-051), on the paper, in `text-stamp`. The player's text stays in the field (API-050). A blocked game (`blocked: true`) says that it can no longer be played, and hides the input.
- **Guided tour** (*agreed, N15*): a "How to play" button starts a tour of the screen, one bubble per area: the scene, the input, the counter, the evidence file, then "Go to trial". It starts by itself only the first time a game is opened in this browser. The button and the tour exist only during the investigation, in a game that is not blocked: at the trial and after the end, some of these areas are gone.
  - Like the enlarged image, the bubbles are an exception to the rule against windows over the page. They explain, they never ask: "Go to trial" keeps its confirmation in place.
  - The rest of the page stays visible under a `noir` veil, without blur. The bubbles appear without animation, even if the library has one by default.
  - The player can skip the tour at any bubble, with a button or Escape, and follow it with the keyboard. Below `md`, the page scrolls to each area.
  - The texts give no clue about the case.
- **End of the game**: a paper card above the folder, with the ending text and the outcome label written out ("Won", "Mixed", "Lost"). The label is a stamp in the colour of the outcome: `won`, `mixed`, or `stamp` for a lost case (section 2).

## 8. Small screens

- Mobile first, with Tailwind's default breakpoints (`sm`, `md`, `lg`). `PaperCard` already uses `sm:`.
- Check every screen at 390 px wide.
- Below `md`, the game screen becomes one column where the page scrolls: the scene, then the history, then the evidence file. *Proposal*: the input stays at the bottom and respects `env(safe-area-inset-bottom)`.
- The top bar wraps (`flex-wrap`) instead of using a hamburger menu.
- Wide tables (admin dashboard) scroll horizontally in their own container.

## 9. Images and logo

- **Logo**: the word "CasePrompt", bold, in the top bar. No picture.
  - *Agreed (N4)*: "CasePrompt_", with a blinking `_` (section 4), in `cream` like the word: `stamp` is too dark on the top bar. It is decoration, so `aria-hidden="true"`: the name of the site stays "CasePrompt".
- **Favicon**: still the Vite default (`frontend/public/favicon.svg`): to replace (section 11).
- **Case images**: in `cases/images/`, served by the API (API-040, API-041), file names matching `^[a-z0-9-]+\.(png|jpg|webp)$`. Night palette, desk lamp light, readable in the centre if the image is cropped.
- **Alternative text**: a scene image has an `alt` that describes the place. A thumbnail next to the case title has an empty `alt`, since the title already says it.

## 10. Tone of the texts

- **English everywhere** (section 0): interface, buttons, errors, case texts.
- **Second person** ("you"), like the narration (AI-010): "What do you do?", "Make your case."
- Short sentences, in the present or the imperative. A button is one verb, or a verb and its object: "Start", "Resume", "Play again", "Send", "Go to trial", "Apply", "Confirm".
- Error texts are the fixed messages of section 5.2, chosen from the `code`. They say what happened and what it changes for the player, without technical codes.

### Do not

- Add a new hexadecimal value in a component, or a second red.
- Write `text-stamp` on the dark desk.
- Use pure white for text, except the existing danger button.
- Put a shadow on anything other than the paper card (section 4 gives the two small exceptions), or a gradient in the interface (gradients belong in the images).
- Load another font, a weight other than 400 or 700, or anything from Google Fonts.
- Use `v-html`, or show an API `message` to the player.
- Confirm with a modal window, or open a dialog for anything other than the enlarged image, of the scene or of an item (*agreed, N19*). The bubbles of the guided tour are allowed too (*agreed, N15*).
- Animate anything other than the colour transitions and the `_` of the logo (*agreed, N4*).
- Blur anything other than the page behind an enlarged image.
- Put a `BaseInput` on the dark desk.

## 11. Still open

- Give the buttons a visible focus style: for example a 2 px `kraft` outline, offset by 2 px, with `focus-visible`.
- Replace the Vite favicon with a CasePrompt one.
- Final identity: logo, colours, font.
