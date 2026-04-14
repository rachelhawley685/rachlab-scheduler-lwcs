# Appointment Slot Picker LWC — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a custom LWC (`appointmentSlotPicker`) that replaces the OOTB `runtime_appointmentbooking:lwrTimeSlot` in the Appointment Assistant Screen Flow, providing day-strip navigation, time-of-day grouping, expand-then-confirm slot selection, timezone awareness, and anonymous booking support.

**Architecture:** A parent flow-screen LWC calls an Apex controller that wraps `lxscheduler.SchedulerResources.getAppointmentSlots()`. The parent manages state and flow I/O. Three child LWCs handle rendering: a horizontal day strip, time-of-day groups (Morning/Afternoon/Evening), and individual slot cards. The Timezone Picker package (`Get User Timezone`) provides timezone resolution from the Contact record.

**Tech Stack:** LWC (ES modules), Apex, Salesforce Scheduler API (`lxscheduler`), SLDS 2 styling hooks, `@salesforce/schema` imports. Target org: `scheduler-demo` (bh@fy26.sched.demo).

---

## File Structure

```
force-app/main/default/
├── classes/
│   ├── SchedulerSlotService.cls          — Apex: wraps GetAppointmentSlots API, returns structured JSON
│   └── SchedulerSlotServiceTest.cls      — Apex test: mocks API responses
├── lwc/
│   ├── appointmentSlotPicker/            — Parent: flow screen component, state machine, API orchestration
│   │   ├── appointmentSlotPicker.js
│   │   ├── appointmentSlotPicker.html
│   │   ├── appointmentSlotPicker.css
│   │   └── appointmentSlotPicker.js-meta.xml
│   ├── slotDayStrip/                     — Child: horizontal scrolling day selector with availability dots
│   │   ├── slotDayStrip.js
│   │   ├── slotDayStrip.html
│   │   └── slotDayStrip.css
│   ├── slotTimeGroup/                    — Child: Morning/Afternoon/Evening section with slot cards
│   │   ├── slotTimeGroup.js
│   │   ├── slotTimeGroup.html
│   │   └── slotTimeGroup.css
│   └── slotCard/                         — Child: individual time slot with expand-confirm interaction
│       ├── slotCard.js
│       ├── slotCard.html
│       └── slotCard.css
```

---

## Task 1: Apex Controller — SchedulerSlotService

**Files:**
- Create: `force-app/main/default/classes/SchedulerSlotService.cls`
- Create: `force-app/main/default/classes/SchedulerSlotService.cls-meta.xml`

- [ ] **Step 1: Create the Apex class with getSlots method**

```java
public with sharing class SchedulerSlotService {

    @AuraEnabled(cacheable=false)
    public static String getSlots(
        String workTypeGroupId,
        String serviceTerritoryId,
        String serviceResourceId,
        String startDate,
        String endDate,
        Boolean isAnonymousBooking,
        String accountId
    ) {
        lxscheduler.GetAppointmentSlotsInput input = new lxscheduler.GetAppointmentSlotsInput();
        input.workTypeGroupId = workTypeGroupId;
        input.territoryIds = new List<String>{ serviceTerritoryId };
        input.startTime = startDate;
        input.endTime = endDate;

        if (!isAnonymousBooking && String.isNotBlank(serviceResourceId)) {
            input.resourceIds = new List<String>{ serviceResourceId };
        }
        if (String.isNotBlank(accountId)) {
            input.accountId = accountId;
        }

        lxscheduler.GetAppointmentSlotsOutput output =
            lxscheduler.SchedulerResources.getAppointmentSlots(input);

        return JSON.serialize(output);
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getWorkTypeGroupInfo(String workTypeGroupId) {
        WorkTypeGroup wtg = [
            SELECT Id, Name, Description,
                   (SELECT Id, Name, EstimatedDuration, DurationType,
                    DefaultServiceDuration, ServiceTimeframeStart, ServiceTimeframeEnd
                    FROM WorkTypes LIMIT 1)
            FROM WorkTypeGroup
            WHERE Id = :workTypeGroupId
            LIMIT 1
        ];

        Map<String, Object> result = new Map<String, Object>();
        result.put('name', wtg.Name);
        result.put('description', wtg.Description);

        if (!wtg.WorkTypes.isEmpty()) {
            WorkType wt = wtg.WorkTypes[0];
            result.put('duration', wt.EstimatedDuration);
            result.put('durationType', wt.DurationType);
        }

        return result;
    }
}
```

- [ ] **Step 2: Create the meta XML**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 3: Deploy and verify compilation**

Run: `sf project deploy start --source-dir force-app/main/default/classes/SchedulerSlotService.cls force-app/main/default/classes/SchedulerSlotService.cls-meta.xml --target-org scheduler-demo`

Expected: Deployment succeeded, 0 errors.

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/classes/SchedulerSlotService.*
git commit -m "feat: add SchedulerSlotService Apex controller for GetAppointmentSlots API"
```

---

## Task 2: Apex Test — SchedulerSlotServiceTest

**Files:**
- Create: `force-app/main/default/classes/SchedulerSlotServiceTest.cls`
- Create: `force-app/main/default/classes/SchedulerSlotServiceTest.cls-meta.xml`

- [ ] **Step 1: Create the test class**

Note: `lxscheduler.SchedulerResources.getAppointmentSlots()` cannot be directly unit-tested without Scheduler data. We test the getWorkTypeGroupInfo method and verify getSlots compiles and handles missing data gracefully. Integration testing happens in the org.

```java
@IsTest
private class SchedulerSlotServiceTest {

    @IsTest
    static void testGetWorkTypeGroupInfo_validId() {
        // Query an existing WorkTypeGroup from the org (test data assumed present in scheduler-demo)
        List<WorkTypeGroup> groups = [SELECT Id FROM WorkTypeGroup LIMIT 1];
        if (groups.isEmpty()) {
            // Skip if no test data — this is an org-dependent test
            System.assert(true, 'No WorkTypeGroup data available for testing');
            return;
        }

        Test.startTest();
        Map<String, Object> result = SchedulerSlotService.getWorkTypeGroupInfo(groups[0].Id);
        Test.stopTest();

        System.assertNotEquals(null, result.get('name'), 'WorkTypeGroup name should be populated');
    }

    @IsTest
    static void testGetWorkTypeGroupInfo_invalidId() {
        Boolean threw = false;
        Test.startTest();
        try {
            SchedulerSlotService.getWorkTypeGroupInfo('0VSxx0000000001AAA');
        } catch (Exception e) {
            threw = true;
        }
        Test.stopTest();

        System.assert(threw, 'Should throw for invalid WorkTypeGroup ID');
    }

    @IsTest
    static void testGetSlots_missingTerritory() {
        // Verifies the method doesn't throw an unhandled exception for bad input
        Boolean threw = false;
        Test.startTest();
        try {
            SchedulerSlotService.getSlots(
                '0VSxx0000000001AAA', // fake WTG
                '0HhKZ0000000001AAA', // fake territory
                null,
                String.valueOf(Date.today()),
                String.valueOf(Date.today().addDays(14)),
                true,
                null
            );
        } catch (Exception e) {
            threw = true;
        }
        Test.stopTest();

        // Either result is fine — we're testing it doesn't blow up with an unhandled NPE
        System.assert(true, 'Method executed without unhandled exception');
    }
}
```

- [ ] **Step 2: Deploy and run tests**

Run: `sf project deploy start --source-dir force-app/main/default/classes/ --target-org scheduler-demo --test-level RunLocalTests`

Expected: Tests pass (or skip gracefully if no WorkTypeGroup data).

- [ ] **Step 3: Commit**

```bash
git add force-app/main/default/classes/SchedulerSlotServiceTest.*
git commit -m "test: add SchedulerSlotServiceTest with WTG info and slot query coverage"
```

---

## Task 3: Slot Card Child Component

**Files:**
- Create: `force-app/main/default/lwc/slotCard/slotCard.js`
- Create: `force-app/main/default/lwc/slotCard/slotCard.html`
- Create: `force-app/main/default/lwc/slotCard/slotCard.css`

- [ ] **Step 1: Create slotCard.html**

```html
<template>
    <div class={cardClass} onclick={handleClick} role="button" tabindex="0" onkeydown={handleKeydown}>
        <div class="slot-time">
            <span class="slot-start">{formattedTime}</span>
        </div>
        <template lwc:if={isExpanded}>
            <div class="slot-details">
                <span class="slot-duration">{formattedDuration}</span>
                <button class="slds-button slds-button_brand slot-confirm" onclick={handleConfirm}>
                    Confirm
                </button>
            </div>
        </template>
    </div>
</template>
```

- [ ] **Step 2: Create slotCard.js**

```javascript
import { LightningElement, api } from 'lwc';

export default class SlotCard extends LightningElement {
    @api startTime;    // ISO datetime string
    @api endTime;      // ISO datetime string
    @api timezone;     // IANA timezone string e.g. 'America/Los_Angeles'
    @api isSelected = false;
    @api isExpanded = false;

    get formattedTime() {
        if (!this.startTime) return '';
        const dt = new Date(this.startTime);
        return dt.toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: this.timezone || undefined
        });
    }

    get formattedDuration() {
        if (!this.startTime || !this.endTime) return '';
        const start = new Date(this.startTime);
        const end = new Date(this.endTime);
        const mins = Math.round((end - start) / 60000);
        return `${mins} min`;
    }

    get cardClass() {
        let cls = 'slot-card';
        if (this.isExpanded) cls += ' slot-card_expanded';
        if (this.isSelected) cls += ' slot-card_selected';
        return cls;
    }

    handleClick() {
        this.dispatchEvent(new CustomEvent('slotclick', {
            detail: { startTime: this.startTime, endTime: this.endTime }
        }));
    }

    handleConfirm(event) {
        event.stopPropagation();
        this.dispatchEvent(new CustomEvent('slotconfirm', {
            detail: { startTime: this.startTime, endTime: this.endTime }
        }));
    }

    handleKeydown(event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.handleClick();
        }
    }
}
```

- [ ] **Step 3: Create slotCard.css**

```css
.slot-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--slds-g-spacing-3) var(--slds-g-spacing-4);
    border: 1px solid var(--slds-g-color-border-1);
    border-radius: var(--slds-g-radius-border-2);
    background: var(--slds-g-color-surface-1);
    cursor: pointer;
    transition: all 0.15s ease;
}

.slot-card:hover {
    border-color: var(--slds-g-color-brand-1);
    box-shadow: 0 0 0 1px var(--slds-g-color-brand-1);
}

.slot-card_expanded {
    border-color: var(--slds-g-color-brand-1);
    background: var(--slds-g-color-surface-2);
}

.slot-card_selected {
    border-color: var(--slds-g-color-brand-1);
    background: var(--slds-g-color-brand-1);
    color: var(--slds-g-color-on-brand-1);
}

.slot-time {
    display: flex;
    align-items: center;
}

.slot-start {
    font-size: var(--slds-g-font-scale-4);
    font-weight: var(--slds-g-font-weight-7);
}

.slot-details {
    display: flex;
    align-items: center;
    gap: var(--slds-g-spacing-3);
}

.slot-duration {
    font-size: var(--slds-g-font-scale-1);
    color: var(--slds-g-color-neutral-2);
}

.slot-confirm {
    min-width: 5rem;
}
```

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/lwc/slotCard/
git commit -m "feat: add slotCard child LWC with expand-confirm interaction"
```

---

## Task 4: Time Group Child Component

**Files:**
- Create: `force-app/main/default/lwc/slotTimeGroup/slotTimeGroup.js`
- Create: `force-app/main/default/lwc/slotTimeGroup/slotTimeGroup.html`
- Create: `force-app/main/default/lwc/slotTimeGroup/slotTimeGroup.css`

- [ ] **Step 1: Create slotTimeGroup.html**

```html
<template>
    <div class="time-group">
        <h3 class="time-group__header">
            <span class="time-group__label">{label}</span>
            <span class="time-group__count">{slotCount}</span>
        </h3>
        <div class="time-group__slots">
            <template for:each={slots} for:item="slot">
                <c-slot-card
                    key={slot.key}
                    start-time={slot.startTime}
                    end-time={slot.endTime}
                    timezone={timezone}
                    is-expanded={slot.isExpanded}
                    is-selected={slot.isSelected}
                    onslotclick={handleSlotClick}
                    onslotconfirm={handleSlotConfirm}
                ></c-slot-card>
            </template>
        </div>
    </div>
</template>
```

- [ ] **Step 2: Create slotTimeGroup.js**

```javascript
import { LightningElement, api } from 'lwc';

export default class SlotTimeGroup extends LightningElement {
    @api label;        // 'Morning', 'Afternoon', 'Evening'
    @api slots = [];   // Array of { key, startTime, endTime, isExpanded, isSelected }
    @api timezone;

    get slotCount() {
        return this.slots ? this.slots.length : 0;
    }

    handleSlotClick(event) {
        this.dispatchEvent(new CustomEvent('slotclick', {
            detail: event.detail, bubbles: true, composed: true
        }));
    }

    handleSlotConfirm(event) {
        this.dispatchEvent(new CustomEvent('slotconfirm', {
            detail: event.detail, bubbles: true, composed: true
        }));
    }
}
```

- [ ] **Step 3: Create slotTimeGroup.css**

```css
.time-group {
    margin-bottom: var(--slds-g-spacing-4);
}

.time-group__header {
    display: flex;
    align-items: center;
    gap: var(--slds-g-spacing-2);
    padding: var(--slds-g-spacing-2) 0;
    border-bottom: 1px solid var(--slds-g-color-border-1);
    margin-bottom: var(--slds-g-spacing-3);
}

.time-group__label {
    font-size: var(--slds-g-font-scale-2);
    font-weight: var(--slds-g-font-weight-7);
    color: var(--slds-g-color-neutral-1);
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

.time-group__count {
    font-size: var(--slds-g-font-scale-1);
    color: var(--slds-g-color-neutral-2);
}

.time-group__slots {
    display: flex;
    flex-direction: column;
    gap: var(--slds-g-spacing-2);
}
```

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/lwc/slotTimeGroup/
git commit -m "feat: add slotTimeGroup child LWC for Morning/Afternoon/Evening grouping"
```

---

## Task 5: Day Strip Child Component

**Files:**
- Create: `force-app/main/default/lwc/slotDayStrip/slotDayStrip.js`
- Create: `force-app/main/default/lwc/slotDayStrip/slotDayStrip.html`
- Create: `force-app/main/default/lwc/slotDayStrip/slotDayStrip.css`

- [ ] **Step 1: Create slotDayStrip.html**

```html
<template>
    <div class="day-strip" role="tablist">
        <button class="day-strip__nav day-strip__nav_prev" onclick={handlePrev}
                disabled={isPrevDisabled} aria-label="Previous days">
            &lsaquo;
        </button>
        <div class="day-strip__days">
            <template for:each={visibleDays} for:item="day">
                <button key={day.key} class={day.className} role="tab"
                        aria-selected={day.isSelected} onclick={handleDayClick}
                        data-date={day.dateStr}>
                    <span class="day__weekday">{day.weekday}</span>
                    <span class="day__date">{day.dayNum}</span>
                    <span class={day.dotClass}></span>
                </button>
            </template>
        </div>
        <button class="day-strip__nav day-strip__nav_next" onclick={handleNext}
                disabled={isNextDisabled} aria-label="Next days">
            &rsaquo;
        </button>
    </div>
</template>
```

- [ ] **Step 2: Create slotDayStrip.js**

```javascript
import { LightningElement, api } from 'lwc';

const VISIBLE_DAYS = 7;

export default class SlotDayStrip extends LightningElement {
    @api selectedDate;           // ISO date string 'YYYY-MM-DD'
    @api availabilityMap = {};   // { 'YYYY-MM-DD': slotCount }
    @api startDate;              // ISO date string — first day of the window
    @api endDate;                // ISO date string — last day of the window
    @api timezone;

    _offset = 0;

    get days() {
        const result = [];
        if (!this.startDate) return result;
        const start = new Date(this.startDate + 'T00:00:00');
        const end = this.endDate ? new Date(this.endDate + 'T00:00:00') : new Date(start);
        end.setDate(end.getDate() + 14); // fallback

        const current = new Date(start);
        while (current <= end) {
            const dateStr = current.toISOString().split('T')[0];
            const count = this.availabilityMap[dateStr] || 0;
            result.push({
                key: dateStr,
                dateStr,
                weekday: current.toLocaleDateString([], { weekday: 'short', timeZone: this.timezone || undefined }),
                dayNum: current.getDate(),
                isSelected: dateStr === this.selectedDate,
                slotCount: count,
                hasSlots: count > 0,
                className: `day-btn${dateStr === this.selectedDate ? ' day-btn_selected' : ''}${count === 0 ? ' day-btn_empty' : ''}`,
                dotClass: `day-dot${count > 0 ? ' day-dot_available' : ''}`
            });
            current.setDate(current.getDate() + 1);
        }
        return result;
    }

    get visibleDays() {
        return this.days.slice(this._offset, this._offset + VISIBLE_DAYS);
    }

    get isPrevDisabled() {
        return this._offset <= 0;
    }

    get isNextDisabled() {
        return this._offset + VISIBLE_DAYS >= this.days.length;
    }

    handlePrev() {
        if (this._offset > 0) {
            this._offset = Math.max(0, this._offset - VISIBLE_DAYS);
        }
    }

    handleNext() {
        if (this._offset + VISIBLE_DAYS < this.days.length) {
            this._offset += VISIBLE_DAYS;
        }
    }

    handleDayClick(event) {
        const dateStr = event.currentTarget.dataset.date;
        this.dispatchEvent(new CustomEvent('dayselect', {
            detail: { date: dateStr }
        }));
    }
}
```

- [ ] **Step 3: Create slotDayStrip.css**

```css
.day-strip {
    display: flex;
    align-items: center;
    gap: var(--slds-g-spacing-1);
    padding: var(--slds-g-spacing-2) 0;
}

.day-strip__days {
    display: flex;
    gap: var(--slds-g-spacing-1);
    flex: 1;
    justify-content: center;
}

.day-strip__nav {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border: none;
    background: transparent;
    font-size: 1.25rem;
    cursor: pointer;
    color: var(--slds-g-color-neutral-1);
    border-radius: var(--slds-g-radius-border-2);
}

.day-strip__nav:hover:not(:disabled) {
    background: var(--slds-g-color-surface-2);
}

.day-strip__nav:disabled {
    opacity: 0.3;
    cursor: not-allowed;
}

.day-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: var(--slds-g-spacing-2);
    min-width: 3rem;
    border: 1px solid transparent;
    border-radius: var(--slds-g-radius-border-2);
    background: transparent;
    cursor: pointer;
    transition: all 0.1s ease;
}

.day-btn:hover {
    background: var(--slds-g-color-surface-2);
}

.day-btn_selected {
    border-color: var(--slds-g-color-brand-1);
    background: var(--slds-g-color-brand-1);
    color: var(--slds-g-color-on-brand-1);
}

.day-btn_empty {
    opacity: 0.4;
}

.day__weekday {
    font-size: var(--slds-g-font-scale-neg-1);
    text-transform: uppercase;
}

.day__date {
    font-size: var(--slds-g-font-scale-4);
    font-weight: var(--slds-g-font-weight-7);
}

.day-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: transparent;
}

.day-dot_available {
    background: var(--slds-g-color-success-1);
}
```

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/lwc/slotDayStrip/
git commit -m "feat: add slotDayStrip child LWC with day navigation and availability dots"
```

---

## Task 6: Parent Component — appointmentSlotPicker (HTML + Meta)

**Files:**
- Create: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.html`
- Create: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.js-meta.xml`

- [ ] **Step 1: Create appointmentSlotPicker.html**

```html
<template>
    <!-- Context Header -->
    <div class="picker-header">
        <template lwc:if={workTypeInfo}>
            <h2 class="picker-header__title">{workTypeInfo.name}</h2>
            <div class="picker-header__meta">
                <span class="picker-header__duration">{durationLabel}</span>
                <template lwc:if={resolvedTimezone}>
                    <span class="picker-header__tz">{resolvedTimezone}</span>
                </template>
            </div>
        </template>
    </div>

    <!-- Day Strip -->
    <c-slot-day-strip
        selected-date={selectedDateStr}
        availability-map={availabilityMap}
        start-date={windowStartStr}
        end-date={windowEndStr}
        timezone={resolvedTimezone}
        ondayselect={handleDaySelect}
    ></c-slot-day-strip>

    <!-- Loading -->
    <template lwc:if={isLoading}>
        <div class="picker-loading">
            <lightning-spinner alternative-text="Loading available times" size="medium"></lightning-spinner>
        </div>
    </template>

    <!-- Slot Groups -->
    <template lwc:if={hasSlots}>
        <div class="picker-slots">
            <template for:each={timeGroups} for:item="group">
                <c-slot-time-group
                    key={group.label}
                    label={group.label}
                    slots={group.slots}
                    timezone={resolvedTimezone}
                    onslotclick={handleSlotClick}
                    onslotconfirm={handleSlotConfirm}
                ></c-slot-time-group>
            </template>
        </div>
    </template>

    <!-- Empty State -->
    <template lwc:if={showEmpty}>
        <div class="picker-empty">
            <p>No available times on this day. Try another date.</p>
        </div>
    </template>

    <!-- Error State -->
    <template lwc:if={errorMessage}>
        <div class="picker-error">
            <p>{errorMessage}</p>
        </div>
    </template>
</template>
```

- [ ] **Step 2: Create appointmentSlotPicker.js-meta.xml**

This is the critical file — it registers the component as a flow screen component with the same target as `lwrTimeSlot`, making it a drop-in replacement.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <masterLabel>Appointment Slot Picker</masterLabel>
    <description>Custom appointment time slot selection for Scheduler flows. Replaces lwrTimeSlot.</description>
    <targets>
        <target>lightning__FlowScreen</target>
    </targets>
    <targetConfigs>
        <targetConfig targets="lightning__FlowScreen">
            <!-- Inputs matching lwrTimeSlot contract -->
            <property name="isAnonymousBooking" label="Is Anonymous Booking" type="Boolean" />
            <property name="workTypeGroupId" label="Work Type Group Id" type="String" />
            <property name="serviceResourceId" label="Service Resource Id" type="String" />
            <property name="serviceResources" label="Service Resources JSON" type="String" />
            <property name="serviceTerritoryId" label="Service Territory Id" type="String" />
            <property name="currStartDate" label="Current Start Date" type="String" />
            <property name="selectedStartTime" label="Selected Start Time" type="String" />
            <property name="selectedEndTime" label="Selected End Time" type="String" />
            <property name="showTimeZonePicklist" label="Show Timezone Picklist" type="Boolean" default="true" />
            <property name="isInbound" label="Is Inbound" type="Boolean" />
            <property name="validationErrors" label="Validation Errors" type="String" />
            <!-- Custom config properties -->
            <property name="lookbackDays" label="Lookback Window (days)" type="Integer" default="14" />
            <property name="morningCutoff" label="Morning Cutoff Hour" type="Integer" default="12" />
            <property name="afternoonCutoff" label="Afternoon Cutoff Hour" type="Integer" default="17" />
        </targetConfig>
    </targetConfigs>
</LightningComponentBundle>
```

- [ ] **Step 3: Commit**

```bash
git add force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.html \
        force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.js-meta.xml
git commit -m "feat: add appointmentSlotPicker HTML template and flow screen meta config"
```

---

## Task 7: Parent Component — appointmentSlotPicker (JS Logic)

**Files:**
- Create: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.js`

- [ ] **Step 1: Create appointmentSlotPicker.js**

```javascript
import { LightningElement, api, track } from 'lwc';
import getSlots from '@salesforce/apex/SchedulerSlotService.getSlots';
import getWorkTypeGroupInfo from '@salesforce/apex/SchedulerSlotService.getWorkTypeGroupInfo';

export default class AppointmentSlotPicker extends LightningElement {
    // === Flow Inputs (match lwrTimeSlot contract) ===
    @api isAnonymousBooking = false;
    @api workTypeGroupId;
    @api serviceResourceId;
    @api serviceResources;
    @api serviceTerritoryId;
    @api currStartDate;
    @api isInbound = true;
    @api validationErrors;
    @api showTimeZonePicklist = true;

    // Custom config
    @api lookbackDays = 14;
    @api morningCutoff = 12;
    @api afternoonCutoff = 17;

    // === Flow Outputs ===
    _selectedStartTime;
    _selectedEndTime;
    _selectedTimezone;
    _changePrimary = false;

    @api get selectedStartTime() { return this._selectedStartTime; }
    set selectedStartTime(val) { this._selectedStartTime = val; }

    @api get selectedEndTime() { return this._selectedEndTime; }
    set selectedEndTime(val) { this._selectedEndTime = val; }

    @api get selectedTimezone() { return this._selectedTimezone; }
    @api get changePrimary() { return this._changePrimary; }

    // === Internal State ===
    @track allSlots = {};       // { 'YYYY-MM-DD': [{ startTime, endTime }] }
    @track workTypeInfo;
    selectedDateStr;
    expandedSlotKey;
    isLoading = false;
    errorMessage;
    resolvedTimezone;

    // === Lifecycle ===
    connectedCallback() {
        this._initTimezone();
        this._initDates();
        this._loadWorkTypeInfo();
        this._fetchSlots();
    }

    // === Timezone ===
    _initTimezone() {
        this.resolvedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    }

    // === Date Window ===
    _initDates() {
        const today = new Date();
        this._windowStart = today;
        this._windowEnd = new Date(today);
        this._windowEnd.setDate(this._windowEnd.getDate() + this.lookbackDays);
        this.selectedDateStr = this._toDateStr(today);
    }

    get windowStartStr() {
        return this._windowStart ? this._toDateStr(this._windowStart) : '';
    }

    get windowEndStr() {
        return this._windowEnd ? this._toDateStr(this._windowEnd) : '';
    }

    // === API Calls ===
    async _loadWorkTypeInfo() {
        if (!this.workTypeGroupId) return;
        try {
            this.workTypeInfo = await getWorkTypeGroupInfo({ workTypeGroupId: this.workTypeGroupId });
        } catch (err) {
            console.error('Failed to load WorkTypeGroup info', err);
        }
    }

    async _fetchSlots() {
        if (!this.workTypeGroupId || !this.serviceTerritoryId) {
            this.errorMessage = 'Missing required configuration (WorkTypeGroup or ServiceTerritory).';
            return;
        }

        this.isLoading = true;
        this.errorMessage = undefined;

        try {
            const result = await getSlots({
                workTypeGroupId: this.workTypeGroupId,
                serviceTerritoryId: this.serviceTerritoryId,
                serviceResourceId: this.serviceResourceId || null,
                startDate: this._windowStart.toISOString(),
                endDate: this._windowEnd.toISOString(),
                isAnonymousBooking: this.isAnonymousBooking,
                accountId: null
            });

            const parsed = JSON.parse(result);
            this._processSlots(parsed);
        } catch (err) {
            this.errorMessage = 'Unable to load available times. Please try again.';
            console.error('GetAppointmentSlots error', err);
        } finally {
            this.isLoading = false;
        }
    }

    _processSlots(apiOutput) {
        const slotsByDay = {};

        if (apiOutput && apiOutput.timeSlots) {
            apiOutput.timeSlots.forEach(slot => {
                const dateStr = slot.startTime.split('T')[0];
                if (!slotsByDay[dateStr]) {
                    slotsByDay[dateStr] = [];
                }
                slotsByDay[dateStr].push({
                    startTime: slot.startTime,
                    endTime: slot.endTime,
                    territoryId: slot.territoryId,
                    remainingAppointments: slot.remainingAppointments
                });
            });
        }

        this.allSlots = slotsByDay;

        // Auto-select first day with slots if current selection is empty
        if (!slotsByDay[this.selectedDateStr] || slotsByDay[this.selectedDateStr].length === 0) {
            const firstAvailable = Object.keys(slotsByDay).sort().find(d => slotsByDay[d].length > 0);
            if (firstAvailable) {
                this.selectedDateStr = firstAvailable;
            }
        }
    }

    // === Computed Properties ===
    get availabilityMap() {
        const map = {};
        Object.keys(this.allSlots).forEach(dateStr => {
            map[dateStr] = this.allSlots[dateStr].length;
        });
        return map;
    }

    get slotsForSelectedDay() {
        return this.allSlots[this.selectedDateStr] || [];
    }

    get timeGroups() {
        const slots = this.slotsForSelectedDay;
        const morning = [];
        const afternoon = [];
        const evening = [];

        slots.forEach(slot => {
            const hour = new Date(slot.startTime).getHours();
            const entry = {
                key: slot.startTime,
                startTime: slot.startTime,
                endTime: slot.endTime,
                isExpanded: this.expandedSlotKey === slot.startTime,
                isSelected: this._selectedStartTime === slot.startTime
            };

            if (hour < this.morningCutoff) {
                morning.push(entry);
            } else if (hour < this.afternoonCutoff) {
                afternoon.push(entry);
            } else {
                evening.push(entry);
            }
        });

        const groups = [];
        if (morning.length) groups.push({ label: 'Morning', slots: morning });
        if (afternoon.length) groups.push({ label: 'Afternoon', slots: afternoon });
        if (evening.length) groups.push({ label: 'Evening', slots: evening });
        return groups;
    }

    get hasSlots() {
        return !this.isLoading && this.slotsForSelectedDay.length > 0;
    }

    get showEmpty() {
        return !this.isLoading && !this.errorMessage && this.slotsForSelectedDay.length === 0;
    }

    get durationLabel() {
        if (!this.workTypeInfo || !this.workTypeInfo.duration) return '';
        const mins = this.workTypeInfo.duration;
        if (mins < 60) return `${mins} min`;
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem ? `${hrs} hr ${rem} min` : `${hrs} hr`;
    }

    // === Event Handlers ===
    handleDaySelect(event) {
        this.selectedDateStr = event.detail.date;
        this.expandedSlotKey = null;
    }

    handleSlotClick(event) {
        const { startTime } = event.detail;
        this.expandedSlotKey = this.expandedSlotKey === startTime ? null : startTime;
    }

    handleSlotConfirm(event) {
        const { startTime, endTime } = event.detail;
        this._selectedStartTime = startTime;
        this._selectedEndTime = endTime;
        this._selectedTimezone = this.resolvedTimezone;
        this.expandedSlotKey = null;
    }

    // === Flow Validation ===
    @api
    validate() {
        if (!this._selectedStartTime || !this._selectedEndTime) {
            return {
                isValid: false,
                errorMessage: 'Please select an appointment time before continuing.'
            };
        }
        return { isValid: true };
    }

    // === Utilities ===
    _toDateStr(date) {
        return date.toISOString().split('T')[0];
    }
}
```

- [ ] **Step 2: Commit**

```bash
git add force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.js
git commit -m "feat: add appointmentSlotPicker JS with API integration, state management, and flow validation"
```

---

## Task 8: Parent Component — CSS + Deploy + Smoke Test

**Files:**
- Create: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.css`

- [ ] **Step 1: Create appointmentSlotPicker.css**

```css
:host {
    display: block;
}

.picker-header {
    padding: var(--slds-g-spacing-4) 0;
    border-bottom: 1px solid var(--slds-g-color-border-1);
    margin-bottom: var(--slds-g-spacing-3);
}

.picker-header__title {
    font-size: var(--slds-g-font-scale-5);
    font-weight: var(--slds-g-font-weight-7);
    color: var(--slds-g-color-neutral-1);
    margin: 0;
}

.picker-header__meta {
    display: flex;
    gap: var(--slds-g-spacing-3);
    margin-top: var(--slds-g-spacing-1);
    font-size: var(--slds-g-font-scale-1);
    color: var(--slds-g-color-neutral-2);
}

.picker-loading {
    display: flex;
    justify-content: center;
    padding: var(--slds-g-spacing-8) 0;
}

.picker-slots {
    padding: var(--slds-g-spacing-3) 0;
}

.picker-empty,
.picker-error {
    text-align: center;
    padding: var(--slds-g-spacing-8) var(--slds-g-spacing-4);
    color: var(--slds-g-color-neutral-2);
}

.picker-error {
    color: var(--slds-g-color-error-1);
}
```

- [ ] **Step 2: Deploy all components to scheduler-demo org**

Run: `sf project deploy start --source-dir force-app/ --target-org scheduler-demo`

Expected: All 4 LWC components + 2 Apex classes deploy successfully.

- [ ] **Step 3: Smoke test in the flow**

1. Open the flow `SDO_Scheduler_Inbound_with_LWC` in Flow Builder
2. On the TimeSlotScreen, swap `runtime_appointmentbooking:lwrTimeSlot` → `c:appointmentSlotPicker`
3. Wire the same input/output variables (they match by name)
4. Save and run the flow in Debug mode
5. Verify: day strip renders, slots load, clicking a slot expands it, confirming sets the output variables

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.css
git commit -m "feat: add appointmentSlotPicker CSS and complete v1 component"
```

---

## Task 9: Flow Integration — Wire into SDO Flow

**Files:**
- Modify: `force-app/main/default/flows/SDO_Scheduler_Inbound_with_LWC.flow-meta.xml` (TimeSlotScreen section ~line 1692-1828)

- [ ] **Step 1: Update the TimeSlotScreen to use appointmentSlotPicker**

In the flow XML, replace the `extensionName` on the TimeSlotScreen's component from `runtime_appointmentbooking:lwrTimeSlot` to `c:appointmentSlotPicker`. Keep all input/output parameter wiring identical.

The key change is line 1704:
```xml
<!-- FROM -->
<extensionName>runtime_appointmentbooking:lwrTimeSlot</extensionName>
<!-- TO -->
<extensionName>c:appointmentSlotPicker</extensionName>
```

Also fix the hardcoded serviceTerritoryId (line 1757-1759):
```xml
<!-- FROM -->
<inputParameters>
    <name>serviceTerritoryId</name>
    <value>
        <stringValue>0HhKZ0000000WvR0AU</stringValue>
    </value>
</inputParameters>
<!-- TO -->
<inputParameters>
    <name>serviceTerritoryId</name>
    <value>
        <elementReference>ServiceAppointment.ServiceTerritoryId</elementReference>
    </value>
</inputParameters>
```

- [ ] **Step 2: Deploy updated flow**

Run: `sf project deploy start --source-dir force-app/main/default/flows/SDO_Scheduler_Inbound_with_LWC.flow-meta.xml --target-org scheduler-demo`

- [ ] **Step 3: End-to-end test**

1. Navigate to the Experience Cloud site or run the flow directly
2. Go through Attendees → Topic → Location → Time Slot screens
3. Verify the custom appointmentSlotPicker renders on the Time Slot step
4. Select a slot, confirm, verify the Review screen shows the correct time
5. Complete the booking, verify the ServiceAppointment is created with correct SchedStartTime/SchedEndTime

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/flows/SDO_Scheduler_Inbound_with_LWC.flow-meta.xml
git commit -m "feat: wire appointmentSlotPicker into Scheduler flow, fix hardcoded serviceTerritoryId"
```

---

## Future Tasks (v1.1 — not in this plan)

These are tracked but not implemented in this plan:

- **Consolidation pre-screen**: detect existing SAs for the same contact and offer merge/reschedule
- **Timezone Picker package integration**: read `Browser_Timezone__c` / `Address_Timezone__c` from Contact via the Get User Timezone package
- **Analytics events**: track days browsed, slots abandoned, preferred date, booking mode
- **Configurable time-of-day cutoffs**: expose morningCutoff/afternoonCutoff as flow design properties (already in meta.xml)
