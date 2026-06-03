# RachLab Scheduler LWCs — Custom Scheduling Components for Salesforce Scheduler

**Category:** Demo Assets > Scheduler
**Asset Type:** Lightning Web Components + Flows
**Author:** Rachel Hawley, Principal SE — Field Service
**Last Updated:** June 2026
**Version:** 1.1
**Made with AI:** Built collaboratively with Claude Code (Anthropic)

---

## What This Is

A complete set of **production-ready Lightning Web Components** that replace the out-of-the-box Salesforce Scheduler UI with a polished, customizable experience. Includes **5 custom LWCs** and **2 ready-to-use flows** for inbound (customer-initiated) and outbound (rep-initiated) scheduling.

**Perfect for:** Customer demos, POCs, and production implementations requiring custom Scheduler UI.

---

## Made with AI

This is a **"Made with AI"** submission. The components and flows were built collaboratively with **[Claude Code](https://www.anthropic.com/claude-code)** (Anthropic) over a series of paired sessions, using:

- **bmad-brainstorming** — design exploration before code (3 sessions captured in `.superpowers/brainstorm/`)
- **superpowers/test-driven-development** — Apex test scaffolding for both controllers
- **superpowers/systematic-debugging** — root-cause tracing across LWC ↔ Flow ↔ Apex boundaries
- **superpowers/writing-plans** — multi-step component specs (`Docs/superpowers/specs/`)
- **sf-lwc-design / sf-lwc-styling** — SLDS 2 token system + accessibility
- **sf-soql / sf-apex / sf-flow** — query optimization, bulkification, flow XML

**What AI accelerated:** flow XML authoring, translation pattern discovery, Apex test scaffolding, cross-component refactoring, multi-layer debugging.

**What human owned:** every design decision, testing in the demo org, customer-fit calls, final verification before each deployment.

The pattern: **AI proposes, human verifies, ship together.**

---

## Key Features

### Better UX Than OOTB
- Card-based Work Type selection with custom icons and inline expand
- Visual calendar appointment picker with timezone support
- Polished review/confirmation screen with comments pre-fill
- Mobile-responsive design using SLDS 2 styling

### Translation & i18n Support
- Resolves **WorkTypeGroup data translations** (OOTB is unreliable here)
- Custom Labels for all UI text — ready for multi-language demos

### Customization-Ready
- Open source — edit styling, add fields, extend logic
- Clean code with 75–92% test coverage
- SLDS 2 styling hooks for easy brand matching

---

## What's Included

| Component | Purpose |
|-----------|---------|
| **workTypeGroupPicker** | Card-based selector with icons, descriptions, and inline AdditionalInformation checkboxes |
| **appointmentSlotPicker** | Calendar view with grouped time slots and timezone awareness |
| **schedulerReviewScreen** | Polished confirmation card with date/time, work type + icon, duration, areas of interest, pre-filled comments |
| **slotCalendar** | Calendar grid component (supporting) |
| **slotTimeGroup** | Time slot grouping logic (supporting) |
| **RachLab_Scheduler_Inbound** | Complete flow for customer-initiated scheduling (Experience Cloud) |
| **RachLab_Scheduler_Outbound** | Complete flow for rep-initiated scheduling (Contact record action) |
| **Apex Controllers** | `WorkTypeGroupPickerController`, `SchedulerReviewController`, `SchedulerSlotService` (with tests) |

---

## What's New in v1.1

- **`schedulerReviewScreen` is fully wired.** Work-type name + icon, duration, resource name, areas of interest, and a pre-filled comments textarea all render correctly.
- **New `SchedulerReviewController` Apex** resolves names and icons (translation-aware) so flows only need to pass IDs.
- **`appointmentSlotPicker` is production-ready.** REST callout pattern works in flow context.
- **Comments flow end-to-end** from topic page → review → `ServiceAppointment.Comments`.
- **Polished icons** — review screen uses each WorkTypeGroup's own SLDS icon.

---

## Quick Start

### Prerequisites
- Salesforce Scheduler enabled in target org
- WorkTypeGroup records configured
- Salesforce CLI installed

### Deployment (5 minutes)
1. Download the ZIP package below (or clone the repo)
2. Extract and navigate to the folder
3. Run:
   ```bash
   sf org login web --set-default
   sf project deploy start --source-dir force-app
   ```
4. Follow **QUICK_START.md** in the package for icon setup and flow activation

**Full documentation included:** `INSTALL_FROM_ZIP.md`, `DEPLOYMENT.md`, `README.md`

---

## Use Cases

### For SEs
- Customer demos requiring polished Scheduler UI
- Multi-language demos (translation support)
- Proof-of-concepts for Scheduler customization
- Training environments for new SEs

### For Customers
- Production-ready scheduling flows
- Branded booking experiences in Experience Cloud
- Rep-assisted scheduling from Contact records
- Custom appointment workflows

---

## Comparison: OOTB vs. RachLab

| Feature | OOTB Scheduler | RachLab Scheduler LWCs |
|---|---|---|
| **Work Type Selection** | Dropdown list | Card-based with icons |
| **AdditionalInformation** | Separate screen | Inline expand |
| **Translation Support** | Unreliable | Full data translation |
| **Calendar View** | Basic list | Visual grid |
| **Review Screen** | None | Polished confirmation card |
| **Customization** | Managed package | Open source |

---

## Technical Details

- **API Version:** 62.0
- **Language:** JavaScript (LWC), Apex
- **Test Coverage:** 75–92% on Apex classes
- **Dependencies:** Salesforce Scheduler (not Field Service Lightning — these are separate products)

---

## Download

**[Download RachLab-Scheduler-LWCs.zip]**

**Package Contents:**
- 5 LWC components
- 2 complete flows
- 3 Apex controllers with tests
- Custom metadata (`Icon_Name__c` field on WorkTypeGroup)
- Brainstorm artifacts and design specs (so you can see how each component was scoped)
- Complete documentation (`QUICK_START`, `INSTALL`, `DEPLOYMENT` guides)

---

## Documentation

All guides included:

- **`QUICK_START.md`** — 5-minute deployment guide
- **`INSTALL_FROM_ZIP.md`** — Step-by-step setup with troubleshooting
- **`DEPLOYMENT.md`** — Full architecture and customization details
- **`README.md`** — Project overview, "Made with AI" notes, use cases
- **`Docs/superpowers/specs/`** — Component design specs written before code
- **`.superpowers/brainstorm/`** — Brainstorm artifacts captured during the design phase

---

## Support & Contributions

**Questions?** Reach out to **Rachel Hawley** on Slack
**Found a bug?** Let Rachel know or submit an issue
**Want to contribute?** Enhancements and customizations welcome

---

## Tags

`scheduler` `lwc` `lightning-web-components` `custom-ui` `demo-assets` `field-service` `appointment-booking` `translation` `rachlab` `made-with-ai` `claude-code`

---

## Version History

**v1.1 (June 2026)** — Made with AI release
- New `SchedulerReviewController` Apex (translation-aware name + icon resolution)
- `schedulerReviewScreen` fully wired (work type name, icon, duration, areas of interest, pre-filled comments)
- `appointmentSlotPicker` production-ready (REST callout works in flow context)
- Comments flow end-to-end (topic → review → ServiceAppointment.Comments)
- Polished icons (uses WorkTypeGroup's own SLDS icon, not generic Case)
- "Made with AI" framing — full transparency on tools and workflow used

**v1.0 (May 2026)** — Initial release
- 5 custom LWC components
- 2 complete flows (Inbound + Outbound)
- Translation support for WorkTypeGroup
- Full documentation and deployment guides

---

## About RachLab

**RachLab** is a collection of production-ready Salesforce components built by Rachel Hawley for the SE community. All assets are open source, fully customizable, and designed to accelerate customer demos and implementations.

**Other RachLab Assets:**
- Get User Timezone (browser detection + address-based timezone enrichment)
- Manufacturing IDO Demo Factory (Field Service demo setup in 40 minutes)
- *(More coming soon)*

---

**Built by Rachel Hawley, Principal SE — Field Service**
**Made with AI — collaboratively with Claude Code**

*Production-ready Salesforce components for SEs, by SEs.*
