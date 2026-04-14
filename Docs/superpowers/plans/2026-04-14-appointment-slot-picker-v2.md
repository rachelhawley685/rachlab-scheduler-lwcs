# Appointment Slot Picker v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the appointment slot picker LWC with a split-panel layout (mini month calendar + time chips), "Next Available" button with inline date/time, duplicate appointment detection banner, and `@api timezone` input.

**Architecture:** Parent flow-screen LWC (`appointmentSlotPicker`) orchestrates state, API calls, and flow I/O. Two child LWCs handle rendering: `slotCalendar` (new mini month grid replacing `slotDayStrip`) and `slotTimeGroup` (restyled to render pill-shaped chips inline instead of delegating to `slotCard`). Apex controller adds `getExistingAppointments` method. Old components (`slotDayStrip`, `slotCard`) are deleted.

**Tech Stack:** LWC (ES modules), Apex, Salesforce Scheduler REST API (`getAppointmentCandidates`), SLDS 2 styling hooks. Target org: `scheduler-demo` (bh@fy26.sched.demo).

**Spec:** `Docs/superpowers/specs/2026-04-14-appointment-slot-picker-v2-design.md`

---

## File Structure

```
force-app/main/default/
├── classes/
│   ├── SchedulerSlotService.cls            — Modify: add getExistingAppointments method
│   └── SchedulerSlotServiceTest.cls        — Modify: add test for getExistingAppointments
├── lwc/
│   ├── appointmentSlotPicker/              — Modify: rewrite HTML/CSS/JS for split panel layout
│   │   ├── appointmentSlotPicker.js        — New inputs, Next Available, duplicate banner, timezone
│   │   ├── appointmentSlotPicker.html      — Split panel layout
│   │   ├── appointmentSlotPicker.css       — Split panel styles
│   │   └── appointmentSlotPicker.js-meta.xml — Add contactId, timezone properties
│   ├── slotCalendar/                       — Create: mini month calendar
│   │   ├── slotCalendar.js
│   │   ├── slotCalendar.html
│   │   ├── slotCalendar.css
│   │   └── slotCalendar.js-meta.xml
│   ├── slotTimeGroup/                      — Modify: inline chips, remove slotCard dependency
│   │   ├── slotTimeGroup.js
│   │   ├── slotTimeGroup.html
│   │   └── slotTimeGroup.css
│   ├── slotDayStrip/                       — Delete
│   └── slotCard/                           — Delete
```

---

## Task 1: Apex — Add `getExistingAppointments` Method

**Files:**
- Modify: `force-app/main/default/classes/SchedulerSlotService.cls`
- Modify: `force-app/main/default/classes/SchedulerSlotServiceTest.cls`

- [ ] **Step 1: Add `getExistingAppointments` method to `SchedulerSlotService.cls`**

Add this method before the `normalizeDateTime` helper (above line 115):

```java
@AuraEnabled(cacheable=false)
public static List<Map<String, Object>> getExistingAppointments(
    String workTypeGroupId,
    String contactId,
    Integer lookbackDays
) {
    List<Map<String, Object>> results = new List<Map<String, Object>>();
    if (String.isBlank(contactId) || String.isBlank(workTypeGroupId)) {
        return results;
    }

    DateTime windowEnd = DateTime.now().addDays(lookbackDays != null ? lookbackDays : 14);

    List<ServiceAppointment> existing = [
        SELECT Id, SchedStartTime, WorkType.Name
        FROM ServiceAppointment
        WHERE ContactId = :contactId
          AND WorkType.WorkTypeGroupId = :workTypeGroupId
          AND SchedStartTime >= :DateTime.now()
          AND SchedStartTime <= :windowEnd
          AND Status != 'Canceled'
        ORDER BY SchedStartTime ASC
        LIMIT 5
    ];

    for (ServiceAppointment sa : existing) {
        Map<String, Object> entry = new Map<String, Object>();
        entry.put('startTime', sa.SchedStartTime.format('yyyy-MM-dd\'T\'HH:mm:ss.SSSZ'));
        entry.put('workTypeName', sa.WorkType.Name);
        results.add(entry);
    }

    return results;
}
```

- [ ] **Step 2: Add test method to `SchedulerSlotServiceTest.cls`**

Add this test method after the existing `testGetSlots_missingTerritory` method:

```java
@IsTest
static void testGetExistingAppointments_blankContact() {
    Test.startTest();
    List<Map<String, Object>> results = SchedulerSlotService.getExistingAppointments(
        '0VSxx0000000001AAA',
        null,
        14
    );
    Test.stopTest();

    System.assertEquals(0, results.size(), 'Should return empty list for blank contactId');
}

@IsTest
static void testGetExistingAppointments_blankWorkTypeGroup() {
    Test.startTest();
    List<Map<String, Object>> results = SchedulerSlotService.getExistingAppointments(
        null,
        '003xx0000000001AAA',
        14
    );
    Test.stopTest();

    System.assertEquals(0, results.size(), 'Should return empty list for blank workTypeGroupId');
}
```

- [ ] **Step 3: Deploy and run tests**

Run:
```bash
sf project deploy start --source-dir force-app/main/default/classes --target-org scheduler-demo --test-level RunLocalTests
```

Expected: All tests pass. Verify `getExistingAppointments` compiles and blank-input guard works.

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/classes/SchedulerSlotService.cls \
       force-app/main/default/classes/SchedulerSlotServiceTest.cls
git commit -m "feat: add getExistingAppointments method for duplicate detection"
```

---

## Task 2: Create `slotCalendar` Child LWC

**Files:**
- Create: `force-app/main/default/lwc/slotCalendar/slotCalendar.js`
- Create: `force-app/main/default/lwc/slotCalendar/slotCalendar.html`
- Create: `force-app/main/default/lwc/slotCalendar/slotCalendar.css`
- Create: `force-app/main/default/lwc/slotCalendar/slotCalendar.js-meta.xml`

- [ ] **Step 1: Create `slotCalendar.js-meta.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>false</isExposed>
</LightningComponentBundle>
```

- [ ] **Step 2: Create `slotCalendar.js`**

```javascript
import { LightningElement, api } from 'lwc';

export default class SlotCalendar extends LightningElement {
    @api selectedDate;         // 'YYYY-MM-DD'
    @api availabilityMap = {}; // { 'YYYY-MM-DD': slotCount }
    @api timezone;             // IANA timezone string

    _displayYear;
    _displayMonth; // 0-indexed

    connectedCallback() {
        const target = this.selectedDate ? new Date(this.selectedDate + 'T12:00:00') : new Date();
        this._displayYear = target.getFullYear();
        this._displayMonth = target.getMonth();
    }

    get monthLabel() {
        const date = new Date(this._displayYear, this._displayMonth, 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    get weekdays() {
        return ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    }

    get calendarDays() {
        const year = this._displayYear;
        const month = this._displayMonth;
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const today = new Date();
        const todayStr = this._formatDateStr(today.getFullYear(), today.getMonth() + 1, today.getDate());

        const days = [];

        // Leading blanks for days before the 1st
        for (let i = 0; i < firstDay; i++) {
            days.push({ key: `blank-${i}`, dayNum: '', dateStr: '', isBlank: true,
                         isSelected: false, hasSlots: false, isPast: false, className: 'cal-day cal-day_blank' });
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = this._formatDateStr(year, month + 1, d);
            const slotCount = this.availabilityMap[dateStr] || 0;
            const isSelected = dateStr === this.selectedDate;
            const isPast = dateStr < todayStr;
            const hasSlots = slotCount > 0;

            let cls = 'cal-day';
            if (isSelected) cls += ' cal-day_selected';
            if (isPast) cls += ' cal-day_past';
            if (!hasSlots && !isPast) cls += ' cal-day_empty';

            days.push({
                key: dateStr,
                dayNum: d,
                dateStr,
                isBlank: false,
                isSelected,
                hasSlots,
                isPast,
                className: cls,
                dotClass: hasSlots ? 'cal-dot cal-dot_available' : 'cal-dot'
            });
        }

        return days;
    }

    handlePrevMonth() {
        if (this._displayMonth === 0) {
            this._displayMonth = 11;
            this._displayYear--;
        } else {
            this._displayMonth--;
        }
    }

    handleNextMonth() {
        if (this._displayMonth === 11) {
            this._displayMonth = 0;
            this._displayYear++;
        } else {
            this._displayMonth++;
        }
    }

    handleDayClick(event) {
        const dateStr = event.currentTarget.dataset.date;
        if (!dateStr) return;
        // Don't allow clicking past days
        const today = new Date();
        const todayStr = this._formatDateStr(today.getFullYear(), today.getMonth() + 1, today.getDate());
        if (dateStr < todayStr) return;

        this.dispatchEvent(new CustomEvent('dayselect', {
            detail: { date: dateStr }
        }));
    }

    // Navigate calendar to show a specific month
    @api
    goToDate(dateStr) {
        if (!dateStr) return;
        const d = new Date(dateStr + 'T12:00:00');
        this._displayYear = d.getFullYear();
        this._displayMonth = d.getMonth();
    }

    _formatDateStr(year, month, day) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
}
```

- [ ] **Step 3: Create `slotCalendar.html`**

```html
<template>
    <div class="cal-container">
        <div class="cal-header">
            <button class="cal-nav" onclick={handlePrevMonth} aria-label="Previous month">&lsaquo;</button>
            <span class="cal-month-label">{monthLabel}</span>
            <button class="cal-nav" onclick={handleNextMonth} aria-label="Next month">&rsaquo;</button>
        </div>
        <div class="cal-grid">
            <template for:each={weekdays} for:item="wd">
                <span key={wd} class="cal-weekday">{wd}</span>
            </template>
            <template for:each={calendarDays} for:item="day">
                <template lwc:if={day.isBlank}>
                    <span key={day.key} class={day.className}></span>
                </template>
                <template lwc:elseif={day.isPast}>
                    <span key={day.key} class={day.className}>
                        <span class="cal-day-num">{day.dayNum}</span>
                    </span>
                </template>
                <template lwc:else>
                    <button key={day.key} class={day.className} data-date={day.dateStr}
                            onclick={handleDayClick}>
                        <span class="cal-day-num">{day.dayNum}</span>
                        <span class={day.dotClass}></span>
                    </button>
                </template>
            </template>
        </div>
    </div>
</template>
```

- [ ] **Step 4: Create `slotCalendar.css`**

```css
.cal-container {
    background: var(--slds-g-color-surface-1);
    border: 1px solid var(--slds-g-color-border-1);
    border-radius: 8px;
    padding: 12px;
}

.cal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}

.cal-month-label {
    font-size: 14px;
    font-weight: 600;
}

.cal-nav {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    font-size: 18px;
    cursor: pointer;
    color: var(--slds-g-color-neutral-1);
    border-radius: 50%;
}

.cal-nav:hover {
    background: var(--slds-g-color-surface-2);
}

.cal-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 2px;
    text-align: center;
}

.cal-weekday {
    font-size: 10px;
    font-weight: 600;
    color: var(--slds-g-color-neutral-2);
    padding: 4px 0;
}

.cal-day {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 2px;
    min-height: 32px;
    border: none;
    background: transparent;
    cursor: pointer;
    border-radius: 50%;
    font-size: 12px;
    position: relative;
}

.cal-day_blank {
    cursor: default;
}

.cal-day_past {
    opacity: 0.3;
    cursor: default;
}

.cal-day_empty {
    opacity: 0.5;
}

.cal-day:hover:not(.cal-day_blank):not(.cal-day_past) {
    background: var(--slds-g-color-surface-2);
}

.cal-day_selected {
    background: #0176d3;
    color: white;
    opacity: 1;
}

.cal-day_selected:hover {
    background: #014486;
}

.cal-day-num {
    line-height: 1;
}

.cal-dot {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: transparent;
    margin-top: 1px;
}

.cal-dot_available {
    background: #2e844a;
}

.cal-day_selected .cal-dot_available {
    background: white;
}
```

- [ ] **Step 5: Deploy to verify compilation**

Run:
```bash
sf project deploy start --source-dir force-app/main/default/lwc/slotCalendar --target-org scheduler-demo
```

Expected: Deployment succeeded.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/slotCalendar/
git commit -m "feat: add slotCalendar mini month LWC with availability dots"
```

---

## Task 3: Restyle `slotTimeGroup` — Inline Chips

**Files:**
- Modify: `force-app/main/default/lwc/slotTimeGroup/slotTimeGroup.js`
- Modify: `force-app/main/default/lwc/slotTimeGroup/slotTimeGroup.html`
- Modify: `force-app/main/default/lwc/slotTimeGroup/slotTimeGroup.css`

- [ ] **Step 1: Rewrite `slotTimeGroup.js`**

Replace the entire contents of `slotTimeGroup.js` with:

```javascript
import { LightningElement, api } from 'lwc';

export default class SlotTimeGroup extends LightningElement {
    @api label;           // 'Morning', 'Afternoon', 'Evening'
    @api slots = [];      // [{ key, startTime, endTime }]
    @api selectedKey;     // startTime of the currently selected slot
    @api timezone;        // IANA timezone string

    get slotCount() {
        return this.slots ? this.slots.length : 0;
    }

    get chipSlots() {
        return (this.slots || []).map(slot => ({
            ...slot,
            label: this._formatTime(slot.startTime),
            isSelected: slot.key === this.selectedKey,
            chipClass: slot.key === this.selectedKey
                ? 'chip chip_selected'
                : 'chip'
        }));
    }

    handleChipClick(event) {
        const startTime = event.currentTarget.dataset.start;
        const endTime = event.currentTarget.dataset.end;
        this.dispatchEvent(new CustomEvent('slotselect', {
            detail: { startTime, endTime },
            bubbles: true,
            composed: true
        }));
    }

    _formatTime(isoStr) {
        if (!isoStr) return '';
        const dt = new Date(isoStr);
        return dt.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: this.timezone || undefined
        });
    }
}
```

- [ ] **Step 2: Rewrite `slotTimeGroup.html`**

Replace the entire contents with:

```html
<template>
    <div class="time-group">
        <div class="time-group__header">
            <span class="time-group__label">{label}</span>
            <span class="time-group__count">{slotCount}</span>
        </div>
        <div class="time-group__chips">
            <template for:each={chipSlots} for:item="slot">
                <button key={slot.key}
                        class={slot.chipClass}
                        data-start={slot.startTime}
                        data-end={slot.endTime}
                        onclick={handleChipClick}>
                    {slot.label}
                </button>
            </template>
        </div>
    </div>
</template>
```

- [ ] **Step 3: Rewrite `slotTimeGroup.css`**

Replace the entire contents with:

```css
.time-group {
    margin-bottom: 12px;
}

.time-group__header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
}

.time-group__label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--slds-g-color-neutral-1);
    letter-spacing: 0.5px;
}

.time-group__count {
    font-size: 11px;
    color: var(--slds-g-color-neutral-2);
}

.time-group__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.chip {
    padding: 6px 16px;
    border: 1px solid var(--slds-g-color-border-1);
    border-radius: 20px;
    font-size: 14px;
    background: var(--slds-g-color-surface-1);
    cursor: pointer;
    transition: all 0.1s ease;
    font-family: inherit;
}

.chip:hover {
    border-color: #0176d3;
}

.chip_selected {
    border-color: #0176d3;
    border-width: 2px;
    background: #eef4fb;
    color: #0176d3;
    font-weight: 600;
    padding: 5px 15px; /* compensate for 2px border */
}
```

- [ ] **Step 4: Deploy to verify**

Run:
```bash
sf project deploy start --source-dir force-app/main/default/lwc/slotTimeGroup --target-org scheduler-demo
```

Expected: Deployment succeeded. (Component won't render correctly yet — parent hasn't been updated.)

- [ ] **Step 5: Commit**

```bash
git add force-app/main/default/lwc/slotTimeGroup/
git commit -m "feat: restyle slotTimeGroup with inline pill-shaped time chips"
```

---

## Task 4: Rewrite Parent `appointmentSlotPicker`

**Files:**
- Modify: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.js`
- Modify: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.html`
- Modify: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.css`
- Modify: `force-app/main/default/lwc/appointmentSlotPicker/appointmentSlotPicker.js-meta.xml`

- [ ] **Step 1: Update `appointmentSlotPicker.js-meta.xml`**

Add `contactId` and `timezone` properties. Insert these lines after the `validationErrors` property (before the custom config comment):

```xml
            <property name="contactId" label="Contact Id" type="String" />
            <property name="timezone" label="Timezone (IANA)" type="String" />
```

- [ ] **Step 2: Rewrite `appointmentSlotPicker.js`**

Replace the entire file contents with:

```javascript
import { LightningElement, api, track } from 'lwc';
import getSlots from '@salesforce/apex/SchedulerSlotService.getSlots';
import getWorkTypeGroupInfo from '@salesforce/apex/SchedulerSlotService.getWorkTypeGroupInfo';
import getExistingAppointments from '@salesforce/apex/SchedulerSlotService.getExistingAppointments';

export default class AppointmentSlotPicker extends LightningElement {
    // === Flow Inputs (match lwrTimeSlot contract) ===
    @api isAnonymousBooking = false;
    @api workTypeGroupId;
    @api serviceResourceId;
    @api serviceResources;
    @api serviceTerritoryId;
    @api currStartDate;
    @api isInbound = false;
    @api validationErrors;
    @api showTimeZonePicklist = false;

    // v2 inputs
    @api contactId;
    @api timezone;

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

    @api get schedStartTime() {
        return this._selectedStartTime ? new Date(this._selectedStartTime) : null;
    }
    @api get schedEndTime() {
        return this._selectedEndTime ? new Date(this._selectedEndTime) : null;
    }

    // === Internal State ===
    @track allSlots = {};
    @track workTypeInfo;
    @track existingAppointments = [];
    selectedDateStr;
    isLoading = false;
    errorMessage;
    resolvedTimezone;
    bannerDismissed = false;

    // === Lifecycle ===
    connectedCallback() {
        this.resolvedTimezone = this.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
        this._selectedTimezone = this.resolvedTimezone;
        this._initDates();
        this._loadWorkTypeInfo();
        this._fetchSlots();
        this._checkExistingAppointments();
    }

    // === Date Window ===
    _initDates() {
        const today = new Date();
        this._windowStart = today;
        this._windowEnd = new Date(today);
        this._windowEnd.setDate(this._windowEnd.getDate() + this.lookbackDays);
        this.selectedDateStr = this._toDateStr(today);
    }

    // === API Calls ===
    async _loadWorkTypeInfo() {
        if (!this.workTypeGroupId) return;
        try {
            this.workTypeInfo = await getWorkTypeGroupInfo({
                workTypeGroupId: this.workTypeGroupId,
                serviceTerritoryId: this.serviceTerritoryId || null
            });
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
            const detail = err?.body?.message || err?.message || JSON.stringify(err);
            this.errorMessage = 'Unable to load available times: ' + detail;
        } finally {
            this.isLoading = false;
        }
    }

    async _checkExistingAppointments() {
        if (!this.contactId || !this.workTypeGroupId) return;
        try {
            this.existingAppointments = await getExistingAppointments({
                workTypeGroupId: this.workTypeGroupId,
                contactId: this.contactId,
                lookbackDays: this.lookbackDays
            });
        } catch (err) {
            console.error('Failed to check existing appointments', err);
        }
    }

    _processSlots(apiOutput) {
        const slotsByDay = {};
        const candidates = (apiOutput && apiOutput.candidates) || [];

        candidates.forEach(candidate => {
            const dateStr = candidate.startTime.split('T')[0];
            if (!slotsByDay[dateStr]) {
                slotsByDay[dateStr] = [];
            }

            const existing = slotsByDay[dateStr].find(s => s.startTime === candidate.startTime);
            if (existing) {
                const newResources = candidate.resources || [];
                newResources.forEach(r => {
                    if (!existing.resources.includes(r)) {
                        existing.resources.push(r);
                    }
                });
            } else {
                slotsByDay[dateStr].push({
                    startTime: candidate.startTime,
                    endTime: candidate.endTime,
                    territoryId: candidate.territoryId,
                    resources: [...(candidate.resources || [])]
                });
            }
        });

        this.allSlots = slotsByDay;

        // Auto-select first available day and earliest slot
        const firstAvailable = Object.keys(slotsByDay).sort().find(d => slotsByDay[d].length > 0);
        if (firstAvailable) {
            this.selectedDateStr = firstAvailable;
            const earliest = slotsByDay[firstAvailable][0];
            this._selectedStartTime = earliest.startTime;
            this._selectedEndTime = earliest.endTime;
            this._selectedTimezone = this.resolvedTimezone;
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

    get selectedDayLabel() {
        if (!this.selectedDateStr) return '';
        const d = new Date(this.selectedDateStr + 'T12:00:00');
        return d.toLocaleDateString('en-US', {
            weekday: 'short', month: 'short', day: 'numeric',
            timeZone: this.resolvedTimezone || undefined
        });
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
                endTime: slot.endTime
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
        if (morning.length) groups.push({ label: 'Morning', key: 'morning', slots: morning });
        if (afternoon.length) groups.push({ label: 'Afternoon', key: 'afternoon', slots: afternoon });
        if (evening.length) groups.push({ label: 'Evening', key: 'evening', slots: evening });
        return groups;
    }

    get showSplitPanel() {
        return !this.isLoading && !this.errorMessage;
    }

    get hasSlots() {
        return this.slotsForSelectedDay.length > 0;
    }

    get showEmpty() {
        return this.slotsForSelectedDay.length === 0;
    }

    get durationLabel() {
        if (!this.workTypeInfo || !this.workTypeInfo.duration) return '';
        const val = this.workTypeInfo.duration;
        const type = (this.workTypeInfo.durationType || 'Minutes').toLowerCase();

        if (type === 'hours') {
            const whole = Math.floor(val);
            const fracMins = Math.round((val - whole) * 60);
            if (whole === 0) return `${fracMins} min`;
            return fracMins ? `${whole} hr ${fracMins} min` : `${whole} hr`;
        }
        if (val < 60) return `${val} min`;
        const hrs = Math.floor(val / 60);
        const rem = val % 60;
        return rem ? `${hrs} hr ${rem} min` : `${hrs} hr`;
    }

    get timezoneLabel() {
        return this.resolvedTimezone || '';
    }

    // --- Next Available ---
    get nextAvailableSlot() {
        const allDays = Object.keys(this.allSlots).sort();
        for (const day of allDays) {
            if (this.allSlots[day].length > 0) {
                return this.allSlots[day][0];
            }
        }
        return null;
    }

    get nextAvailableLabel() {
        const slot = this.nextAvailableSlot;
        if (!slot) return '';
        const dt = new Date(slot.startTime);
        const dateStr = dt.toLocaleDateString('en-US', {
            month: 'short', day: 'numeric',
            timeZone: this.resolvedTimezone || undefined
        });
        const timeStr = dt.toLocaleTimeString('en-US', {
            hour: 'numeric', minute: '2-digit',
            timeZone: this.resolvedTimezone || undefined
        });
        return `Next Available: ${dateStr}, ${timeStr}`;
    }

    get hasNextAvailable() {
        return this.nextAvailableSlot != null && !this.isLoading;
    }

    // --- Duplicate Banner ---
    get showDuplicateBanner() {
        return this.existingAppointments.length > 0 && !this.bannerDismissed;
    }

    get duplicateBannerText() {
        if (this.existingAppointments.length === 0) return '';
        const appt = this.existingAppointments[0];
        const dt = new Date(appt.startTime);
        const dateStr = dt.toLocaleDateString('en-US', {
            month: 'short', day: 'numeric',
            timeZone: this.resolvedTimezone || undefined
        });
        const timeStr = dt.toLocaleTimeString('en-US', {
            hour: 'numeric', minute: '2-digit',
            timeZone: this.resolvedTimezone || undefined
        });
        return `You already have a ${appt.workTypeName} appointment on ${dateStr} at ${timeStr}.`;
    }

    // === Event Handlers ===
    handleDaySelect(event) {
        this.selectedDateStr = event.detail.date;
    }

    handleSlotSelect(event) {
        const { startTime, endTime } = event.detail;
        this._selectedStartTime = startTime;
        this._selectedEndTime = endTime;
        this._selectedTimezone = this.resolvedTimezone;
    }

    handleNextAvailable() {
        const slot = this.nextAvailableSlot;
        if (!slot) return;
        const dateStr = slot.startTime.split('T')[0];

        // Navigate calendar to that month
        const calendarEl = this.template.querySelector('c-slot-calendar');
        if (calendarEl) {
            calendarEl.goToDate(dateStr);
        }

        this.selectedDateStr = dateStr;
        this._selectedStartTime = slot.startTime;
        this._selectedEndTime = slot.endTime;
        this._selectedTimezone = this.resolvedTimezone;
    }

    handleDismissBanner() {
        this.bannerDismissed = true;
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

- [ ] **Step 3: Rewrite `appointmentSlotPicker.html`**

Replace the entire file contents with:

```html
<template>
    <!-- Header -->
    <div class="picker-header">
        <div class="picker-header__left">
            <template lwc:if={workTypeInfo}>
                <h2 class="picker-header__title">{workTypeInfo.name}</h2>
                <div class="picker-header__meta">
                    <span>{durationLabel}</span>
                    <span class="picker-header__sep">&middot;</span>
                    <span>Times shown in: {timezoneLabel}</span>
                </div>
            </template>
        </div>
        <template lwc:if={hasNextAvailable}>
            <button class="picker-next-btn" onclick={handleNextAvailable}>
                {nextAvailableLabel} &rarr;
            </button>
        </template>
    </div>

    <!-- Duplicate Appointment Banner -->
    <template lwc:if={showDuplicateBanner}>
        <div class="picker-banner">
            <span class="picker-banner__icon">&#9888;</span>
            <span class="picker-banner__text">{duplicateBannerText}</span>
            <button class="picker-banner__dismiss" onclick={handleDismissBanner}
                    aria-label="Dismiss">&times;</button>
        </div>
    </template>

    <!-- Loading -->
    <template lwc:if={isLoading}>
        <div class="picker-loading">
            <lightning-spinner alternative-text="Loading available times" size="medium"></lightning-spinner>
        </div>
    </template>

    <!-- Error State -->
    <template lwc:if={errorMessage}>
        <div class="picker-error">
            <p>{errorMessage}</p>
        </div>
    </template>

    <!-- Split Panel (visible once loading completes, no error) -->
    <template lwc:if={showSplitPanel}>
        <div class="picker-split">
            <!-- Left: Calendar -->
            <div class="picker-split__cal">
                <c-slot-calendar
                    selected-date={selectedDateStr}
                    availability-map={availabilityMap}
                    timezone={resolvedTimezone}
                    ondayselect={handleDaySelect}
                ></c-slot-calendar>
            </div>

            <!-- Right: Time Chips or Empty Message -->
            <div class="picker-split__slots">
                <div class="picker-split__day-label">{selectedDayLabel}</div>
                <template lwc:if={hasSlots}>
                    <template for:each={timeGroups} for:item="group">
                        <c-slot-time-group
                            key={group.key}
                            label={group.label}
                            slots={group.slots}
                            selected-key={_selectedStartTime}
                            timezone={resolvedTimezone}
                            onslotselect={handleSlotSelect}
                        ></c-slot-time-group>
                    </template>
                </template>
                <template lwc:if={showEmpty}>
                    <div class="picker-empty-msg">No available times on this day.</div>
                </template>
            </div>
        </div>
    </template>
</template>
```

- [ ] **Step 4: Rewrite `appointmentSlotPicker.css`**

Replace the entire file contents with:

```css
:host {
    display: block;
}

/* --- Header --- */
.picker-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--slds-g-color-border-1);
    margin-bottom: 12px;
}

.picker-header__title {
    font-size: 18px;
    font-weight: 700;
    color: var(--slds-g-color-neutral-1);
    margin: 0;
}

.picker-header__meta {
    display: flex;
    gap: 6px;
    margin-top: 2px;
    font-size: 13px;
    color: var(--slds-g-color-neutral-2);
}

.picker-header__sep {
    color: var(--slds-g-color-neutral-3);
}

.picker-next-btn {
    background: #0176d3;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 6px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    font-family: inherit;
}

.picker-next-btn:hover {
    background: #014486;
}

/* --- Duplicate Banner --- */
.picker-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    background: #fef3cd;
    border: 1px solid #ffc107;
    border-radius: 6px;
    margin-bottom: 12px;
    font-size: 13px;
}

.picker-banner__icon {
    font-size: 16px;
    flex-shrink: 0;
}

.picker-banner__text {
    flex: 1;
}

.picker-banner__dismiss {
    background: none;
    border: none;
    font-size: 18px;
    cursor: pointer;
    color: var(--slds-g-color-neutral-2);
    padding: 0 4px;
    line-height: 1;
}

/* --- Split Panel --- */
.picker-split {
    display: flex;
    gap: 16px;
}

.picker-split__cal {
    flex: 0 0 220px;
}

.picker-split__slots {
    flex: 1;
    min-width: 0;
}

.picker-split__day-label {
    font-size: 14px;
    font-weight: 600;
    color: var(--slds-g-color-neutral-1);
    margin-bottom: 10px;
}

/* --- States --- */
.picker-loading {
    display: flex;
    justify-content: center;
    padding: 48px 0;
}

.picker-error {
    text-align: center;
    padding: 24px 16px;
    color: var(--slds-g-color-error-1);
}

.picker-empty-msg {
    text-align: center;
    padding: 24px 16px;
    color: var(--slds-g-color-neutral-2);
    font-size: 14px;
}
```

- [ ] **Step 5: Deploy all components**

Run:
```bash
sf project deploy start --source-dir force-app/main/default/lwc/appointmentSlotPicker --source-dir force-app/main/default/lwc/slotCalendar --source-dir force-app/main/default/lwc/slotTimeGroup --target-org scheduler-demo
```

Expected: Deployment succeeded.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/appointmentSlotPicker/
git commit -m "feat: rewrite appointmentSlotPicker with split panel, next available, duplicate banner"
```

---

## Task 5: Delete Old Components

**Files:**
- Delete: `force-app/main/default/lwc/slotDayStrip/` (entire folder)
- Delete: `force-app/main/default/lwc/slotCard/` (entire folder)

- [ ] **Step 1: Delete slotDayStrip and slotCard from the org**

Run:
```bash
sf project delete source --source-dir force-app/main/default/lwc/slotDayStrip --target-org scheduler-demo --no-prompt
sf project delete source --source-dir force-app/main/default/lwc/slotCard --target-org scheduler-demo --no-prompt
```

Expected: Components deleted from org. If `delete source` isn't supported or fails, use destructive changes:

Create `destructiveChanges/destructiveChanges.xml`:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
    <types>
        <members>slotDayStrip</members>
        <members>slotCard</members>
        <name>LightningComponentBundle</name>
    </types>
</Package>
```

Create `destructiveChanges/package.xml`:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
    <version>62.0</version>
</Package>
```

Deploy:
```bash
sf project deploy start --manifest destructiveChanges/package.xml --post-destructive-changes destructiveChanges/destructiveChanges.xml --target-org scheduler-demo
```

- [ ] **Step 2: Delete local files**

```bash
rm -rf force-app/main/default/lwc/slotDayStrip
rm -rf force-app/main/default/lwc/slotCard
```

- [ ] **Step 3: Commit**

```bash
git add -A force-app/main/default/lwc/slotDayStrip/ force-app/main/default/lwc/slotCard/
git commit -m "chore: remove slotDayStrip and slotCard, replaced by slotCalendar and inline chips"
```

---

## Task 6: Deploy and Verify End-to-End

- [ ] **Step 1: Deploy everything**

Run:
```bash
sf project deploy start --source-dir force-app/ --target-org scheduler-demo --test-level RunLocalTests
```

Expected: All components deploy, all tests pass.

- [ ] **Step 2: Smoke test in the debug flow**

1. Open the debug flow `RH_InboundNewTimeslot` in the scheduler-demo org
2. Run through to the time slot screen
3. Verify:
   - Split panel renders (calendar left, chips right)
   - Calendar shows current month with green availability dots
   - Clicking a day updates the right panel
   - Prev/Next month navigation works
   - Time chips are pill-shaped, grouped by Morning/Afternoon/Evening
   - Clicking a chip highlights it (blue)
   - "Next Available" button in header shows date/time
   - Clicking "Next Available" jumps to earliest slot
   - Header shows work type name, duration, and timezone
   - Flow's Next button advances to review screen
   - No vertical scrolling needed

- [ ] **Step 3: Commit any fixes from smoke test**

If any CSS tweaks or bug fixes are needed, commit them:
```bash
git add -A
git commit -m "fix: smoke test adjustments for v2 slot picker"
```
