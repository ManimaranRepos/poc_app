# React Frontend Migration — Design Spec

Status: approved by user, pending written-spec review
Repo: `poc_app` (https://github.com/ManimaranRepos/poc_app)
Related prior work: this session's "Care Console" visual redesign of the
current single-file frontend (`frontend/index.html`), and the follow-up
decision to restructure it into a single-screen, top-tab layout matching
the `care_console_mockup.html` reference. This spec supersedes the
"restyle the existing file" plan — the same target design/layout is now
being built as a React app instead of continuing in one HTML file.

## 1. Goals

- Rebuild the frontend as a proper React application (Vite + React,
  plain JavaScript) with full feature parity with the current app.
- Carry forward the approved single-screen, top-tab "Care Console"
  layout (5 screens: Worklist, Member workspace, Dashboard, Nurse
  Profile, FHIR Sync) instead of the old two-column persistent layout.
- Apply the sharpened visual identity approved in this session (see
  §5) instead of a verbatim port of the earlier CSS.
- Zero backend changes. The existing FastAPI backend, its endpoints,
  auth model, and all business logic (dual-agent call prep, crisis
  detection, consent enforcement, sensitive-condition masking, FHIR
  import/sync) are untouched — the React app is a new consumer of the
  same API.

## 2. Non-goals (explicitly out of scope for this spec)

- No backend restructuring (confirmed with user — FastAPI stays as-is).
- No new features beyond what exists today (full parity, not more).
- No TypeScript (matches the project's existing no-types convention).
- No state-management library (Redux/Zustand/React Query) — plain
  React state + hooks is sufficient at this app's size.
- No automated test suite added (matches current project convention —
  no tests exist today for the backend or the current frontend either).
- No SSR/routing framework (Next.js) — this is a pure client-rendered
  SPA behind HTTP Basic auth with no SEO surface.
- No change to the FHIR sample data, seed data, or database schema.

## 3. Backend (unchanged)

The FastAPI backend continues to run exactly as-is: same endpoints,
same HTTP Basic auth (`DEMO_USERNAME`/`DEMO_PASSWORD`), same CORS
config (`ALLOWED_ORIGINS`), same rate limiting, same
`db.ensure_schema()` startup migration pattern. The React app is a new
frontend talking to the same `/api/*` surface the current
`frontend/index.html` already uses. No endpoint contracts change.

## 4. Screen architecture

Single-screen-at-a-time navigation via a persistent top bar + tab
strip, replacing the current two-column persistent-sidebar layout.

**Top bar** (visible on every screen): brand mark + wordmark ("Care
Console"), nurse identity (name/team) + nurse-switcher dropdown +
avatar, view-count badge, sign-out button.

**Escalation banner**: persistent above the tab strip, visible on
every screen regardless of which tab is active (crisis alerts must
never hide behind navigation).

**5 top-level tabs**, each its own full-width screen:

1. **Worklist** — risk-rail + name + reason + risk badge rows, each
   with a "Start call" button that selects the member and switches to
   Member workspace.
2. **Member workspace** — member header + the existing 6 internal
   sub-tabs (Profile, Summary, Call Prep, Documentation, Next Best
   Actions, Care Gaps), unchanged internally, just full-width now.
3. **Dashboard** — existing KPI tiles restyled as larger stat cards,
   same click-to-drill-down behavior as today. Explicitly NOT adding
   the mockup's fabricated "↑12% vs last week" deltas or the
   acceptance-by-type/risk-mix bar charts — those need backend
   aggregation that doesn't exist, and this spec doesn't add it.
4. **Nurse Profile** — existing stats (calls handled/completed,
   actions accepted/rejected, documentation approved) + recent-calls
   list, full-width instead of a sidebar card.
5. **FHIR Sync** — existing search/import against the live FHIR test
   server, full-width instead of a sidebar card.

The collapsible/toggle-chevron feature on cards is dropped — it
existed to save space in a cramped sidebar that no longer exists once
each section is its own full-width screen.

## 5. Visual design system

Sharpened from the earlier Care Console pass after self-critique
against generic AI-default patterns (warm cream + italic serif reads
as templated). Kept: the provenance-rail *concept*, which is genuinely
subject-specific (a nurse needs to know both how urgent and how
verified information is). Changed: base palette (cooler, more
clinical) and type (dropped italic serif for names).

**Color** — two orthogonal semantic axes, never sharing a visual
channel:
- Base: `--paper: #EDF1F1` (cool clinical off-white, not warm cream),
  `--ink: #14201C`.
- Severity axis (real ER/EMS triage-tag colors), used on worklist
  risk-rails and risk badges: high `#C1442B`, medium `#B8790F`, low
  `#2F7A52`.
- Trust/provenance axis, used on card left-borders + tags: AI-drafted
  `#5B4B8A` (violet, dashed border), system-verified `#0F6F63` (teal,
  solid border), nurse-approved `var(--ink)` (solid border).
- Full dark-mode equivalents for all of the above, so dark-mode users
  aren't regressed (same approach as the earlier CSS pass — derived,
  not just inverted).

**Type** — system font stacks only (no external font requests, matches
the project's existing zero-network-dependency rule):
- Patient/nurse names: upright Georgia serif (NOT italic) — reads as a
  formal chart entry, not editorial prose.
- Risk scores, timestamps, IDs, counts: monospace (ui-monospace/
  Consolas stack) — "read off a device" precision, reserved for actual
  data so names stay humane.
- Everything else (body, labels, buttons): system sans stack.

**Layout**: single full-width screen at a time (§4). Worklist rows use
hairline card borders + risk-rail, justified by real information
density needs of a triage list, not decorative hairlines.

**Signature**: the dual-axis color grammar itself — severity color
lives on the left rail of worklist rows/badges, trust color lives on
card borders elsewhere in the app. These two channels never compete
for the same pixel, so a nurse can always read both "how urgent" and
"how verified" independently at a glance. This is the one deliberate,
subject-specific design bet; everything else stays quiet around it.

## 6. Component structure

```
src/
  main.jsx                 - entry point, mounts <App/>
  App.jsx                  - top bar, tab strip, escalation banner, screen router
  api.js                   - fetch wrapper (base URL resolution matches
                              today's ?api= override + localhost detection)
  hooks/
    useAuth.js              - session state, login/logout, sessionStorage
                              (mirrors current authHeader approach 1:1)
    useApi.js               - authenticated fetch + 401 -> forced logout
    useNurse.js              - current nurse id + switcher, sessionStorage
  components/
    LoginGate.jsx
    Header.jsx
    EscalationBanner.jsx
    ScreenTabs.jsx
    screens/
      WorklistScreen.jsx
      MemberWorkspaceScreen.jsx
        tabs/ProfileTab.jsx, SummaryTab.jsx, CallPrepTab.jsx,
             DocumentationTab.jsx, NextBestActionsTab.jsx, CareGapsTab.jsx
      DashboardScreen.jsx
      NurseProfileScreen.jsx
      FhirSyncScreen.jsx
    shared/
      RiskBadge.jsx, ProvenanceTag.jsx, ActionRow.jsx, Loading.jsx
  styles/
    tokens.css              - the color/type tokens from §5 as CSS
                              custom properties (light + dark)
    index.css                - global styles built on those tokens
```

`ProvenanceTag`/card-border classes and `RiskBadge` are the two shared
primitives that encode the signature dual-axis grammar — every screen
composes from these rather than re-implementing color logic.

## 7. Data & auth handling

Auth stays HTTP Basic exactly as today: `useAuth` builds the `Basic
<base64>` header from the login form, stores it in `sessionStorage`
under the same key the current app uses (so no backend/session-model
change), and `useApi` attaches it to every request. A 401 response
anywhere triggers forced logout + redirect to the login screen, same
as today's `requireLogin()`.

## 8. Deployment

Same Render Blueprint (`render.yaml`), same 3 services. `rootDir:
frontend` stays as-is (the React project replaces the file contents in
place, same directory). Only two fields on the `poc-app-frontend`
static-site service change:
- `buildCommand`: `"true"` (current no-op) → `"npm install && npm run
  build"`
- `staticPublishPath`: `.` (current — serves `frontend/index.html`
  directly) → `dist` (Vite's default build output directory)

No new services, no new environment variables. `ALLOWED_ORIGINS`,
`DEMO_USERNAME`, `DEMO_PASSWORD`, `GROQ_API_KEY` on the backend service
are all untouched.

## 9. Migration approach

`frontend/index.html` and its current deployment are replaced in
place (confirmed with user — not a side-by-side cutover). The React
project is scaffolded directly into `frontend/`, replacing the
single-file app. Git history for the old file is preserved by normal
commit history; no separate archive step needed.

## 10. Open risks

- **Scope size**: porting ~1200 lines of template-string-driven logic
  (dual-agent call prep rendering, SOAP documentation approve-flip,
  FHIR search/import, dashboard drill-down) into ~20 components is the
  single biggest risk to underestimate. The implementation plan should
  sequence this screen-by-screen, not as one big-bang PR.
- **Visual regression**: since this also changes the visual system
  (§5) at the same time as the framework, there's no pixel-identical
  "before/after" to diff against — verification has to be manual
  (open each screen, compare against this spec's description) rather
  than automated screenshot diffing, since no baseline exists.
