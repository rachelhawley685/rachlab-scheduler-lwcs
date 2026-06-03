# Scheduler LWCs — TODO

> Last updated: 2026-06-03

## Active

- Comments not yet flowing to review screen (under investigation; not blocking v1.1 ship)
- Push to GitHub repo (`rachelhawley685/rachlab-scheduler-lwcs`) for Solutions Central "Made with AI" submission

## Backlog

- Photo upload component for review screen
- Optional skills filter on workTypeGroupPicker
- Theme variants (dark mode opt-in)

## Done

- **v1.1 release (2026-06-03)** — Made with AI submission
  - `SchedulerReviewController` Apex (translation-aware name + icon resolution)
  - `schedulerReviewScreen` polish — work type name + icon, duration, areas of interest, comments textarea
  - `appointmentSlotPicker` confirmed production-ready in flow context
  - All "Made with AI" materials updated (README, Solutions Central post, short post, Quick Start, Deployment, Install)
- **v1.0 (May 2026)** — Initial release; 5 LWCs + 2 flows; Datasite multilingual demo
- **workTypeGroupPicker** — complete, deployed, used in Datasite multilingual demo

---

## Context

LWC components for Salesforce Scheduler flows (not FSL). Promoted from Datasite project. Related: `project_scheduler_lwc` and `project_datasite` memories. Reference: `reference_salesforce_scheduler` (Scheduler ≠ FSL — separate products with overlapping objects).

Built collaboratively with Claude Code. Brainstorm artifacts in `.superpowers/brainstorm/`, design specs in `Docs/superpowers/specs/`.
