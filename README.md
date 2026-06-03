# RachLab Scheduler LWCs

> **Status:** v1.1 — Production-ready
> **Last updated:** 2026-06-03
> **Built by:** Rachel Hawley, Principal Solution Engineer — Field Service
> **Made with AI:** Built collaboratively with Claude Code (Anthropic)

---

**Custom Lightning Web Components that replace the out-of-the-box Salesforce Scheduler UI** with a polished, accessible, translation-ready experience.

Designed for the Salesforce SE community to accelerate customer demos and production implementations.

---

## What This Is

A complete set of LWCs and flows that replace OOTB Salesforce Scheduler screens:

- **Better UX** — Card-based work-type selection, visual calendar slot picker, polished review screen
- **Translation-aware** — Resolves WorkTypeGroup data translations correctly (OOTB is unreliable here)
- **Customization-ready** — Open source, SLDS 2 styling hooks, easy to extend
- **Two complete flows** — Inbound (customer-initiated) and Outbound (rep-initiated)

---

## What's Included

### Lightning Web Components

| Component | Purpose | Replaces |
|-----------|---------|----------|
| **workTypeGroupPicker** | Card-based Work Type Group selector with inline AdditionalInformation checkboxes and Comments textarea | `runtime_appointmentbooking:lwrWorkType` |
| **appointmentSlotPicker** | Calendar-based slot picker with timezone awareness, day strip, and grouped time slots | `runtime_appointmentbooking:lwrTimeSlot` |
| **schedulerReviewScreen** | Confirmation card showing date, time, work type (with icon), duration, areas of interest, and pre-filled comments | Custom — no OOTB equivalent |
| **slotCalendar** | Calendar grid view (supporting component) | N/A |
| **slotTimeGroup** | Time slot grouping logic (supporting component) | N/A |

### Flows

| Flow | Use Case | Entry Point |
|------|----------|-------------|
| **RachLab_Scheduler_Inbound** | Customer-initiated scheduling | Experience Cloud booking page |
| **RachLab_Scheduler_Outbound** | Rep-initiated scheduling from Contact record | Contact record action |

### Apex Controllers

- `WorkTypeGroupPickerController` — Queries WorkTypeGroup records with translation support
- `SchedulerReviewController` — Resolves work-type name + icon and resource name for the review screen (translation-aware)
- `SchedulerSlotService` — Slot availability and booking logic
- 75–92% test coverage across all classes

### Custom Metadata

- `Icon_Name__c` on WorkTypeGroup — SLDS icon names for visual display

---

## Quick Start

```bash
# 1. Authorize your org
sf org login web --set-default --alias my-scheduler-org

# 2. Deploy everything
sf project deploy start --source-dir force-app --target-org my-scheduler-org --test-level NoTestRun

# 3. Populate icon names on WorkTypeGroup records
# Run the anonymous Apex in QUICK_START.md Step 2

# 4. Activate the flows
# Setup → Flows → Activate both RachLab flows

# 5. Wire to your UI
# See QUICK_START.md for Experience Cloud or Contact action setup
```

**Full deployment guide:** [DEPLOYMENT.md](./DEPLOYMENT.md)
**5-minute install:** [QUICK_START.md](./QUICK_START.md)

---

## Why Use This Instead of OOTB?

| Feature | OOTB Scheduler | RachLab Scheduler LWCs |
|---|---|---|
| **Work Type Selection** | Dropdown list | Card-based with icons and descriptions |
| **AdditionalInformation** | Separate screen / modal | Inline expand within selected card |
| **Translation Support** | Unreliable for WorkTypeGroup | Full data translation resolution via Apex |
| **Calendar View** | Basic list | Visual grid, grouped time slots, timezone-aware |
| **Review Screen** | None | Polished confirmation card with all booking details |
| **Customization** | Managed package, limited | Open source, fully customizable |

---

## What's New in v1.1

- **`schedulerReviewScreen` is fully wired.** Work-type name + icon, duration, resource name, areas of interest, and a pre-filled comments textarea all render correctly. New `SchedulerReviewController` Apex resolves names and icons (translation-aware) so the flow only needs to pass IDs.
- **`appointmentSlotPicker` is production-ready.** Self-callout to the Scheduler REST API works in flow context.
- **Comments flow end-to-end.** Notes typed on the topic page pre-fill the review screen's comments textarea and persist to `ServiceAppointment.Comments`.
- **Polished icons.** Review screen now uses each WorkTypeGroup's own SLDS icon (no more generic Case icon).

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

## Customization Guide

### Change Card Styling
Edit `workTypeGroupPicker.css` to match your brand colors and layout. All values use SLDS 2 global styling hooks (`--slds-g-color-*`).

### Add Custom Fields to Review Screen
Modify `schedulerReviewScreen.html` and `.js` to display additional ServiceAppointment or WorkOrder fields.

### Extend Flow Logic
Open the flows in Flow Builder and add decision logic, integrations, or notifications. The flows use `c:` namespace components — easy to fork.

### Replace Icons
Update `Icon_Name__c` on WorkTypeGroup records with any SLDS icon name from [Lightning Design System](https://www.lightningdesignsystem.com/icons/).

---

## Testing

All Apex classes include test coverage:

- `WorkTypeGroupPickerControllerTest` — 92% coverage
- `SchedulerReviewControllerTest` — 75% coverage (en_US-only branch is not exercisable in test context)
- `SchedulerSlotServiceTest` — 90% coverage

Run tests after deployment:

```bash
sf apex run test --target-org my-scheduler-org --test-level RunLocalTests
```

---

## Made with AI

This project was built collaboratively with **[Claude Code](https://www.anthropic.com/claude-code)** (Anthropic) over a series of paired sessions. The pattern: AI proposes, human verifies in the org, ship together.

### Tools and skills used

| Tool / skill | Where it helped |
|---|---|
| **Claude Code** (Anthropic) | Primary pairing surface — Apex, LWC, Flow XML authoring; iterative debugging across LWC ↔ Flow ↔ Apex boundaries |
| **bmad-brainstorming** | Component design exploration before any code — used to align on the card-based picker pattern, the inline-expand UX, and the review-screen layout. Three brainstorm sessions captured in `.superpowers/brainstorm/`. |
| **superpowers/test-driven-development** | Apex test scaffolding for both controllers — failing test first, then implementation |
| **superpowers/systematic-debugging** | Used when the appointmentSlotPicker REST callout failed in flow context but worked in Anonymous Apex — traced data flow layer by layer until the session/CORS root cause was clear |
| **superpowers/writing-plans** | Multi-step component specs (see `Docs/superpowers/specs/`) for each LWC before implementation |
| **sf-lwc-design** + **sf-lwc-styling** | SLDS 2 styling hooks, theme-safe global tokens, accessibility patterns |
| **sf-soql** + **sf-apex** | SOQL optimization (translation table queries, bulkification) and Apex code review |
| **sf-flow** | Flow XML structure, `processType=Appointments`, screen wiring, stage variables |

### What humans owned

- Every design call (which OOTB component to replace, what UX to ship)
- All testing in the actual demo org (`scheduler-demo` / `bh@fy26.sched.demo`)
- Customer-fit decisions (Datasite multilingual demo, Topcon scheduler hooks)
- Final verification before each deployment

### What AI accelerated

- Translation pattern discovery (querying `WorkTypeGroupDataTranslation` directly when SOQL doesn't resolve translations)
- Flow XML authoring (tedious by hand, AI generates and validates)
- Apex test scaffolding to hit 75%+ coverage
- Cross-component refactoring (renaming an `@api` property without breaking consuming flows)
- Debugging across boundaries (LWC console errors → Apex stack → Flow runtime)

The brainstorm artifacts (`.superpowers/brainstorm/`) and design specs (`Docs/superpowers/specs/`) are checked in so you can see how each component was scoped before code.

---

## Built With

- **LWC** (ES modules, SLDS 2 styling)
- **Apex** (bulkified queries, proper test coverage)
- **Salesforce Scheduler** (API version 62.0)
- **Custom Labels** for i18n support

---

## Additional Resources

- **[Quick Start](./QUICK_START.md)** — 5-minute install
- **[Deployment Guide](./DEPLOYMENT.md)** — Full step-by-step setup
- **[Install from ZIP](./INSTALL_FROM_ZIP.md)** — For ZIP-based install with troubleshooting
- **[Salesforce Scheduler Docs](https://help.salesforce.com/s/articleView?id=sf.scheduler_overview.htm)**
- **[SLDS Design System](https://www.lightningdesignsystem.com/)**

---

## Contributing

Found a bug? Have an enhancement? Contributions welcome.

1. Fork the repo
2. Create a feature branch
3. Submit a PR with a clear description

---

## License

Provided as-is for the Salesforce SE community. Modify, extend, and share with your customers.

---

## Support

**Built by:** Rachel Hawley, Principal SE — Field Service
**Questions?** Reach out via Slack or Chatter
**Want to collaborate?** Let's build more RachLab assets together.

---

**RachLab** — Production-ready Salesforce components for SEs, by SEs.
