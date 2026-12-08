# Dashboard UI redesign — TODO

Scope: the authenticated dashboard after sign-in (`/companies`, `/resume`,
`/targets`, `/jd`, company dossiers). The login screen keeps its current layout;
only the demo-account autofill box lives there.

## Base layout

- [x] Make the authenticated app full-screen with no blank side margins.
- [x] Use one shared dashboard shell for every signed-in page.
- [x] Keep dense pages readable on ultrawide monitors with responsive grids.

## Navbar

- [x] Replace the flat header with a modern, classy, floating glass bar.
- [x] Inset the bar slightly from the full-width header edge.
- [x] Left-align icon-only tabs.
- [x] On hover, bulge the icon and reveal the tab name.
- [x] Keep the active tab visibly marked and keyboard accessible.
- [x] Show the signed-in email and a red sign-out button.

## Brand

- [x] Improve the top-left heading typography.
- [x] Give the brand icon a lively animation.
- [x] Make the brand icon and wordmark pressable.
- [x] Route the brand press to the signed-in home dashboard (`/companies`).

## Cards and surfaces

- [x] Add a 3D tilt / lift hover effect to cards.
- [x] Add gradient borders to cards.
- [x] Apply the treatment to company cards and primary dashboard panels.
- [x] Keep hover effects usable with keyboard focus and reduced motion.

## Motion

- [x] Add a lively animated background to the authenticated app.
- [x] Add a click effect at the cursor across the whole site.
- [x] Respect `prefers-reduced-motion`.
- [x] Keep the effects behind interactive controls (no blocked clicks).

## Phase 4 page

- [x] Build `/jd` with paste-text and URL modes.
- [x] Show “JD says” versus “profile says” side by side.
- [x] Show the merged requirement set and its precedence source.
- [x] Keep the comparison read-only and state that the master resume is untouched.
- [x] Add Live JD to the protected routes and dashboard navigation.
- [x] Link company dossiers into the live-JD page with the company preselected.

## Phase 5 page (tailor)

- [x] Add `/tailor` to the protected routes and dashboard navigation.
- [x] Company selector with optional `company` / `jd` / `pages` query params.
- [x] Show company, archetype, JD title/source or “using company baseline”.
- [x] Requirement chips with precedence source labels.
- [x] Page-budget control (1 page / 2 pages).
- [x] “Suggested in” and “left out” groups with keep/drop overrides.
- [x] Relevance score, reasons, matched requirements and keyword hits per item.
- [x] Estimated lines vs line capacity with an over-budget warning.
- [x] Reorder controls for selected items.
- [x] Two tailoring modes as local UI state (tailored copy / hide unneeded).
- [x] State explicitly that this is a preview and does not modify the master resume.
- [x] Link Live JD results and company dossiers into `/tailor`.

## Navbar glow cursor

- [x] Glow cursor renders only on `/` and `/login` via `GlowCursorGate`.
- [x] Signed-in dashboard pages have no glow cursor.
- [x] Pointer-following glass indicator stays inside the navbar bounds.
- [x] Tooltip label animates in with a gradient reveal.
- [x] Static active pill hides while the floating pill is on; restores on exit.
- [x] Active pill breathes when idle and carries a pulsing status dot.
- [x] Edge tabs get a centred floating pill instead of a clamped one.
- [x] Proximity docks: left/right/bottom edges reveal a transient nav rail.
- [x] Dock tooltips flip per edge (right of left rail, left of right rail, above bottom bar).
- [x] Docks are generated from `NAV_ITEMS`, so future tabs appear automatically.
- [x] Top bar dims while an edge dock is open.
- [x] Mouse-only detection; touch keeps the standard top navbar.
- [x] Docks close completely when the cursor leaves.

## Verification

- [x] `npm run lint`
- [x] `npm run build`
- [x] Python parser, merge and SSRF tests
- [x] Browser check at desktop (1920px) and phone (390px) widths
- [x] Demo autofill still works
- [x] Sign out is red and works
- [x] Brand press returns to the dashboard
- [x] Nav icon hover shows the label and bulges
- [x] Click ripple appears site-wide

## Remaining before deployment

- [x] Apply `007_jd_parses.sql` to production.
- [x] Commit and push to `main`; verify the GitHub-driven Vercel deployment.
- [ ] Run the DB-backed Python suite if Docker is available. (Blocked locally: Docker/Postgres is not running.)
