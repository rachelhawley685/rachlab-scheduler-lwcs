# RachLab Scheduler LWCs

**Custom Lightning Web Components for Salesforce Scheduler — v1.1**
**Made with AI** — built collaboratively with Claude Code (Anthropic)

---

## What It Does

Replaces OOTB Scheduler UI with polished, customizable components:

- Card-based Work Type selection with icons and inline expand
- Visual calendar appointment picker with timezone awareness
- Polished review screen (work type, duration, areas of interest, comments pre-fill)
- Full translation support for WorkTypeGroup
- 2 ready-to-use flows (Inbound + Outbound)

Perfect for customer demos and production implementations.

---

## What's New in v1.1

- `schedulerReviewScreen` fully wired (work type name + icon, duration, comments pre-fill)
- New `SchedulerReviewController` Apex (translation-aware name/icon resolution)
- `appointmentSlotPicker` production-ready
- Comments flow end-to-end (topic page → review → ServiceAppointment.Comments)

---

## What's Included

- 5 custom LWC components
- 2 complete flows (customer-initiated + rep-initiated scheduling)
- 3 Apex controllers with 75–92% test coverage
- Brainstorm artifacts and design specs (`.superpowers/brainstorm/`, `Docs/superpowers/specs/`)
- Full deployment guides

---

## Made with AI

Built using **Claude Code** (Anthropic) with these tools and skills:

- `bmad-brainstorming` — design exploration before code
- `superpowers/test-driven-development` — Apex test scaffolding
- `superpowers/systematic-debugging` — root-cause tracing across LWC ↔ Flow ↔ Apex
- `superpowers/writing-plans` — multi-step component specs
- `sf-lwc-design`, `sf-lwc-styling`, `sf-soql`, `sf-apex`, `sf-flow` — Salesforce-specific skills

**AI accelerated:** flow XML authoring, translation discovery, Apex tests, debugging.
**Human owned:** design decisions, demo-org testing, customer-fit calls, final verification.

---

## Quick Start

1. Download ZIP (or clone)
2. Extract and deploy: `sf project deploy start --source-dir force-app`
3. Follow `QUICK_START.md` for setup (5 minutes)

---

## Use Cases

**For SEs:** Customer demos, multi-language POCs, Scheduler training
**For Customers:** Production scheduling flows, branded booking experiences

---

## Download

**[RachLab-Scheduler-LWCs.zip]**

Includes: components, flows, Apex, brainstorm/spec artifacts, and complete documentation.

---

## Support

**Questions?** Reach out to Rachel Hawley on Slack

**Tags:** `scheduler` `lwc` `demo-assets` `custom-ui` `rachlab` `made-with-ai` `claude-code`

---

**RachLab** — Production-ready Salesforce components for SEs, by SEs.
**Built by Rachel Hawley, Principal SE — Field Service**
