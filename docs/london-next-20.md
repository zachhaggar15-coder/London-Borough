# London next-20 release ledger

This release is a bounded first version, not an automated live data or email service. It does not buy anything, request an external account, collect an email, send personal inputs, or promise live fares, rooms, lifts or school places.

| # | Shipped slice | Validation or limitation |
|---|---|---|
| 1 | /planning/office-travel | 2/3/5 schedule, user actual fare, optional verified cap, annual and monthly |
| 2 | /travel/step-free | Station-specific example, official live-planner links, lift and boarding checklist; no clearance |
| 3 | /travel/late-shift | Friday/Saturday Night Tube and dated N63 lookup; not real-time |
| 4 | /travel/cycling | A/B cycling times including door/locking and TfL parking checklist |
| 5 | /planning/moving-cash | Actual unpaid move-in amounts, no expected refunds offset or legal cap |
| 6 | /planning/rent-travel-break-even | Actual monthly gap, break-even journey budget and impossibility case |
| 7 | /planning/campus-budget | KCL Strand, UCL Bloomsbury, student fare source, personal figures not sent |
| 8 | /travel/three-destinations | Three strict independent caps/actual measured times; no place lookup with personal addresses |
| 9 | /area-evidence/parks-and-running | Three checked parks, linked from relevant area guides; no guessed distance |
| 10 | /area-evidence/free-facilities | Three Southwark facilities, sourced eligibility and restrictions |
| 11 | /planning/saved-area-review | Opt-in on-device due date, current vs last saved model, optional generic monthly ICS; no email/push |
| 12 | /planning/viewing-notes | On-device notes, optional JSON export, clear; not encrypted storage |
| 13 | /planning/compare-flats | Local-only A/B recurring costs and travel minutes, explicit save/reset |
| 14 | /travel/ranking-sensitivity | Existing score function and reviewed-only real sample, before/after one assumption |
| 15 | /travel/tube-alternatives | Verified bus-first/no-Tube sample filters; no full live routing engine |
| 16 | /area-evidence | Freshness and source scope, no score inflation or build-date backfilling |
| 17 | /travel/waterloo-commuter-towns | Woking, Walton-on-Thames, Weybridge; official rail links, no inferred rent/fare |
| 18 | /area-evidence/housing-stock | ONS all London dwellings in 2011/2021; documented rounded remainder; not listings |
| 19 | /area-evidence/walking-barriers | Four path-specific slopes, steps and paving notes with sources; not accessibility certification |
| 20 | /area-evidence/room-rent-snapshots | Q2/Q3 published Inner London asking rents and London publication samples (almost 150,000 and 103,000 ads); no invented inner sample, no thin postcode estimates |

The site maps list the public tools but no saved input, note, export, or review URL contains personal data. Optional analytics behaviour was not expanded for these pages. Sources were reviewed on 13 December 2026; data/reporting periods remain separately stated.
