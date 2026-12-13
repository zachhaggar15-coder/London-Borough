# London decision-tools roadmap

The December pass covers existing London features and four new public routes.
Room and commute figures retain their dates and limitations; no fresh rental
listing data is claimed. No new paid integrations or network-wide expansion.

| Item | Implementation |
| --- | --- |
| 1 | /guides/two-workplaces-one-room-budget: Marylebone + Bank, £950 per room, 35 minutes each; static model and editable inputs, no substitute strict matches |
| 2 | /guides/room-vs-studio-monthly-cost: compare user-entered recurring costs, no double-counting bundled bills |
| 3 | /guides/first-london-flatshare-budget: three fictional worked examples, salary link and printable viewing worksheet |
| 4 | /compare/bermondsey-vs-elephant-castle: room estimates and dated TfL route evidence specific to a flatshare decision |
| 5 | /commute/fewer-changes: verified stop-to-stop examples ranked by changes for the route shown |
| 6 | Rent model type, scope and source date; area-to-hub journey estimate type, model date and TfL caching caveat |
| 7 | Mobile list and filters come first; map opens on demand and remains side by side on desktop |
| 8 | Finder/shortlist links contain only public area IDs and rent type; older links strip input state before rendering; recipient routes noindex |
| 9 | New per-area compromise explanations and scored single-filter suggestions; never auto-relax a constraint |
| 10 | Consent-gated action analytics with allowlisted fields, page-view queries stripped, reporting runbook updated |
| 11 | Both commute caps, budget unit, and rent type displayed alongside results |
| 12 | /salary now links to relevant comparison and affordability scenarios |
| 13 | Kilburn and Wood Green profiles show dated room evidence and checked Bakerloo/Piccadilly route examples |
| 14 | Wimbledon vs Putney shows cheaper rent separately from commute by destination, including ties |
| 15 | Home starts with a labelled fictional Marylebone, 35 minutes, £950/room scenario, with Load example and Clear filters controls |

Tests to repeat before release: `npm test`, `npm run typecheck`, ESLint on
changed files, `npm run build`, HTTP smoke of each new or targeted route,
sitemap/noindex and legacy share redirects. In browser QA, test the example,
calculator (including some/all bills), phone map toggle, and private sharing.
GA4 needs existing opt-in and an actual configured reporting property.
