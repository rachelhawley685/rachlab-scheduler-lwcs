# Appointment Slot Picker v2 — Design Spec

> **Project:** SFSLabs/Scheduler_LWCs
> **Org:** scheduler-demo (bh@fy26.sched.demo)
> **Replaces:** OOTB `runtime_appointmentbooking:lwrTimeSlot` in Appointment Assistant Screen Flow
> **Predecessor:** v1 spec at `Docs/superpowers/plans/2026-04-13-appointment-slot-picker.md`

---

## Problem Statement

The v1 slot picker works but has UX issues:
- A tiny 7-day strip instead of a proper calendar — users can't see availability across the month
- Full-width slot cards that require excessive scrolling
- No "Next Available" shortcut for users who just want the earliest time
- No awareness of existing appointments — can silently create duplicates
- Duration display picked the wrong work type (didn't cross-reference territory)

## Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Layout | Split panel — calendar left, time chips right | Compact, no scrolling, uses horizontal space |
| Calendar | Mini month view with availability dots | Users can see the full picture at a glance |
| Time display | Pill-shaped chips grouped by Morning/Afternoon/Evening | Compact — 8 slots fit where 3 cards used to |
| Slot selection | Tap chip to select (blue highlight), flow Next button advances | Simplest interaction, no redundant confirm step |
| "Next Available" | Button in header showing date/time inline, jumps to earliest slot | Escape hatch — user sees the answer before clicking |
| Timezone | Resolved from Contact record (Address > Browser > fallback), mismatch warning | Prevents wrong-timezone bookings — a real customer pain point |
| Duplicate detection | Warning banner if existing SA found for same WorkTypeGroup | Prevents silent double-booking |
| Duration source | Cross-reference WorkTypeGroupMember × ServiceTerritoryWorkType | Shows correct duration for the territory's work type |
| API | `getAppointmentCandidates` REST endpoint (not `getAppointmentSlots`) | Doesn't require pre-selected resources; handles pool-based booking |

## Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Environment Hardening        [Next Available: Apr 16, 9 AM →]│
│  30 min · Times shown in: Eastern Time (ET)  [Change]        │
├─────────────────────────────────────────────────────────────┤
│  ⚠ Your browser is in Pacific Time but times are shown in    │
│    Eastern Time (from your address on file).                 │
├─────────────────────────────────────────────────────────────┤
│  ⚠ You already have an Environment Hardening appointment     │
│    on Apr 10 at 2:00 PM ET.                       [Dismiss]  │
├─────────────────────────────────────────────────────────────┤
│                          │                                   │
│   ‹  April 2026  ›      │  Tue, Apr 14                      │
│                          │                                   │
│   SU MO TU WE TH FR SA  │  MORNING · 3                      │
│         1  2  3  4  5    │  ┌──────┐ ┌──────┐ ┌──────┐      │
│    6  7  8  9 10 11 12   │  │ 9:00 │ │ 9:30 │ │10:00 │      │
│   13 [14]15•16•17•18•    │  └──────┘ └──────┘ └──────┘      │
│   19•20•21 22 23 24 25   │                                   │
│   26 27 28               │  AFTERNOON · 4                    │
│                          │  ┌──────┐ ┌──────┐ ┌──────┐      │
│                          │  │ 1:00 │ │ 1:30 │ │ 2:00 │      │
│                          │  └──────┘ └──────┘ └──────┘      │
│                          │  ┌──────┐                         │
│                          │  │ 3:30 │                         │
│                          │  └──────┘                         │
│                          │                                   │
│                          │  EVENING · 1                      │
│                          │  ┌──────┐                         │
│                          │  │ 5:00 │                         │
│                          │  └──────┘                         │
└─────────────────────────────────────────────────────────────┘

[14] = selected day (blue circle)
  •  = green availability dot
```

## Component Architecture

### File Structure

```
force-app/main/default/
├── classes/
│   ├── SchedulerSlotService.cls            — Apex: getAppointmentCandidates + work type info + existing SA check
│   └── SchedulerSlotServiceTest.cls        — Apex tests
├── lwc/
│   ├── appointmentSlotPicker/              — Parent: flow screen component, state, API orchestration
│   │   ├── appointmentSlotPicker.js
│   │   ├── appointmentSlotPicker.html
│   │   ├── appointmentSlotPicker.css
│   │   └── appointmentSlotPicker.js-meta.xml
│   ├── slotCalendar/                       — Child: mini month calendar (REPLACES slotDayStrip)
│   │   ├── slotCalendar.js
│   │   ├── slotCalendar.html
│   │   ├── slotCalendar.css
│   │   └── slotCalendar.js-meta.xml
│   ├── slotTimeGroup/                      — Child: Morning/Afternoon/Evening chip group (RESTYLE)
│   │   ├── slotTimeGroup.js
│   │   ├── slotTimeGroup.html
│   │   └── slotTimeGroup.css
│   └── slotCard/                           — REMOVE: replaced by inline chip markup in slotTimeGroup
│       └── (delete)
```

### Changes from v1

| Component | Change |
|---|---|
| `slotDayStrip` | **Delete** — replaced by `slotCalendar` |
| `slotCard` | **Delete** — slot chips rendered inline in `slotTimeGroup` |
| `slotCalendar` | **New** — mini month calendar with availability dots and prev/next navigation |
| `slotTimeGroup` | **Restyle** — renders pill-shaped time chips instead of delegating to slotCard |
| `appointmentSlotPicker` | **Rewrite HTML/CSS** — split panel layout, duplicate banner, "Next Available" button |
| `SchedulerSlotService` | **Add methods** — `getExistingAppointments` + `getContactTimezone` |

## Feature Details

### 1. Mini Month Calendar (`slotCalendar`)

**Inputs:**
- `selectedDate` — ISO date string (YYYY-MM-DD)
- `availabilityMap` — `{ 'YYYY-MM-DD': slotCount }` object
- `timezone` — IANA timezone string

**Behavior:**
- Renders a standard month grid (Sun–Sat) for the displayed month
- Green dot under days that have slots (`availabilityMap[dateStr] > 0`)
- Days without availability are visually dimmed (reduced opacity)
- Past days are dimmed and not clickable
- Selected day gets a blue circle highlight
- Prev/Next arrows navigate months
- On load, displays the month containing the first available day

**Events:**
- `dayselect` — `{ detail: { date: 'YYYY-MM-DD' } }` fired when a day is clicked

### 2. Time Chips (`slotTimeGroup` restyle)

**Inputs:**
- `label` — group name ('Morning', 'Afternoon', 'Evening')
- `slots` — array of `{ key, startTime, endTime }`
- `selectedKey` — the currently selected slot's key (startTime)
- `timezone` — IANA timezone string

**Rendering:**
- Header: `MORNING · 3` (uppercase label + slot count)
- Chips: pill-shaped, ~`padding: 6px 16px`, `border-radius: 20px`, `font-size: 14px`
- Display start time only (e.g., "9:00 AM") — duration is in the header
- Selected chip: blue border + light blue background + bold text
- Chips wrap with `flex-wrap: wrap` and `gap: 6px`

**Events:**
- `slotselect` — `{ detail: { startTime, endTime } }` fired when a chip is tapped

### 3. "Next Available" Button

- Positioned in the header, right-aligned
- **Shows the date/time inline:** "Next Available: Apr 16, 9:00 AM ET →"
  - Computed on load from the earliest slot in `allSlots`
  - Updates if slots change (e.g., after timezone switch)
- On click:
  1. Navigate the calendar to the earliest slot's month
  2. Set `selectedDateStr` to that day
  3. Auto-select that slot (set `_selectedStartTime` / `_selectedEndTime`)
- If no slots available at all, button is hidden
- Styled as a primary button (blue, compact)

### 4. Duplicate Appointment Banner

**Apex method:** `getExistingAppointments(String workTypeGroupId, String contactId, Integer lookbackDays)`

- Queries `ServiceAppointment` where:
  - `Contact` matches (if contactId is available from the flow)
  - `WorkType.WorkTypeGroupId` matches the current `workTypeGroupId`
  - `SchedStartTime` is within the next `lookbackDays` days
  - Status is not Canceled
- Returns a list of `{ startTime, workTypeName }` or empty list

**LWC behavior:**
- Called in `connectedCallback` alongside slot fetch
- If results found, show a warning banner above the split panel:
  - Yellow/amber background
  - Text: "You already have a [WorkType Name] appointment on [date] at [time]."
  - Dismiss button (×) to close the banner — does not block booking
- If no contactId available (anonymous booking), skip the check entirely

### 5. Timezone Resolution (Get User Timezone package integration)

Integrates with the existing `SFSLabs/Get User Timezone` package which provides custom fields on Contact and Apex utilities for timezone lookup.

**Contact fields consumed (from Get User Timezone package):**
- `Address_Timezone__c` — IANA timezone derived from contact's address via Google Maps
- `Browser_Timezone__c` — IANA timezone captured from the contact's browser
- `Timezone_Source__c` — which source last set the timezone

**Resolution priority chain:**
1. `Contact.Address_Timezone__c` (most reliable — based on physical address)
2. `Contact.Browser_Timezone__c` (captured from prior browser visit)
3. Browser's current timezone via `Intl.DateTimeFormat().resolvedOptions().timeZone` (fallback for anonymous booking or contacts without timezone data)

**Apex method:** `getContactTimezone(String contactId)`
- Queries Contact for `Address_Timezone__c`, `Browser_Timezone__c`, `Timezone_Source__c`
- Returns `{ timezoneIana, source }` where source is 'address', 'browser', or null
- Called in `connectedCallback` if `contactId` is provided

**Header display:** "Times shown in: Eastern Time (ET)" with a "Change" link
- "Change" opens a simple dropdown of common US timezones (or full IANA list)
- Selecting a different timezone re-renders all slot times — no re-fetch needed (times are stored as UTC, formatting is client-side)

**Timezone mismatch warning:**
- If the resolved timezone (from Contact) differs from the browser's timezone, show an informational banner:
  - "Your browser is in Pacific Time but times are shown in Eastern Time (from your address on file)."
  - Not dismissible — stays visible so the user is always aware
  - Blue/informational styling (not amber/warning)
- This directly addresses the customer pain point of people booking in the wrong timezone

**All slot times rendered in the resolved timezone.** The `timezone` prop flows to `slotCalendar` and `slotTimeGroup`, which use `toLocaleTimeString({ timeZone })` for formatting.

### 6. Auto-Selection on Load (unchanged from v1)

On initial load (after slots are fetched):
1. Find the first day with availability
2. Navigate calendar to that month
3. Set that day as selected
4. Auto-select the earliest slot on that day
5. This means the flow's Next button works immediately — user can just click through if the default is fine

### 7. Slot Deduplication (carried from v1 fix)

`getAppointmentCandidates` returns one candidate per resource per time. Candidates with the same `startTime` are merged — resources aggregated into a single slot entry. The user sees unique time options, not duplicate entries.

## Apex Changes

### `SchedulerSlotService.cls`

```
Existing methods (keep):
  - getSlots(...)           — switch confirmed: uses getAppointmentCandidates REST endpoint
  - getWorkTypeGroupInfo(workTypeGroupId, serviceTerritoryId) — cross-references territory
  - normalizeDateTime(dt)   — helper

New methods:
  - getExistingAppointments(workTypeGroupId, contactId, lookbackDays)
      → List<Map<String, Object>>  (startTime, workTypeName)
  - getContactTimezone(contactId)
      → Map<String, Object>  (timezoneIana, source)
```

## @api Contract (unchanged from v1)

**Inputs from flow:**
`isAnonymousBooking`, `workTypeGroupId`, `serviceResourceId`, `serviceResources`, `serviceTerritoryId`, `currStartDate`, `selectedStartTime` (String), `selectedEndTime` (String), `showTimeZonePicklist`, `isInbound`, `validationErrors`

**New input (v2):**
`contactId` (String) — for duplicate appointment detection. If blank (anonymous booking), duplicate check is skipped.

**Custom config inputs:**
`lookbackDays` (default 14), `morningCutoff` (default 12), `afternoonCutoff` (default 17)

**Outputs to flow:**
`selectedStartTime` (String), `selectedEndTime` (String), `schedStartTime` (DateTime), `schedEndTime` (DateTime), `selectedTimezone` (String), `changePrimary` (Boolean), `serviceResourceId`, `serviceResources`, `serviceTerritoryId`, `currStartDate`, `validationErrors`, `workTypeGroupId`

## Out of Scope

- Review/confirmation screen (separate component: `SchedulerReviewScreen`)
- Full consolidation pre-screen with merge/reschedule actions (v2)
- Agentforce natural language slot negotiation (v2)
- Analytics/demand signal emission (v2)
