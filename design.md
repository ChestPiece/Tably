# Design: Tably v3 ("Follow the order")

The locked design system for this app. Every page and component reads this file before it changes UI. Extend or amend this file when the system needs to grow; never override it per page. Tokens live once in `app/globals.css`. Replaces Sufra v2 (2026-12-11). Source: the "Follow the order" canvas; copies in `docs/brand/` (`reference-landing-page.html`, `tably-mark-on-{light,dark,orange}.svg`).

## Genre
Calm, plain, confident. Grey ground, black ink, one orange accent that marks the order moving from table to kitchen. English only, left to right.

## Macrostructure family
- Public (`/`): the "Follow the order" landing (`components/landing/`): Nav, Hero, Facts, How it works, Owner bento, Your brand, Start band, Questions, Footer. One `PhoneMockup` for every phone.
- Guest (`/t/[slug]`): white-label. Tably type and radii, the restaurant's name, logo, cover and colour. Only "Served by Tably" carries our mark.
- Staff (`/staff`): Workbench in the ops shell. Kitchen board columns New (received), Cooking (preparing), Ready (ready); calls tray (waiter calls, bill requests) on top. Tabs below 800px of container width.
- Owner (`/admin`): Workbench in the ops shell. Panels on the ground, figures lead, labels under them.
- Auth (`/login`, `/signup`, `/join`, `/reset-password`): one 28px card on the ground, `BrandLockup` on top.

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

Rules: text on orange is always ink. Orange stays under 5% of a viewport and never goes in `--accent` (the shadcn hover fill). No gradients, glows, emoji, coloured side stripes. Shadows are warm grey (`shadow-float`).

## Contrast (measured)
ink/ground 16.6 · ink-2/ground 8.8 · muted/ground 4.9 · muted/card 5.4 · muted/band 4.48 (just under: keep muted text off band) · order-text/ground 4.9 · ink/order 5.3 · on-ink-3/ink 7.6 · order/ink-raised 4.6 · input/card 3.4. Text >= 4.5, shapes and focus >= 3. Border is decorative.

## Typography
- **Schibsted Grotesk** (`--font-sans` = `--font-display`, next/font) for everything: 400/500/700/800. Headlines 800 with tight tracking (-0.035em); the wordmark is lowercase "tably", 800, -0.045em.
- **Geist Mono** (`--font-mono`) only for times, table numbers, order numbers and prices on the board and in mockups.
- Headings are roman, left-biased. No eyebrows over every heading.

## Shape
Radius: 8 small buttons (`rounded-sm`), 10 buttons and inputs (`rounded-md`), 16 tickets and rows (`rounded-lg`), 28 cards (`rounded-xl`, the `Card` default), 32/36 panels (`rounded-2xl`/`rounded-3xl`). Controls: 48px guest and staff, 40px owner. One containment layer, no card-in-card.

## Logo
QR corner square (rounded stroke) holding an orange plate, plus the "tably" wordmark (`components/brand.tsx`: `BrandMark`, `BrandLockup`). Variants: on light (ink stroke), on dark (ground stroke), on orange (ink stroke, ink plate). Favicon `app/icon.svg`; `app/apple-icon.tsx` and `app/opengraph-image.tsx` render from `app/_og/mark.tsx` with the Schibsted ExtraBold TTF in `app/_og/`.

## Motion
One curve `ease-sufra` cubic-bezier(0.2, 0, 0, 1); `duration-fast|base|slow` = 120/200/320ms; transform and opacity only; press scale .98. App: reduced motion = short opacity fade (global rule). Landing: CSS reveals, the spine fill and the dashed order line flow only inside `prefers-reduced-motion: no-preference` (`components/landing/landing.css`, `LandingMotion.tsx`); with reduced motion nothing moves.

## Microinteractions
Silent success. Toasts only for failures and async effects the guest cannot see. Undo over confirm for reversible steps (`revert_order`). Focus ring instant, 3px `--ring`.

## CTA voice
- Primary: filled ink, radius 10, verb-first label ("Start free", "Open the menu", "Send order").
- Secondary: `variant="secondary"` (band fill), same shape.
- Labels never wrap: shorten first, then `whitespace-nowrap`.

## Themes per surface
Guest `/t/*`: always light. Staff: dark default, key `sufra-staff-theme`. Owner: light default, key `sufra-owner-theme`. Public: light. `enableSystem={false}` everywhere.

## Venue brand (white-label)
Guest pages and printed QR cards take the owner's colour and logo; owner, staff and auth never do. `brandTokens(accent)` (`lib/brand.ts`) keeps the owner's colour as the fill and sets `--on-brand` to white when white reaches 4.5:1, else ink. `--brand-text` is a darkened copy that reaches 4.5:1 on the ground, for coloured words. No colour set = ink. Never Tably orange by default. Vibes are gone (the `vibe` column stays in the DB, unused).

## Menu signals (2026-11-28)
- Chips on a dish: Popular (`bg-primary`, from real orders only), then the owner badge, then preset tags. Max 3 preset tags. No fake scarcity, no counts, no countdowns.
- Category hero = featured dish with a photo, else badge + photo. Signature dishes lead the rest of the section.
- Quick picks rail shows only with 3+ available picks.
- One nudge per step: a "Goes well with" toast after an add (once per dish per load, dismissed when the cart opens) and one "Complete your meal" row in the cart. Never a modal.

## Ops shell (owner + staff, 2026-11-25)
Spec: `docs/superpowers/specs/2026-11-25-ops-dashboard-layout-design.md`.
- **Fit the screen.** The shell is `h-dvh overflow-hidden`: sidebar, main, right rail. Only panels scroll, never the page. Owner Home (once first-run steps are done) and Profit fill the height under the `fit:` variant (1280px wide **and** 760px tall; `fit` in `AdminApp.tsx`). Never gate fill-the-height layout on width alone: 1280x720 and 1366x768 laptops are below the gate and their pages stack and scroll inside main, like everything under 1280px. The owner Board page fills main with `flex-1` (no `100dvh` maths). Check with `scripts/responsive-check.js`.
- **Sidebar.** Icon-collapsible. The collapse button sits in the header beside the venue name (`components/ops/SidebarChrome.tsx`); collapsed, the mark expands it. Ctrl/Cmd+B and the edge rail also toggle. The footer is one user row with a menu (theme, switch app, sign out). Owner below `lg` uses `BottomNav`.
- **Right rail = selected item's detail.** 400px `<aside>` (`RailSlot`), hidden while empty. Sheets opt in with `ResponsiveSheet rail` and portal into it from 1280px; below that they stay sheets/drawers. Used by Orders (detail, undo last step within 2 min, cancel; `?sel=`), Menu (`ItemEditor`), Tables (live visit, QR, actions) and Team (rate, shifts, remove). Home and Profit have no rail.
- **URL state.** Owner: `?page=`, `?filter=`, `?sel=`. Staff: `?tab=` (`STAFF_TABS`; Board is bare `/staff`). Reload and back land on the same view.
- **Owner Home bento.** 12 columns: hourly chart (8) + status donut (4); latest orders (6, rows open Orders with `sel`) + floor (3) + top dishes (3). Panels use `PANEL`, one containment layer.
- **Density.** Owner: 40px controls, 44px table rows, sticky table heads. Staff: 48px everywhere, calls strip included. Short labels (legends, chips, times) never wrap: `whitespace-nowrap` and let the row wrap instead.
- **Empty, loading, failed are three different states.** Skeletons only before the first load. Empty = an `EmptyState` or a dashed block saying what fills it. Failed first load = `EmptyState` with a WifiOff icon and Try again, never a false "All clear".
- **Connection status** is a pill in the staff top bar: neutral "Live", orange "Reconnecting" with a pulsing dot (reduced motion: no pulse).
- **Counts** use singular and plural keys (`dishOne` / `dishes`), never "1 dishes".

## Responsive (2026-11-27)
Every screen ratio must hold: 320x568, 375x667, 390x844, 844x390 landscape, 768x1024, 1024x768, 1024x1366, 1280x720, 1366x768, 1440x900, 1920x1080, 2560x1440.
- **Height-aware gates** (custom variants in `app/globals.css`): `fit:` = min-width 1280 and min-height 760, the only gate for fill-the-screen layouts. `short:` = max-height 520 (landscape phones, tiny windows): shrink chrome and media, never hide actions.
- **Sheets.** `ResponsiveSheet` is a Drawer below 768px wide **or** 600px tall, so landscape phones never get a squeezed dialog. Side sheets open from the right. Bottom sheets cap at 85dvh and scroll. Every sheet footer pads `env(safe-area-inset-bottom)`.
- **Container queries for anything inside the ops shell.** The sidebar (248px) and rail (400px) eat width, so the viewport lies about the space a component has. KPI rows (`@3xl` = 4 columns), the kitchen board (three columns from `@min-[800px]`, to-cook totals from `@min-[1040px]`) and Staff Today use `@container`. KPI figures are `truncate` with `clamp(20px,4cqi,30px)`.
- **Horizontal rails** (category tabs, filter chips, calls strip, settings nav below `lg`) get `scroll-cue`: the trailing inline edge fades, so hidden chips read as "more this way".
- **Safe areas.** `viewportFit: cover` is on, so sticky or fixed chrome pads its `env(safe-area-inset-*)` edge: guest header (top), cart bar and sheet footers (bottom).
- **Long words** break (`overflow-wrap: break-word` on `body`); give flex text `min-w-0`.
- Check: paste `scripts/responsive-check.js` in the console at each size. It lists elements past the viewport edge, page scroll on fit pages, and primary buttons outside the viewport.

## Exports
Canonical tokens: `app/globals.css` (`:root, .light` and `.dark`).
