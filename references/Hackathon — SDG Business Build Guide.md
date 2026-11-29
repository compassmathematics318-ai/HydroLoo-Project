# SDG Business Build Guide

*HydroLoo • Team working material • 29 November 2026 • Draft for verification*

## Purpose and deliverables

This team-adapted guide translates the provided submission screenshot into an actionable HydroLoo build and hand-in. It is not an organizer-issued rulebook. The screenshot calls for one primary SDG (14, 6 or 12), one official target, an independently live and properly hosted mobile app **and** website, and one team ID for the whole submission.

HydroLoo selects SDG 6, Target 6.b, and two North American case-study localities. Use the companion Reference for source details, Research Starting Points JSON for structured citations, and Team Template for the actual hand-in. Do not submit unresolved placeholders as completed evidence.

## 1. Goal and target

**Primary SDG:** 6 — Clean Water and Sanitation. **Official target:** 6.b — Support and strengthen the participation of local communities in improving water and sanitation management. [UN Goal 6](https://sdgs.un.org/goals/goal6) (E6).

**Indicator 6.b.1:** Share of local administrative units with operational policies and procedures for community participation in water and sanitation management (E7). HydroLoo's prototype metrics are not this official indicator.

**Why:** HydroLoo proposes to make service information and a resident-to-operator feedback workflow more accessible. It can support participation, not establish policy adoption or certify water safety.

Deliver: target code, wording, official link and clear explanation of the participation workflow.

## 2. Place and people

**Waterloo, Ontario, Canada** — English; residents, municipal distribution staff and regional water personnel. Existing regulated distribution, reporting and issue channels provide an established-service comparison (E1–E4, S1).

**Tegucigalpa, Distrito Central, Honduras** — Spanish; residents, especially households vulnerable to intermittent service, community groups and utility personnel. The 2019 appraisal documents historical supply constraints and unequal impacts (E5). Current neighborhood conditions need verification.

These are proposed case-study communities, not confirmed participants or pilot partners. Honduras is in Central America, geographically part of North America.

Deliver: define the users, community boundaries and languages. Record how people were selected and whether they were consulted.

## 3. Evidence

Use the Reference evidence table (E1–E7; supplemental S1). Every research claim should have finding, source URL, date, place, publisher, method, limitations and classification. E1 is an inaccessible original URL with indexed evidence; S1 is a usable official alternative. E5 is historical, not current.

Record real interviews only with consent and dates, or confirm that none took place. Distinguish evidence from assumptions; test the following:

| Hypothesis | Test / disconfirming evidence |
| --- | --- |
| Consolidated notices help residents plan. | Compare task completion and comprehension with existing public channels. |
| Residents will use a digital request workflow. | Interview residents; test uptake, trust, accessibility and language barriers. |
| Structured reports help operators. | Ask operators to triage identical cases with and without the prototype; measure time and usefulness. |
| A shared schema can support both cities. | Test real, permissioned records and identify incompatible fields or missing data. |
| Status updates encourage meaningful participation. | Pilot with community partners and assess follow-up and resolution, not just clicks. |
| An institution might pay to sustain the service. | Interview potential purchasers and test budget, procurement and willingness to pay. |


## 4. What people do now

| Method | Who | Strength | Gap to investigate | Source |
| --- | --- | --- | --- | --- |
| Asset inventory and planned rehabilitation | Municipal infrastructure teams | Supports renewal prioritization | Whether resident reports complement planning | E1, E2, S1 |
| Regulated water monitoring and issue guidance | Region and City of Waterloo | Provides testing, reporting and public alerts | Whether a supplementary interface improves access | E3 |
| Published monitoring and planning reports | Region, planners, public | Provides documented reporting | Whether residents can locate and understand relevant data | E4 |
| Rationing and infrastructure/governance improvement | Tegucigalpa households and authorities | Manages constrained supply; appraisal proposes system improvements | Current status, local information channels and community needs require confirmation | E5 |


## 5. Our decision

Water services depend on infrastructure, reliable information and meaningful local participation. Waterloo already provides monitoring and public information; Tegucigalpa's historical appraisal identifies intermittent supply and uneven access. HydroLoo tests whether a common interface for reading notices, submitting concerns and tracking responses can complement existing systems (E1–E7). The sources establish context, not proof of an unmet digital need.

Proposed core task: import a fictional advisory record, validate its required fields and freshness, display it to a resident, allow a related request, and let an operator acknowledge/respond so the resident can track status. Verify actual implemented steps before claiming completion.

HydroLoo does not treat water, diagnose contamination, certify potability, replace official notices, guarantee supply schedules or measure official SDG progress. Demo data must be visibly fictional; unknown fields must not silently become zero, safe or resolved. Direct users to authoritative local notices and utility channels. Do not collect real personal information in the demo.

**Business hypothesis:** residents are primary users; utility operators are operational users; municipalities, utilities or development organizations could be customers or payers. Institutional subscriptions or sponsorship could fund hosting, maintenance, security, localization and support; no willingness to pay, cost model or partnership has been validated.

**Evaluation:** compare task success, completeness, time, errors and operator usefulness with existing workflows. A successful synthetic demo proves only the tested software behavior.

## 6. Build

Use the actual repository as the source of truth. The website and the mobile app must each have their own working access evidence as required by the screenshot; a responsive website alone should not be assumed to meet the mobile requirement.

- Document one complete input → validation → saved result workflow.
- Record fictional filenames, example records and a data dictionary for every field: type, unit, required status, allowed values, missing behavior and origin.
- Recommended locale defaults: America/Toronto and America/Tegucigalpa; CAD and HNL if monetary fields exist; English and Spanish; ISO 8601 timestamps with offsets. Confirm implementation.
- Specify unknown, duplicate and outdated-record behavior and ensure failure is visible.
- Record actual privacy, consent, deletion and safety boundaries; avoid real personal data in demo mode. Use no secrets in README or exports.
- Add public website and independent mobile app URLs, tested devices and browsers, demo instructions, repository and exact final version, source attributions and licences.

## 7. Tests

| Case | Input | Expected result | Observed / evidence |
| --- | --- | --- | --- |
| Normal | Valid synthetic advisory + resident request | Record visible; request saved; status retrievable | PENDING — run and record screenshot/log |
| Missing data | Required field absent; optional field unknown | Required field flagged/rejected; optional unknown shown explicitly | PENDING |
| Failure | Invalid file, network error or unauthorized action | Readable error; no false success; no partial corruption or access leak | PENDING |
| Duplicate / stale | Same stable ID twice; older timestamp | Deterministic duplicate policy; stale flag, no silent replacement | PENDING |
| Accessibility / weak connection | Keyboard, screen reader, narrow viewport, slow/offline network | Labels, visible focus, contrast, reflow and honest retry state | PENDING |


Record input, expected result, observed result and evidence for every case. Include device/browser, timestamp, keyboard navigation, screen-reader labels, contrast, small-screen layout and slow-connection checks. Measure task completion, validation accuracy on known synthetic cases and persistence only where observed.

**Unproven impact:** no claim of improved water quality, availability, public health or indicator 6.b.1. Next consult residents, City and Region water staff, Distrito Central / UMAPS representatives, community organizations and accessibility or water-quality specialists.

## Hand-in checklist

- [ ] One team ID; title; contributor names and roles.
- [ ] Evidence table, official target and assumptions; interview disclosure.
- [ ] Exact filenames, schema and demo-safe access instructions.
- [ ] Independently live mobile app and website; open both on tested devices.
- [ ] Repository/archive, final commit or version, credits and AI use.
- [ ] Observed tests, screenshots/logs and realistic limitations.
- [ ] Fallback demonstration with captions/text (does not substitute for the hosted app and site).
- [ ] Midpoint next step, final timestamp with time zone, correction policy/history, ownership/reuse/pilot agreements.

## Research sources

- **E1** — [2024 Asset Management Report Card: Water Distribution](https://www.waterloo.ca/en/government/resources/Documents/Asset-Management-Cards-2024/WaterDistribution_2024AssetMgmt_ReportCard_8.5x11_AODA-compliant.pdf), City of Waterloo; 2024; accessed 2026-11-29. Indexed extract, p. 2. Status: indexed extract only; direct URL unavailable.
- **E2** — [Asset management](https://www.waterloo.ca/council-and-city-administration/budget-and-financial-reports/asset-management), City of Waterloo; undated live page; accessed 2026-11-29. Water distribution; Asset management approach. Status: verified direct.
- **E3** — [Drinking water quality](https://www.waterloo.ca/water-utilities/water-quality/drinking-water-quality/), City of Waterloo; undated live page; accessed 2026-11-29. How we manage water quality; Check a water issue; Annual water quality reports. Status: verified direct.
- **E4** — [Water and wastewater reports and plans](https://www.regionofwaterloo.ca/programs-and-services/water-and-wastewater/reports-and-plans/), Region of Waterloo; undated live page; accessed 2026-11-29. Reports; Water Quality Reports; Water Summary Reports. Status: verified direct.
- **E5** — [Tegucigalpa Water Supply Strengthening Project (P170469), PAD3300](https://documents1.worldbank.org/curated/en/107461561946479829/pdf/Honduras-Tegucigalpa-Water-Supply-Strengthening-Project.pdf), World Bank / International Development Association; 2019-05-30; accessed 2026-11-29. Printed pp. 14, 17; paragraphs 5–8 and 19–23. Status: verified direct.
- **E6** — [Sustainable Development Goal 6](https://sdgs.un.org/goals/goal6), United Nations DESA; undated live page; accessed 2026-11-29. Targets and Indicators: 6.b. Status: verified direct.
- **E7** — [SDG Indicators: Metadata repository, Goal 6 / Target 6.b](https://unstats.un.org/sdgs/metadata/?Goal=6&Target=6.b), United Nations Statistics Division; undated live page; accessed 2026-11-29. Goal 6, Target 6.b, Indicator 6.b.1. Status: verified direct.
- **S1** — [2026 Infrastructure Report Card: Water distribution](https://www.waterloo.ca/media/vqtno5pl/water-distribution-infrastructure-report-card-2026.pdf), City of Waterloo; 2026; accessed 2026-11-29. pp. 1–3; linked from E2. Status: verified direct.
