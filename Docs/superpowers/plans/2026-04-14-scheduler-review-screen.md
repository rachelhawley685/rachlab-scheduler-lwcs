# Scheduler Review Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a custom appointment review/confirmation LWC that replaces the OOTB Scheduler review screen, displaying booking details with SLDS action icons and a comments field, and outputting the `serviceAppointmentFields` JSON string for the `saveAppointment` flow action.

**Architecture:** Single flow-screen LWC (`schedulerReviewScreen`) with no child components and no Apex. All data arrives via `@api` inputs from flow variables. The component displays a confirmation card and builds the JSON output string reactively via a getter. Comments map to the `Description` field on ServiceAppointment.

**Tech Stack:** LWC, SLDS `lightning-icon` (action icons), Salesforce Scheduler `saveAppointment` flow action. Target org: `scheduler-demo` (bh@fy26.sched.demo).

**Spec:** `Docs/superpowers/specs/2026-04-14-scheduler-review-screen-design.md`

---

## File Structure

```
force-app/main/default/lwc/
└── schedulerReviewScreen/
    ├── schedulerReviewScreen.js          — Flow I/O, JSON builder, date formatting
    ├── schedulerReviewScreen.html        — Confirmation card template
    ├── schedulerReviewScreen.css         — Card, icon, and detail row styles
    └── schedulerReviewScreen.js-meta.xml — Flow screen target, @api property declarations
```

---

## Task 1: Create `schedulerReviewScreen` LWC — Meta XML

**Files:**
- Create: `force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.js-meta.xml`

- [ ] **Step 1: Create the meta XML file**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <masterLabel>Scheduler Review Screen</masterLabel>
    <description>Custom appointment review/confirmation screen for Scheduler flows. Builds serviceAppointmentFields JSON for saveAppointment action.</description>
    <targets>
        <target>lightning__FlowScreen</target>
    </targets>
    <targetConfigs>
        <targetConfig targets="lightning__FlowScreen">
            <!-- Data inputs from flow variables -->
            <property name="workTypeGroupId" label="Work Type Group Id" type="String" />
            <property name="serviceTerritoryId" label="Service Territory Id" type="String" />
            <property name="serviceResourceId" label="Service Resource Id" type="String" />
            <property name="selectedStartTime" label="Selected Start Time" type="String" />
            <property name="selectedEndTime" label="Selected End Time" type="String" />
            <property name="selectedTimezone" label="Selected Timezone" type="String" />
            <property name="parentRecordId" label="Parent Record Id" type="String" />
            <property name="appointmentType" label="Appointment Type" type="String" />
            <property name="isAnonymousBooking" label="Is Anonymous Booking" type="Boolean" />
            <property name="schedulingPolicyName" label="Scheduling Policy Name" type="String" />
            <property name="serviceResources" label="Service Resources JSON" type="String" />
            <!-- Display-only inputs -->
            <property name="workTypeName" label="Work Type Name" type="String" />
            <property name="resourceName" label="Resource Name" type="String" />
            <property name="duration" label="Duration Label" type="String" />
            <!-- Outputs -->
            <property name="serviceAppointmentFields" label="Service Appointment Fields JSON" type="String" role="outputOnly" />
        </targetConfig>
    </targetConfigs>
</LightningComponentBundle>
```

- [ ] **Step 2: Create a stub JS file so it deploys**

Create `schedulerReviewScreen.js`:

```javascript
import { LightningElement, api } from 'lwc';

export default class SchedulerReviewScreen extends LightningElement {
    @api workTypeGroupId;
}
```

- [ ] **Step 3: Create a stub HTML file**

Create `schedulerReviewScreen.html`:

```html
<template>
    <p>Review screen placeholder</p>
</template>
```

- [ ] **Step 4: Deploy to verify meta XML compiles**

Run:
```bash
sf project deploy start --source-dir force-app/main/default/lwc/schedulerReviewScreen --target-org scheduler-demo
```

Expected: Deployment succeeded.

- [ ] **Step 5: Commit**

```bash
git add force-app/main/default/lwc/schedulerReviewScreen/
git commit -m "feat: scaffold schedulerReviewScreen LWC with flow meta config"
```

---

## Task 2: JavaScript — Inputs, Formatting, and JSON Builder

**Files:**
- Modify: `force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.js`

- [ ] **Step 1: Replace the entire JS file**

```javascript
import { LightningElement, api } from 'lwc';

export default class SchedulerReviewScreen extends LightningElement {
    // === Flow Inputs — data for JSON output ===
    @api workTypeGroupId;
    @api serviceTerritoryId;
    @api serviceResourceId;
    @api selectedStartTime;
    @api selectedEndTime;
    @api selectedTimezone;
    @api parentRecordId;
    @api appointmentType;
    @api isAnonymousBooking = false;
    @api schedulingPolicyName;
    @api serviceResources;

    // === Flow Inputs — display only ===
    @api workTypeName;
    @api resourceName;
    @api duration;

    // === Internal State ===
    _description = '';

    // === Computed Display Properties ===
    get formattedDate() {
        if (!this.selectedStartTime) return '';
        const dt = new Date(this.selectedStartTime);
        return dt.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: this.selectedTimezone || undefined
        });
    }

    get formattedTimeRange() {
        if (!this.selectedStartTime || !this.selectedEndTime) return '';
        const start = new Date(this.selectedStartTime);
        const end = new Date(this.selectedEndTime);
        const opts = {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: this.selectedTimezone || undefined
        };
        const startStr = start.toLocaleTimeString('en-US', opts);
        const endStr = end.toLocaleTimeString('en-US', opts);
        return `${startStr} – ${endStr}`;
    }

    get timezoneDisplay() {
        return this.selectedTimezone || '';
    }

    get showResource() {
        return !!this.resourceName;
    }

    get appointmentTypeDisplay() {
        return this.appointmentType || '';
    }

    get hasMissingInputs() {
        return !this.selectedStartTime || !this.serviceTerritoryId;
    }

    // === Comments Handler ===
    handleDescriptionChange(event) {
        this._description = event.target.value;
    }

    // === JSON Output ===
    _normalizeDateTime(isoStr) {
        if (!isoStr) return '';
        const dt = new Date(isoStr);
        return dt.toISOString().replace(/Z$/, '').split('.')[0] + '.000Z';
    }

    @api
    get serviceAppointmentFields() {
        const fields = {
            SchedStartTime: this._normalizeDateTime(this.selectedStartTime),
            SchedEndTime: this._normalizeDateTime(this.selectedEndTime),
            ServiceTerritoryId: this.serviceTerritoryId || '',
            ServiceResourceId: this.serviceResourceId || '',
            WorkTypeGroupId: this.workTypeGroupId || '',
            ParentRecordId: this.parentRecordId || '',
            IsAnonymousBooking: this.isAnonymousBooking ? 'True' : 'False',
            isSlotChanged: 'false',
            schedulingPolicyName: this.schedulingPolicyName || '',
            AppointmentType: this.appointmentType || ''
        };

        if (this._description) {
            fields.Description = this._description;
        }

        return JSON.stringify(fields);
    }

    // === Flow Validation ===
    @api
    validate() {
        return { isValid: true };
    }
}
```

- [ ] **Step 2: Commit**

```bash
git add force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.js
git commit -m "feat: add schedulerReviewScreen JS with inputs, formatting, and JSON builder"
```

---

## Task 3: HTML Template — Confirmation Card

**Files:**
- Modify: `force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.html`

- [ ] **Step 1: Replace the entire HTML file**

```html
<template>
    <!-- Error state: missing critical inputs -->
    <template lwc:if={hasMissingInputs}>
        <div class="review-error">
            <p>Missing required booking information. Please go back and select a time.</p>
        </div>
    </template>

    <!-- Confirmation card -->
    <template lwc:else>
        <div class="review-card">
            <!-- Header -->
            <div class="review-header">
                <div class="review-header__icon">
                    <lightning-icon icon-name="action:approval" size="small"></lightning-icon>
                </div>
                <h2 class="review-header__title">Confirm Your Appointment</h2>
            </div>

            <!-- Detail rows -->
            <div class="review-details">
                <!-- Date/Time -->
                <div class="review-row">
                    <div class="review-row__icon">
                        <lightning-icon icon-name="action:new_event" size="x-small"></lightning-icon>
                    </div>
                    <div class="review-row__text">
                        <div class="review-row__primary">{formattedDate}</div>
                        <div class="review-row__secondary">{formattedTimeRange} &middot; {timezoneDisplay}</div>
                    </div>
                </div>

                <!-- Service type -->
                <div class="review-row">
                    <div class="review-row__icon">
                        <lightning-icon icon-name="action:new_case" size="x-small"></lightning-icon>
                    </div>
                    <div class="review-row__text">
                        <div class="review-row__primary">{workTypeName}</div>
                        <div class="review-row__secondary">{duration}</div>
                    </div>
                </div>

                <!-- Resource (conditional) -->
                <template lwc:if={showResource}>
                    <div class="review-row">
                        <div class="review-row__icon">
                            <lightning-icon icon-name="action:new_contact" size="x-small"></lightning-icon>
                        </div>
                        <div class="review-row__text">
                            <div class="review-row__primary">{resourceName}</div>
                            <div class="review-row__secondary">{appointmentTypeDisplay}</div>
                        </div>
                    </div>
                </template>
            </div>

            <!-- Comments -->
            <div class="review-comments">
                <label class="review-comments__label" for="description">Comments (optional)</label>
                <textarea
                    id="description"
                    class="review-comments__input"
                    placeholder="Add any notes for your appointment..."
                    value={_description}
                    onchange={handleDescriptionChange}
                ></textarea>
                <div class="review-comments__help">Saved to appointment description</div>
            </div>
        </div>
    </template>
</template>
```

- [ ] **Step 2: Commit**

```bash
git add force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.html
git commit -m "feat: add schedulerReviewScreen confirmation card HTML template"
```

---

## Task 4: CSS Styling

**Files:**
- Create: `force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.css`

- [ ] **Step 1: Create the CSS file**

```css
:host {
    display: block;
}

/* --- Card --- */
.review-card {
    background: var(--slds-g-color-surface-1);
    border: 1px solid var(--slds-g-color-border-1);
    border-radius: 12px;
    padding: 28px;
    max-width: 440px;
    margin: 0 auto;
}

/* --- Header --- */
.review-header {
    text-align: center;
    margin-bottom: 20px;
}

.review-header__icon {
    margin-bottom: 10px;
}

.review-header__title {
    font-size: 18px;
    font-weight: 700;
    color: var(--slds-g-color-neutral-1);
    margin: 0;
}

/* --- Detail Rows --- */
.review-details {
    border-top: 1px solid var(--slds-g-color-border-1);
    padding-top: 16px;
}

.review-row {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 16px;
}

.review-row__icon {
    flex-shrink: 0;
}

.review-row__primary {
    font-weight: 600;
    font-size: 15px;
    color: var(--slds-g-color-neutral-1);
}

.review-row__secondary {
    font-size: 13px;
    color: var(--slds-g-color-neutral-2);
    margin-top: 1px;
}

/* --- Comments --- */
.review-comments {
    border-top: 1px solid var(--slds-g-color-border-1);
    padding-top: 16px;
    margin-top: 16px;
}

.review-comments__label {
    font-size: 13px;
    font-weight: 600;
    color: var(--slds-g-color-neutral-1);
    display: block;
    margin-bottom: 6px;
}

.review-comments__input {
    width: 100%;
    border: 1px solid var(--slds-g-color-border-1);
    border-radius: 6px;
    padding: 10px 12px;
    min-height: 70px;
    font-size: 14px;
    font-family: inherit;
    resize: vertical;
    box-sizing: border-box;
    color: var(--slds-g-color-neutral-1);
}

.review-comments__input:focus {
    outline: none;
    border-color: #0176d3;
    box-shadow: 0 0 0 1px #0176d3;
}

.review-comments__input::placeholder {
    color: var(--slds-g-color-neutral-3);
}

.review-comments__help {
    font-size: 11px;
    color: var(--slds-g-color-neutral-3);
    margin-top: 4px;
}

/* --- Error --- */
.review-error {
    text-align: center;
    padding: 24px 16px;
    color: var(--slds-g-color-error-1);
}
```

- [ ] **Step 2: Commit**

```bash
git add force-app/main/default/lwc/schedulerReviewScreen/schedulerReviewScreen.css
git commit -m "feat: add schedulerReviewScreen CSS with card, icon row, and comment styles"
```

---

## Task 5: Deploy and Verify

- [ ] **Step 1: Deploy the component**

Run:
```bash
sf project deploy start --source-dir force-app/main/default/lwc/schedulerReviewScreen --target-org scheduler-demo
```

Expected: Deployment succeeded, 4 files.

- [ ] **Step 2: Smoke test in the flow**

1. Open Flow Builder for `RH_InboundNewTimeslot` (or the SDO Scheduler flow)
2. Add a new screen after the slot picker screen, before the `saveAppointment` action
3. Drag the `Scheduler Review Screen` component onto the screen
4. Wire the input properties:
   - `workTypeGroupId` → `{!WorkTypeGroupId}`
   - `serviceTerritoryId` → `{!ServiceAppointment.ServiceTerritoryId}`
   - `serviceResourceId` → `{!ServiceResourceId}`
   - `selectedStartTime` → slot picker's `selectedStartTime` output
   - `selectedEndTime` → slot picker's `selectedEndTime` output
   - `selectedTimezone` → slot picker's `selectedTimezone` output
   - `parentRecordId` → `{!ServiceAppointment.ParentRecordId}`
   - `appointmentType` → `{!ServiceAppointment.AppointmentType}`
   - `isAnonymousBooking` → `{!ServiceAppointment.IsAnonymousBooking}`
   - `schedulingPolicyName` → flow variable or hardcoded policy name
   - `workTypeName` → display name (may need a flow variable)
   - `resourceName` → display name (may need a flow variable)
   - `duration` → display string (may need a flow variable)
5. Wire the output:
   - `serviceAppointmentFields` → the variable that feeds into `saveAppointment`
   - `selectedTimezone` → pass-through to `saveAppointment`
6. Save and run the flow in Debug mode
7. Verify:
   - Confirmation card renders with correct date, time, service, resource
   - Comments textarea is editable
   - Clicking Next advances and the `saveAppointment` action succeeds
   - The ServiceAppointment record is created with correct times, territory, and Description

- [ ] **Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: smoke test adjustments for review screen"
```
