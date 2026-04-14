# Scheduler Review Screen — Design Spec

> **Project:** SFSLabs/Scheduler_LWCs
> **Org:** scheduler-demo (bh@fy26.sched.demo)
> **Flow position:** Between the slot picker screen and the `saveAppointment` action
> **Reference:** [UnofficialSF — Build Your Own Appointment Review Screen](https://unofficialsf.com/build-your-own-appointment-review-screen/)

---

## Problem Statement

The OOTB Scheduler review screen is a black box — it renders a generic form, collects values, and builds a JSON string for `saveAppointment`. It can't be styled, customized, or branded. Replacing it with a custom LWC lets us control the look, show exactly the fields we want, and match the polished slot picker we just built.

## Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Layout | Centered confirmation card with SLDS action icons | Clean, professional, matches booking UIs like Calendly |
| Icons | `lightning-icon` action icons (blue, purple, orange) | On-brand, no emojis, consistent with Salesforce UX |
| Comments | Textarea → `Description` field on ServiceAppointment | Simple, no new custom fields needed |
| JSON output | Built client-side in JS, no Apex needed | All data comes from flow variables |
| Component count | Single LWC, no children | Simple enough for one file |

## Layout

```
┌──────────────────────────────────────────┐
│                                          │
│              ✓ (green circle)            │
│       Confirm Your Appointment           │
│                                          │
│  ──────────────────────────────────────  │
│                                          │
│  🔵  Tuesday, April 14, 2026            │
│      3:30 PM – 4:00 PM · Eastern Time    │
│                                          │
│  🟣  AI Security Services               │
│      30 min                              │
│                                          │
│  🟠  Keith Dorsey                        │
│      Virtual                             │
│                                          │
│  ──────────────────────────────────────  │
│                                          │
│  Comments (optional)                     │
│  ┌──────────────────────────────────┐    │
│  │ Add any notes for your           │    │
│  │ appointment...                   │    │
│  └──────────────────────────────────┘    │
│  Saved to appointment description        │
│                                          │
└──────────────────────────────────────────┘

🔵 = action:new_event (blue)
🟣 = action:new_case (purple)  
🟠 = action:new_contact (orange)
```

## Component Architecture

### File Structure

```
force-app/main/default/lwc/
└── schedulerReviewScreen/
    ├── schedulerReviewScreen.js
    ├── schedulerReviewScreen.html
    ├── schedulerReviewScreen.css
    └── schedulerReviewScreen.js-meta.xml
```

Single LWC. No child components. No Apex.

## @api Contract

### Inputs (from flow variables)

| Property | Type | Flow Source | Purpose |
|---|---|---|---|
| `workTypeGroupId` | String | `{!WorkTypeGroupId}` | JSON output |
| `serviceTerritoryId` | String | `{!ServiceAppointment.ServiceTerritoryId}` | JSON output |
| `serviceResourceId` | String | `{!ServiceResourceId}` | JSON output |
| `selectedStartTime` | String | Slot picker output | Display + JSON output |
| `selectedEndTime` | String | Slot picker output | Display + JSON output |
| `selectedTimezone` | String | Slot picker output | Display + pass-through output |
| `parentRecordId` | String | `{!ServiceAppointment.ParentRecordId}` | JSON output |
| `appointmentType` | String | `{!ServiceAppointment.AppointmentType}` | Display + JSON output |
| `isAnonymousBooking` | Boolean | `{!ServiceAppointment.IsAnonymousBooking}` | JSON output |
| `schedulingPolicyName` | String | Flow variable | JSON output |
| `workTypeName` | String | Slot picker or flow variable | Display only |
| `resourceName` | String | Flow variable | Display only |
| `duration` | String | Slot picker or flow variable | Display only (e.g., "30 min") |
| `serviceResources` | String | Flow variable | Pass-through output |

### Outputs (to flow → saveAppointment action)

| Property | Type | Destination | Purpose |
|---|---|---|---|
| `serviceAppointmentFields` | String | `saveAppointment` input | JSON string with all SA fields |
| `selectedTimezone` | String | `saveAppointment` input | Pass-through from slot picker |
| `serviceResources` | String | `saveAppointment` input | Pass-through from slot picker |

## Feature Details

### 1. Confirmation Header

- Green circle with white checkmark icon at top center
- "Confirm Your Appointment" heading below
- Purely visual — sets the tone

### 2. Detail Rows

Three rows, each with a colored SLDS action icon circle (36px) and two lines of text:

**Row 1 — Date/Time (blue, `action:new_event`):**
- Line 1: Full date — e.g., "Tuesday, April 14, 2026"
- Line 2: Time range + timezone — e.g., "3:30 PM – 4:00 PM · Eastern Time"
- Formatted using `toLocaleDateString` / `toLocaleTimeString` with the `selectedTimezone`

**Row 2 — Service (purple, `action:new_case`):**
- Line 1: Work type name — e.g., "AI Security Services"
- Line 2: Duration — e.g., "30 min"

**Row 3 — Resource (orange, `action:new_contact`):**
- Line 1: Resource name — e.g., "Keith Dorsey"
- Line 2: Appointment type — e.g., "Virtual"
- If `resourceName` is blank (pool-based booking), hide this row entirely

### 3. Comments Textarea

- Label: "Comments (optional)"
- Placeholder: "Add any notes for your appointment..."
- Helper text below: "Saved to appointment description"
- Value bound to internal `_description` property
- Included in the JSON output as `Description`

### 4. JSON Output Builder

On the flow's Next button click, the component builds the `serviceAppointmentFields` JSON string. The `validate()` method always returns valid (comments are optional) and triggers JSON assembly.

**JSON structure:**

```json
{
  "ParentRecordId": "001xx...",
  "ServiceTerritoryId": "0Hhxx...",
  "ServiceResourceId": "0Hnxx...",
  "WorkTypeGroupId": "0VSxx...",
  "SchedStartTime": "2026-04-14T19:30:00.000Z",
  "SchedEndTime": "2026-04-14T20:00:00.000Z",
  "IsAnonymousBooking": "False",
  "isSlotChanged": "false",
  "schedulingPolicyName": "Default Scheduling Policy",
  "AppointmentType": "Virtual",
  "Description": "user's comments"
}
```

**DateTime format:** `yyyy-MM-dd'T'HH:mm:ss.SSS'Z'` — the `selectedStartTime` from the slot picker is already in ISO format; normalize to ensure `.000Z` suffix.

**The JSON is built reactively** — the `serviceAppointmentFields` getter assembles it from current property values so it's always up to date when the flow reads it.

### 5. Flow Validation

`validate()` always returns `{ isValid: true }`. Comments are optional, and all required fields come from flow variables wired as inputs. If critical inputs are missing (`selectedStartTime`, `serviceTerritoryId`), show an inline error message instead of the card.

## Out of Scope

- Editing date/time from the review screen (go Back to change)
- Subject field (can be added later)
- Custom fields on ServiceAppointment (can be added later)
- Lead handling for guest flows (v2)
- Optional attendees / multi-resource display (v2)
