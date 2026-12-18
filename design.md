# Design: Tably v3 ("Follow the order")

The locked design system for this app. Every page and component reads this file before it changes UI. Extend or amend this file when the system needs to grow; never override it per page. Tokens live once in `app/globals.css`. Replaces Sufra v2 (2026-12-11). Source: the "Follow the order" canvas; copies in `docs/brand/` (`reference-landing-page.html`, `tably-mark-on-{light,dark,orange}.svg`).

## Genre
Calm, plain, confident. Grey ground, black ink, one orange accent that marks the order moving from table to kitchen. English only, left to right.

## Macrostructure family
- Public (`/`): the "Follow the order" landing (`components/landing/`): Nav, Hero, Facts, How it works, Owner bento, Your brand, Start band, Questions, Footer. One `PhoneMockup` for every phone.
- Guest (`/t/[slug]`): white-label. Tably type and radii, the restaurant's name, logo, cover and colour. Only "Served by Tably" carries our mark.
- Staff (`/staff`): Workbench in the ops shell. Kitchen board columns New (received), Cooking (preparing), Ready (ready); calls tray (waiter calls, bill requests) on top. Tabs below 800px of container width.
- Owner (`/admin`): Workbench in the ops shell. Panels on the ground, figures lead, labels under them.
- Auth (`/login`, `/signup`, `/join`, `/reset-password`, `/admin/setup`): `AuthShell` (`components/app/auth-shell.tsx`) on every screen size: the ink art panel (8px inset below lg, 16px from lg; floating cards from lg only), one 28px card `max-w-sm` (setup `max-w-md` for its live preview), default `BrandLockup`, left-aligned header. Phone and desktop must read as the same brand.

## Colour (light; Tailwind names)
| Token | Hex | Use |
|---|---|---|
| background (ground) | #F4F4F2 | page |
| card / popover | #FDFDFC | cards |
| secondary / muted (band) | #EAE9E4 | bands, secondary buttons |
| border (line) | #E2E1DC | decorative rules only |
| input | #8A8A84 | field borders (3:1) |
| foreground (ink) / primary | #151515 | text, primary buttons |
| text-2 (ink-2) | #45453F | secondary text |
| muted-foreground | #6A6A64 | hints, labels |
| order / ochre | #F2542D | the only accent: shapes, order line, new-ticket edge |
| order-text / ochre-text | #C23A17 | orange words on light |

Dark (staff default, owner toggle): ground #151515, cards #232322 (ink-raised), text #F4F4F2 / #C9C9C3 / #A8A8A2, ring orange.

Rules: text on orange is always ink. Orange stays under 5% of a viewport and never goes in `--accent` (the shadcn hover fill). No gradients, glows, emoji, coloured side stripes in the app. Shadows are warm grey (`shadow-float`).

Landing and sign-in pages only (2026-12-13) may add depth: fine grain on a fixed layer, one soft orange light per surface coming from a corner, hairline borders, an inner top highlight on dark or glass panels, and the floating glass nav. Still banned there: multi-colour or purple gradients, gradient text, glowing text or buttons, pulsing loops, blobs. Sign-in art: `components/app/auth-art.tsx`. Hero demo cart: `components/landing/HeroCart.tsx` (plays itself, the first touch hands it over).

Order status: Received orange, Cooking ink, Ready green, Served #8A8A84, Cancelled a hollow square. Always with the word.

## Contrast (measured)
ink/ground 16.6 · ink-2/ground 8.8 · muted/ground 4.9 · muted/card 5.4 · muted/band 4.48 (just under: keep muted text off band) · order-text/ground 4.9 · ink/order 5.3 · on-ink-3/ink 7.6 · order/ink-raised 4.6 · input/card 3.4. Text >= 4.5, shapes and focus >= 3. Border is decorative.

## Typography
- **Schibsted Grotesk** (`--font-sans` = `--font-display`, next/font) for everything: 400/500/700/800. Landing headlines and printed QR cards 800 with tight tracking; app titles 700 (-0.015em); the wordmark is lowercase "tably", 800, -0.045em.
- **Geist Mono** (`--font-mono`) only for times, table numbers, order numbers and prices on the board and in mockups.
- Weights: 400, 500, 700, 800. `font-semibold` resolves to 700 (token in `app/globals.css`); there is no 600. App titles from 20px up use the `heading` utility (700, -0.015em, balanced); 800 is for the landing, the wordmark and QR cards; panel headings at 15px stay 700 with normal tracking.
- Numbers: never put `tabular-nums` on a value with a comma, point or colon. Schibsted gives punctuation a full digit width there ("PKR 1 , 500"). Prices and times in text use normal figures; aligned money and time columns use Geist Mono. `tabular-nums` is for whole numbers only.
- New type sizes must also be registered in `lib/utils.ts`, or `cn()` reads them as colours and drops them.
- Headings are roman, left-biased. No eyebrows over every heading.

## Shape
Radius: 8 small buttons (`rounded-sm`), 10 buttons and inputs (`rounded-md`), 16 tickets, rows and owner/staff panels (`rounded-lg`, `PANEL`), 28 cards (`rounded-xl`, the `Card` default), 32/36 panels (`rounded-2xl`/`rounded-3xl`). Controls: 48px guest and staff, 40px owner. Dish photos are 8px up to 64px wide, 16px above (`Arch`, a legacy name). No arches: floor tiles and QR cards are rounded rectangles. One containment layer, no card-in-card. Off-scale radii are allowed only on 8-12px legend/status squares (2-4px). Segmented controls: item size lives in `toggle-group.tsx` (36px item + 2px track padding = 40px).

## Landing rhythm
Two section steps, set once on `.tl`: `--section` clamp(72px, 8cqi, 112px) between sections and `--section-lg` clamp(96px, 11cqi, 160px) around the kitchen and Start. Where two sections on the same ground meet, only one of them pads. The nav is a full-width sticky bar, 72px, ground fill, 1px line; `html:has(.tl)` sets the matching `scroll-padding-top`.

## Logo
QR corner square (rounded stroke) holding an orange plate, plus the "tably" wordmark (`components/brand.tsx`: `BrandMark`, `BrandLockup`). Variants: on light (ink stroke), on dark (ground stroke), on orange (ink stroke, ink plate). Favicon `app/icon.svg`; `app/apple-icon.tsx` and `app/opengraph-image.tsx` render from `app/_og/mark.tsx` with the Schibsted ExtraBold TTF in `app/_og/`.

## Icons
lucide, one stroke (1.75, the `svg.lucide` rule in `app/globals.css`), colour of the text role.

## Motion
One curve `ease-sufra` cubic-bezier(0.2, 0, 0, 1); `duration-fast|base|slow` = 120/200/320ms; transform and opacity only; press scale .98. App: reduced motion = short opacity fade (global rule). Landing: motion runs only inside `prefers-reduced-motion: no-preference`; with reduced motion nothing moves and every line is drawn. Everything is CSS in `components/landing/landing.css` (one hero entrance, the order line drawn by `view-timeline`), except the kitchen scene: `LandingMotion.tsx` loads GSAP + ScrollTrigger on demand and scrubs T7 from New to Cooking to Ready while the board is CSS sticky. The scene needs 1120px width and 760px height; smaller screens, no JavaScript and reduced motion show the still board and never download GSAP. No section fade-ups. App screens use no GSAP. App physics (2026-12-13): `motion` (motion/react) through `MotionProvider` (`components/app/motion.tsx`: LazyMotion strict, domMax loaded async, `reducedMotion="user"`) in the owner, staff and guest layouts only, never the root layout. Spring tokens live in `lib/motion.ts`: `indicator` (sliding highlights, no overshoot), `list` (rows/cards), `travel` (card to another column), `panel` (rail, cart bar), `confirm` (guest confirmations, small bounce), `swapIn`/`swapOut` (crossfade 200/120ms). Primitives: `Indicator` (layoutId pill), `Swap` (keyed crossfade), `Count` (digit slide). Rules: state commits first, animation never blocks input; transform and opacity only; keys are entity ids; no animation on data refresh; dialogs stay CSS (tw-animate, exit `duration-fast`); route changes use React `<ViewTransition>` crossfade (220ms, `::view-transition` ignores pointer events). Owner `?page/filter/sel` and staff `?tab` update with `history.replaceState` (no server round trip). Where it is used: owner and staff sidebars (groups Today / Insights / Venue, quiet `sidebar-accent` pill with a 3px orange marker sliding between rows, mono `Count` badges on Board and Feedback, "Taking orders / Orders paused" dot under the venue), BottomNav pill, owner page body `Swap` keyed by page, segmented `ToggleGroup` pill (controlled single value), rail panel fade-slide in, table rows fade in with `@starting-style` (CSS, `tbody > tr`), Profit keeps the old report dimmed while a range loads, owner home `stagger` on the first visit only. Staff: advance and undo move the ticket at once (server refusal resyncs), tickets fly New to Cooking (`layoutId`, `layoutScroll`), Ready rows and call chips enter/exit with `list`. Guest: cart bar slides up, counts and totals roll, menu chip underline slides, tracker step dots pop, request text crossfades, menu <-> table is a `ViewTransition` inside `startTransition`, stars ripple on pick. Login: title `Swap`, mode blocks open their height (`Reveal`), errors shake once, the email field takes focus on a mode switch. Owner and staff layouts fade in on mount only (`<ViewTransition update="none">`, so `router.refresh` never crossfades).

## Microinteractions
Silent success. Toasts only for failures and async effects the guest cannot see. Undo over confirm for reversible steps (`revert_order`). Focus ring instant, 3px `--ring`.

## CTA voice
- Primary: filled ink, radius 10, verb-first label ("Start free", "Open the menu", "Send order").
- Secondary: `variant="secondary"` (band fill on light, `border` #3A3A38 fill on dark, no visible border), same shape.
- Labels never wrap: shorten first, then `whitespace-nowrap`.

## Themes per surface
Guest `/t/*`: the owner's theme preset (`lib/themes.ts`, light or dark), never the device setting. Staff: dark default, key `sufra-staff-theme`. Owner: light default, key `sufra-owner-theme`. Public: light. `enableSystem={false}` everywhere.

## Venue brand (white-label)
Guest pages and printed QR cards take the owner's colour and logo. Owner and staff screens wear the same theme and accent in their light or dark mode (`VenueTheme`, `dashTokens`). Auth and the landing page never do. `brandTokens(accent)` (`lib/brand.ts`) keeps the owner's colour as the fill and sets `--on-brand` to white when white reaches 4.5:1, else ink. `--brand-text` is a darkened copy that reaches 4.5:1 on the ground, for coloured words. No colour set = ink. Never Tably orange by default. Vibes are gone (the `vibe` column stays in the DB, unused).

## Menu signals (2026-11-28)
- Chips on a dish: Popular (`bg-primary`, from real orders only), then the owner badge, then preset tags. Max 3 preset tags. No fake scarcity, no counts, no countdowns.
- Category hero = featured dish with a photo, else badge + photo. Signature dishes lead the rest of the section.
- Quick picks rail shows only with 3+ available picks.
- One nudge per step: a "Goes well with" toast after an add (once per dish per load, dismissed when the cart opens) and one "Complete your meal" row in the cart. Never a modal.

## Ops shell (owner + staff, 2026-11-25)
Spec: `docs/superpowers/specs/2026-11-25-ops-dashboard-layout-design.md`.
- **The shell fits, pages flow.** The shell is `h-dvh overflow-hidden`: sidebar, main, right rail. The document never scrolls; main does. Panels end where their content ends, so a quiet day never shows half-empty boxes; panels in one row share a height (2026-12-13, replaces fill-the-screen Home and Profit). The owner Board page fills main with `flex-1` (no `100dvh` maths). Check with `scripts/responsive-check.js`.
- **Sidebar.** Icon-collapsible. The collapse button sits in the header beside the venue name (`components/ops/SidebarChrome.tsx`); collapsed, the mark expands it. Ctrl/Cmd+B and the edge rail also toggle. The footer is one user row with a menu (theme, switch app, sign out). Below `lg` both apps use the shared `OpsBottomNav` (`components/ops/BottomNav.tsx`): owner Home, Board, Orders, Menu, More; staff Board, Today, Tables, Menu, More (account actions). No hamburger sidebar on phones.
- **Right rail = selected item's detail.** 400px `<aside>` (`RailSlot`), hidden while empty. Sheets opt in with `ResponsiveSheet rail` and portal into it from 1280px; below that they stay sheets/drawers. Used by Feedback (full comment, reply form), Orders (detail, undo last step within 2 min, cancel; `?sel=`), Menu (`ItemEditor`), Tables (live visit, QR, actions) and Team (rate, shifts, remove). Home and Profit have no rail.
- **URL state.** Owner: `?page=`, `?filter=`, `?sel=`. Staff: `?tab=` (`STAFF_TABS`; Board is bare `/staff`). Reload and back land on the same view.
- **Owner Home bento.** 12 columns: hourly chart (8, 280px tall, at least 8 hours wide) + status bar (4, `StatusMix`: one stacked bar over the counts); latest 6 orders (6, rows open Orders with `sel`) + floor (3) + top dishes (3). Panels use `PANEL`, one containment layer.
- **Full-width pages.** No page width caps in the owner shell. Feedback, Team and Home open with `KpiStrip` (`OwnerHome.tsx`). Lists are tables (`components/ui/table.tsx`); columns drop out with `@max-3xl:hidden` and the first text cell carries them instead. On a narrow page the table comes before side panels, so opening the rail never pushes the clicked row away.
- **Settings** has three tabs (Restaurant, Branding, Your account), each two panels side by side from `@4xl`.
- **Density.** Owner: 40px controls, 44px table rows, sticky table heads. Staff: 48px everywhere, calls strip included. Short labels (legends, chips, times) never wrap: `whitespace-nowrap` and let the row wrap instead.
- **Staff next step.** The button that moves a ticket on (Start cooking, Mark ready, Served) is the default ink button. A call that was repeated, or an unhappy guest, gets an orange edge, a 7% orange tint and the words "Called again": never colour alone.
- **Ages and old visits.** Waiting times switch to days from 24 h ("8d 4h", `formatAge`). A start time from another day carries its date ("4 Dec, 5:21 PM", `formatSince`).
- **Owner table cards** show their state as a dot and a word: Free, Seated, Bill asked, Paid.
- **Landmarks.** `SidebarInset` is the page's `<main>`: use a `div` inside it. Charts with keyboard focus need an `aria-label`.
- **Empty, loading, failed are three different states.** Skeletons only before the first load. Empty = an `EmptyState` or a dashed block saying what fills it. Failed first load = `EmptyState` with a WifiOff icon and Try again, never a false "All clear".
- **Connection status** is a pill in the staff top bar: neutral "Live", orange "Reconnecting" with a pulsing dot (reduced motion: no pulse).
- **Counts** use singular and plural keys (`dishOne` / `dishes`), never "1 dishes".

## Responsive (2026-11-27)
Every screen ratio must hold: 320x568, 375x667, 390x844, 844x390 landscape, 768x1024, 1024x768, 1024x1366, 1280x720, 1366x768, 1440x900, 1920x1080, 2560x1440.
- **Height-aware gate** (custom variant in `app/globals.css`): `short:` = max-height 520 (landscape phones, tiny windows): shrink chrome and media, never hide actions. `compact:` = max-height 760 (small phones such as 360x640): same idea, one step milder (guest welcome drops the cover photo and tightens the venue card).
- **Sheets.** `ResponsiveSheet` is a Drawer below 768px wide **or** 600px tall, so landscape phones never get a squeezed dialog. Side sheets open from the right. Bottom sheets cap at 85dvh and scroll. Every sheet footer pads `env(safe-area-inset-bottom)`.
- **Container queries for anything inside the ops shell.** The sidebar (248px) and rail (400px) eat width, so the viewport lies about the space a component has. KPI rows (`@3xl` = 4 columns), the kitchen board (three columns from `@min-[800px]`, to-cook totals from `@min-[1040px]`) and Staff Today use `@container`. KPI figures are `truncate` with `clamp(20px,4cqi,30px)`.
- **Horizontal rails** (category tabs, filter chips, calls strip, settings nav below `lg`) get `scroll-cue`: the trailing inline edge fades only while there is more to scroll (CSS scroll timeline; browsers without it show no fade).
- **Safe areas.** `viewportFit: cover` is on, so sticky or fixed chrome pads its `env(safe-area-inset-*)` edge: guest header (top), cart bar and sheet footers (bottom).
- **Long words** break (`overflow-wrap: break-word` on `body`); give flex text `min-w-0`.
- Check: paste `scripts/responsive-check.js` in the console at each size. It lists elements past the viewport edge, page scroll on fit pages, and primary buttons outside the viewport.

## Exports
Canonical tokens: `app/globals.css` (`:root, .light` and `.dark`).
