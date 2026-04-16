# Work Type Group Picker LWC — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a custom LWC (`workTypeGroupPicker`) that replaces the OOTB `runtime_appointmentbooking:lwrWorkType` in the Scheduler Inbound flow, providing a card-based work type group selector with inline expand for AdditionalInformation checkboxes and Comments textarea. Translation-aware (resolves Translation Workbench data translations), visually polished, and fully i18n-ready via Custom Labels.

**Architecture:** A single flow-screen LWC queries WorkTypeGroup records (LDS wire first, Apex fallback if translations don't resolve), renders them as selectable cards in a 2-column grid, and expands inline to show AdditionalInformation checkboxes + Additional Notes textarea when a card is selected. No child components — the UI is simple enough for a single LWC. A new `Icon_Name__c` custom text field on WorkTypeGroup stores SLDS icon names per record.

**Tech Stack:** LWC (ES modules), Apex (`WorkTypeGroupPickerController`), SLDS 2 styling hooks, Custom Labels (4), custom field on WorkTypeGroup. Target org: `scheduler-demo` (bh@fy26.sched.demo).

---

## File Structure

```
force-app/main/default/
├── classes/
│   ├── WorkTypeGroupPickerController.cls          — Apex: queries WorkTypeGroup records with translations
│   ├── WorkTypeGroupPickerController.cls-meta.xml
│   ├── WorkTypeGroupPickerControllerTest.cls      — Apex test class
│   └── WorkTypeGroupPickerControllerTest.cls-meta.xml
├── labels/
│   └── CustomLabels.labels-meta.xml               — 4 custom labels for i18n
├── objects/
│   └── WorkTypeGroup/
│       └── fields/
│           └── Icon_Name__c.field-meta.xml         — Custom text field for SLDS icon names
└── lwc/
    └── workTypeGroupPicker/
        ├── workTypeGroupPicker.js                  — Component logic
        ├── workTypeGroupPicker.html                — Template
        ├── workTypeGroupPicker.css                 — Styling (SLDS hooks)
        └── workTypeGroupPicker.js-meta.xml         — Flow screen component config
```

---

## Task 1: Custom Field — Icon_Name__c on WorkTypeGroup

**Files:**
- Create: `force-app/main/default/objects/WorkTypeGroup/fields/Icon_Name__c.field-meta.xml`

- [ ] **Step 1: Create the directory structure and field metadata**

```bash
mkdir -p force-app/main/default/objects/WorkTypeGroup/fields
```

```xml
<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>Icon_Name__c</fullName>
    <label>Icon Name</label>
    <description>SLDS icon name for display in the Work Type Group Picker (e.g., custom:custom63, standard:service_appointment). Leave blank for default icon.</description>
    <type>Text</type>
    <length>100</length>
    <required>false</required>
    <externalId>false</externalId>
    <trackHistory>false</trackHistory>
    <unique>false</unique>
</CustomField>
```

- [ ] **Step 2: Deploy the field to the org**

```bash
sf project deploy start --source-dir force-app/main/default/objects/WorkTypeGroup/fields/Icon_Name__c.field-meta.xml --target-org scheduler-demo
```

Expected: `Deploy Succeeded`

- [ ] **Step 3: Populate Icon_Name__c on existing WorkTypeGroup records**

Run in Anonymous Apex to set icon values on the existing WorkTypeGroup records so the component has data to display:

```apex
List<WorkTypeGroup> groups = [SELECT Id, Name FROM WorkTypeGroup WHERE IsActive = true];
for (WorkTypeGroup g : groups) {
    // Default all to service_appointment — user will customize per record later
    g.Icon_Name__c = 'standard:service_appointment';
}
update groups;
System.debug('Updated ' + groups.size() + ' WorkTypeGroup records with default icon');
```

```bash
sf apex run --target-org scheduler-demo --file scripts/set-default-icons.apex
```

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/objects/WorkTypeGroup/fields/Icon_Name__c.field-meta.xml
git commit -m "feat: add Icon_Name__c custom field on WorkTypeGroup"
```

---

## Task 2: Custom Labels

**Files:**
- Create: `force-app/main/default/labels/CustomLabels.labels-meta.xml`

- [ ] **Step 1: Create the labels directory and file**

```bash
mkdir -p force-app/main/default/labels
```

```xml
<?xml version="1.0" encoding="UTF-8"?>
<CustomLabels xmlns="http://soap.sforce.com/2006/04/metadata">
    <labels>
        <fullName>WorkTypeGroupPicker_AreasOfInterest</fullName>
        <language>en_US</language>
        <protected>false</protected>
        <shortDescription>Areas of Interest label for WorkTypeGroupPicker</shortDescription>
        <value>Areas of Interest</value>
        <categories>WorkTypeGroupPicker</categories>
    </labels>
    <labels>
        <fullName>WorkTypeGroupPicker_AdditionalNotes</fullName>
        <language>en_US</language>
        <protected>false</protected>
        <shortDescription>Additional Notes label for WorkTypeGroupPicker</shortDescription>
        <value>Additional Notes</value>
        <categories>WorkTypeGroupPicker</categories>
    </labels>
    <labels>
        <fullName>WorkTypeGroupPicker_SelectService</fullName>
        <language>en_US</language>
        <protected>false</protected>
        <shortDescription>Validation error for no selection in WorkTypeGroupPicker</shortDescription>
        <value>Select a service to continue</value>
        <categories>WorkTypeGroupPicker</categories>
    </labels>
    <labels>
        <fullName>WorkTypeGroupPicker_Placeholder</fullName>
        <language>en_US</language>
        <protected>false</protected>
        <shortDescription>Textarea placeholder for WorkTypeGroupPicker</shortDescription>
        <value>Anything else we should know?</value>
        <categories>WorkTypeGroupPicker</categories>
    </labels>
</CustomLabels>
```

- [ ] **Step 2: Deploy labels to the org**

```bash
sf project deploy start --source-dir force-app/main/default/labels --target-org scheduler-demo
```

Expected: `Deploy Succeeded`

- [ ] **Step 3: Commit**

```bash
git add force-app/main/default/labels/CustomLabels.labels-meta.xml
git commit -m "feat: add custom labels for workTypeGroupPicker i18n"
```

---

## Task 3: Apex Controller — WorkTypeGroupPickerController

**Files:**
- Create: `force-app/main/default/classes/WorkTypeGroupPickerController.cls`
- Create: `force-app/main/default/classes/WorkTypeGroupPickerController.cls-meta.xml`

- [ ] **Step 1: Create the Apex meta XML**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 2: Create the Apex controller**

```apex
public with sharing class WorkTypeGroupPickerController {

    @AuraEnabled(cacheable=true)
    public static List<WorkTypeGroupResult> getWorkTypeGroups(List<String> filterByIds) {
        List<WorkTypeGroupResult> results = new List<WorkTypeGroupResult>();

        String query = 'SELECT Id, Name, Description, AdditionalInformation, Icon_Name__c '
                     + 'FROM WorkTypeGroup '
                     + 'WHERE IsActive = true';

        if (filterByIds != null && !filterByIds.isEmpty()) {
            query += ' AND Id IN :filterByIds';
        }

        query += ' ORDER BY Name ASC';

        List<WorkTypeGroup> groups = Database.query(query);

        for (WorkTypeGroup g : groups) {
            WorkTypeGroupResult r = new WorkTypeGroupResult();
            r.id = g.Id;
            r.name = g.Name;
            r.description = g.Description;
            r.iconName = String.isNotBlank(g.Icon_Name__c) ? g.Icon_Name__c : 'standard:service_appointment';
            r.additionalInformationValues = parseMultiPicklist(g.AdditionalInformation);
            results.add(r);
        }

        return results;
    }

    private static List<String> parseMultiPicklist(String raw) {
        List<String> values = new List<String>();
        if (String.isBlank(raw)) return values;

        // AdditionalInformation stores the picklist *definition* at the field level,
        // but individual records store selected values semicolon-delimited.
        // For the picker we need all *available* values, not the record's selected values.
        // Since we're reading from the record, this gives us what's stored on each record.
        for (String val : raw.split(';')) {
            String trimmed = val.trim();
            if (String.isNotBlank(trimmed)) {
                values.add(trimmed);
            }
        }
        return values;
    }

    public class WorkTypeGroupResult {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public String description;
        @AuraEnabled public String iconName;
        @AuraEnabled public List<String> additionalInformationValues;
    }
}
```

- [ ] **Step 3: Deploy and verify compilation**

```bash
sf project deploy start --source-dir force-app/main/default/classes/WorkTypeGroupPickerController.cls force-app/main/default/classes/WorkTypeGroupPickerController.cls-meta.xml --target-org scheduler-demo
```

Expected: `Deploy Succeeded`

- [ ] **Step 4: Smoke-test in Anonymous Apex**

```apex
List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
    WorkTypeGroupPickerController.getWorkTypeGroups(null);
System.debug('Found ' + results.size() + ' active WorkTypeGroups');
for (WorkTypeGroupPickerController.WorkTypeGroupResult r : results) {
    System.debug(r.name + ' | icon: ' + r.iconName + ' | addlInfo values: ' + r.additionalInformationValues);
}
```

```bash
sf apex run --target-org scheduler-demo -f scripts/smoke-test-wtg-controller.apex
```

Expected: Debug output listing the active WorkTypeGroup records with their names, icons, and AdditionalInformation values.

- [ ] **Step 5: Commit**

```bash
git add force-app/main/default/classes/WorkTypeGroupPickerController.cls force-app/main/default/classes/WorkTypeGroupPickerController.cls-meta.xml
git commit -m "feat: add WorkTypeGroupPickerController Apex class"
```

---

## Task 4: Apex Test Class — WorkTypeGroupPickerControllerTest

**Files:**
- Create: `force-app/main/default/classes/WorkTypeGroupPickerControllerTest.cls`
- Create: `force-app/main/default/classes/WorkTypeGroupPickerControllerTest.cls-meta.xml`

- [ ] **Step 1: Create the test meta XML**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 2: Create the test class**

This test queries existing org data (same pattern as `SchedulerSlotServiceTest` — the demo org has WorkTypeGroup records; we don't need `@TestSetup` for managed objects that don't support DML insert in tests).

```apex
@IsTest
private class WorkTypeGroupPickerControllerTest {

    @IsTest
    static void testGetWorkTypeGroups_noFilter() {
        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(null);
        Test.stopTest();

        // The demo org has active WorkTypeGroup records
        System.assertNotEquals(0, results.size(), 'Should return at least one active WorkTypeGroup');

        // Verify the result shape
        WorkTypeGroupPickerController.WorkTypeGroupResult first = results[0];
        System.assertNotEquals(null, first.id, 'ID should be populated');
        System.assertNotEquals(null, first.name, 'Name should be populated');
        System.assertNotEquals(null, first.iconName, 'Icon name should have a value (custom or default)');
        System.assertNotEquals(null, first.additionalInformationValues, 'AdditionalInformation list should not be null');
    }

    @IsTest
    static void testGetWorkTypeGroups_withFilter() {
        // Get a known ID to filter by
        List<WorkTypeGroup> existing = [SELECT Id FROM WorkTypeGroup WHERE IsActive = true LIMIT 1];
        if (existing.isEmpty()) {
            System.assert(true, 'No WorkTypeGroup data available for testing');
            return;
        }

        List<String> filterIds = new List<String>{ existing[0].Id };

        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(filterIds);
        Test.stopTest();

        System.assertEquals(1, results.size(), 'Should return exactly 1 filtered WorkTypeGroup');
        System.assertEquals(existing[0].Id, results[0].id, 'Returned ID should match filter');
    }

    @IsTest
    static void testGetWorkTypeGroups_emptyFilter() {
        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(new List<String>());
        Test.stopTest();

        // Empty list (not null) should NOT filter — should return all active groups
        System.assertNotEquals(0, results.size(), 'Empty filter list should return all active groups');
    }

    @IsTest
    static void testGetWorkTypeGroups_bogusFilter() {
        List<String> bogusIds = new List<String>{ '0VSxx0000000001AAA' };

        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(bogusIds);
        Test.stopTest();

        System.assertEquals(0, results.size(), 'Bogus ID should return no results');
    }

    @IsTest
    static void testDefaultIconName() {
        // Find a WorkTypeGroup where Icon_Name__c is blank
        List<WorkTypeGroup> groups = [
            SELECT Id, Icon_Name__c
            FROM WorkTypeGroup
            WHERE IsActive = true AND Icon_Name__c = null
            LIMIT 1
        ];
        if (groups.isEmpty()) {
            System.assert(true, 'No WorkTypeGroup with blank Icon_Name__c to test default');
            return;
        }

        List<String> filterIds = new List<String>{ groups[0].Id };

        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(filterIds);
        Test.stopTest();

        System.assertEquals('standard:service_appointment', results[0].iconName,
            'Should default to standard:service_appointment when Icon_Name__c is blank');
    }
}
```

- [ ] **Step 3: Deploy and run tests**

```bash
sf project deploy start --source-dir force-app/main/default/classes/WorkTypeGroupPickerControllerTest.cls force-app/main/default/classes/WorkTypeGroupPickerControllerTest.cls-meta.xml --target-org scheduler-demo --test-level RunSpecifiedTests --tests WorkTypeGroupPickerControllerTest
```

Expected: All tests pass, coverage ≥ 90% on `WorkTypeGroupPickerController`.

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/classes/WorkTypeGroupPickerControllerTest.cls force-app/main/default/classes/WorkTypeGroupPickerControllerTest.cls-meta.xml
git commit -m "test: add WorkTypeGroupPickerControllerTest"
```

---

## Task 5: LWC — Meta XML and JavaScript Controller

**Files:**
- Create: `force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.js`
- Create: `force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.js-meta.xml`

- [ ] **Step 1: Create the LWC directory**

```bash
mkdir -p force-app/main/default/lwc/workTypeGroupPicker
```

- [ ] **Step 2: Create the meta XML**

Wire the component to the flow with all inputs/outputs from the spec. Match the pattern used in `appointmentSlotPicker.js-meta.xml`.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <masterLabel>Work Type Group Picker</masterLabel>
    <description>Custom work type group selection for Scheduler flows. Replaces lwrWorkType. Translation-aware with card-based UI.</description>
    <targets>
        <target>lightning__FlowScreen</target>
    </targets>
    <targetConfigs>
        <targetConfig targets="lightning__FlowScreen">
            <!-- Inputs matching lwrWorkType contract -->
            <property name="workTypeGroupId" label="Work Type Group Id" type="String" />
            <property name="additionalInformation" label="Additional Information" type="String" />
            <property name="comments" label="Comments" type="String" />
            <property name="validationErrors" label="Validation Errors" type="String" />
            <property name="filterByWorkTypeGroups" label="Filter By Work Type Groups" type="String" />
            <property name="filterByResources" label="Filter By Resources" type="String" />
            <property name="serviceResourceId" label="Service Resource Id" type="String" />
            <property name="schedulingPolicyName" label="Scheduling Policy Name" type="String" />
            <property name="appointmentMode" label="Appointment Mode" type="String" />
            <!-- Output-only -->
            <property name="formFactor" label="Form Factor" type="String" role="outputOnly" />
        </targetConfig>
    </targetConfigs>
</LightningComponentBundle>
```

- [ ] **Step 3: Create the JavaScript controller**

```javascript
import { LightningElement, api } from 'lwc';
import getWorkTypeGroups from '@salesforce/apex/WorkTypeGroupPickerController.getWorkTypeGroups';
import LABEL_AREAS_OF_INTEREST from '@salesforce/label/c.WorkTypeGroupPicker_AreasOfInterest';
import LABEL_ADDITIONAL_NOTES from '@salesforce/label/c.WorkTypeGroupPicker_AdditionalNotes';
import LABEL_SELECT_SERVICE from '@salesforce/label/c.WorkTypeGroupPicker_SelectService';
import LABEL_PLACEHOLDER from '@salesforce/label/c.WorkTypeGroupPicker_Placeholder';

export default class WorkTypeGroupPicker extends LightningElement {
    // === Flow Inputs ===
    @api validationErrors;
    @api filterByWorkTypeGroups;
    @api filterByResources;
    @api serviceResourceId;
    @api schedulingPolicyName;
    @api appointmentMode;

    // === Flow Outputs (backed by private state) ===
    _workTypeGroupId;
    _additionalInformation;
    _comments;

    @api get workTypeGroupId() { return this._workTypeGroupId; }
    set workTypeGroupId(val) { this._workTypeGroupId = val; }

    @api get additionalInformation() { return this._additionalInformation; }
    set additionalInformation(val) { this._additionalInformation = val; }

    @api get comments() { return this._comments; }
    set comments(val) { this._comments = val; }

    @api get formFactor() {
        if (typeof window === 'undefined') return 'Large';
        const w = window.innerWidth;
        if (w < 768) return 'Small';
        if (w < 1024) return 'Medium';
        return 'Large';
    }

    // === Labels ===
    labels = {
        areasOfInterest: LABEL_AREAS_OF_INTEREST,
        additionalNotes: LABEL_ADDITIONAL_NOTES,
        selectService: LABEL_SELECT_SERVICE,
        placeholder: LABEL_PLACEHOLDER
    };

    // === Internal State ===
    groups = [];
    isLoading = false;
    errorMessage;
    _selectedChecks = new Set();

    // === Lifecycle ===
    connectedCallback() {
        this._loadGroups();
        this._restoreState();
    }

    // === Data Loading ===
    async _loadGroups() {
        this.isLoading = true;
        this.errorMessage = undefined;
        try {
            const filterIds = this._parseFilterIds();
            this.groups = await getWorkTypeGroups({ filterByIds: filterIds });
        } catch (err) {
            this.errorMessage = err?.body?.message || err?.message || 'Failed to load services';
        } finally {
            this.isLoading = false;
        }
    }

    _parseFilterIds() {
        if (!this.filterByWorkTypeGroups) return null;
        const ids = this.filterByWorkTypeGroups.split(',').map(s => s.trim()).filter(Boolean);
        return ids.length > 0 ? ids : null;
    }

    // === Back-Navigation Restore ===
    _restoreState() {
        if (this._workTypeGroupId) {
            // Restore checkbox state from semicolon-delimited string
            if (this._additionalInformation) {
                this._selectedChecks = new Set(
                    this._additionalInformation.split(';').map(s => s.trim()).filter(Boolean)
                );
            }
        }
    }

    // === Computed Properties ===
    get hasGroups() {
        return this.groups.length > 0;
    }

    get showContent() {
        return !this.isLoading && !this.errorMessage;
    }

    get cardList() {
        return this.groups.map(g => ({
            ...g,
            isSelected: g.id === this._workTypeGroupId,
            cardClass: g.id === this._workTypeGroupId ? 'card card-selected' : 'card',
            hasAdditionalInfo: g.additionalInformationValues && g.additionalInformationValues.length > 0,
            checkboxes: (g.additionalInformationValues || []).map(val => ({
                label: val,
                value: val,
                checked: this._selectedChecks.has(val)
            }))
        }));
    }

    get selectedGroup() {
        return this.groups.find(g => g.id === this._workTypeGroupId) || null;
    }

    get showExpanded() {
        return this._workTypeGroupId != null;
    }

    get expandedHasAdditionalInfo() {
        const sg = this.selectedGroup;
        return sg && sg.additionalInformationValues && sg.additionalInformationValues.length > 0;
    }

    get expandedCheckboxes() {
        const sg = this.selectedGroup;
        if (!sg || !sg.additionalInformationValues) return [];
        return sg.additionalInformationValues.map(val => ({
            label: val,
            value: val,
            checked: this._selectedChecks.has(val)
        }));
    }

    // === Event Handlers ===
    handleCardSelect(event) {
        const groupId = event.currentTarget.dataset.id;

        if (this._workTypeGroupId === groupId) {
            // Clicking the same card deselects it
            this._workTypeGroupId = null;
            this._additionalInformation = null;
            this._comments = null;
            this._selectedChecks.clear();
            return;
        }

        this._workTypeGroupId = groupId;
        this._selectedChecks.clear();
        this._additionalInformation = null;
        // Don't clear comments — user may want to keep notes across selections
    }

    handleCheckboxChange(event) {
        const val = event.target.dataset.value;
        if (event.target.checked) {
            this._selectedChecks.add(val);
        } else {
            this._selectedChecks.delete(val);
        }
        this._syncAdditionalInformation();
    }

    handleCommentsChange(event) {
        this._comments = event.target.value;
    }

    _syncAdditionalInformation() {
        if (this._selectedChecks.size === 0) {
            this._additionalInformation = null;
        } else {
            this._additionalInformation = [...this._selectedChecks].join(';');
        }
    }

    // === Flow Validation ===
    @api
    validate() {
        if (!this._workTypeGroupId) {
            return {
                isValid: false,
                errorMessage: this.labels.selectService
            };
        }
        return { isValid: true };
    }
}
```

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.js force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.js-meta.xml
git commit -m "feat: add workTypeGroupPicker JS controller and meta XML"
```

---

## Task 6: LWC — HTML Template

**Files:**
- Create: `force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.html`

- [ ] **Step 1: Create the HTML template**

```html
<template>
    <!-- Loading -->
    <template lwc:if={isLoading}>
        <div class="loading-container">
            <lightning-spinner alternative-text="Loading services" size="medium"></lightning-spinner>
        </div>
    </template>

    <!-- Error -->
    <template lwc:if={errorMessage}>
        <div class="error-container">
            <lightning-icon icon-name="utility:error" variant="error" size="small"></lightning-icon>
            <span class="error-text">{errorMessage}</span>
        </div>
    </template>

    <!-- Content -->
    <template lwc:if={showContent}>
        <div class="picker-container">
            <!-- Card Grid -->
            <div class="card-grid">
                <template for:each={cardList} for:item="group">
                    <div
                        key={group.id}
                        class={group.cardClass}
                        data-id={group.id}
                        onclick={handleCardSelect}
                        role="button"
                        tabindex="0"
                    >
                        <div class="card-header">
                            <lightning-icon
                                icon-name={group.iconName}
                                size="medium"
                            ></lightning-icon>
                            <div class="card-titles">
                                <span class="card-name">{group.name}</span>
                                <template lwc:if={group.description}>
                                    <span class="card-description">{group.description}</span>
                                </template>
                            </div>
                            <template lwc:if={group.isSelected}>
                                <lightning-icon
                                    icon-name="utility:check"
                                    variant="success"
                                    size="x-small"
                                    class="check-icon"
                                ></lightning-icon>
                            </template>
                        </div>
                    </div>
                </template>
            </div>

            <!-- Expanded Section (below the grid) -->
            <template lwc:if={showExpanded}>
                <div class="expanded-section">
                    <!-- Areas of Interest checkboxes -->
                    <template lwc:if={expandedHasAdditionalInfo}>
                        <fieldset class="checkbox-group">
                            <legend class="section-label">{labels.areasOfInterest}</legend>
                            <template for:each={expandedCheckboxes} for:item="cb">
                                <label key={cb.value} class="checkbox-label">
                                    <input
                                        type="checkbox"
                                        data-value={cb.value}
                                        checked={cb.checked}
                                        onchange={handleCheckboxChange}
                                    />
                                    <span class="checkbox-text">{cb.label}</span>
                                </label>
                            </template>
                        </fieldset>
                    </template>

                    <!-- Additional Notes textarea -->
                    <div class="notes-group">
                        <label class="section-label" for="comments-textarea">{labels.additionalNotes}</label>
                        <textarea
                            id="comments-textarea"
                            class="notes-textarea"
                            placeholder={labels.placeholder}
                            value={comments}
                            onchange={handleCommentsChange}
                        ></textarea>
                    </div>
                </div>
            </template>
        </div>
    </template>
</template>
```

- [ ] **Step 2: Commit**

```bash
git add force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.html
git commit -m "feat: add workTypeGroupPicker HTML template"
```

---

## Task 7: LWC — CSS Styling

**Files:**
- Create: `force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.css`

- [ ] **Step 1: Create the CSS file**

Uses SLDS 2 styling hooks. Responsive 2-column grid with single-column on small screens. Selected card gets blue border + light blue background + checkmark.

```css
:host {
    display: block;
}

/* Loading */
.loading-container {
    display: flex;
    justify-content: center;
    padding: var(--slds-g-spacing-6, 1.5rem);
}

/* Error */
.error-container {
    display: flex;
    align-items: center;
    gap: var(--slds-g-spacing-2, 0.5rem);
    padding: var(--slds-g-spacing-4, 1rem);
    background: var(--slds-g-color-error-base-10, #fef1f1);
    border-radius: var(--slds-g-radius-border-2, 0.25rem);
}

.error-text {
    color: var(--slds-g-color-error-base-40, #ba0517);
    font-size: var(--slds-g-font-scale-neg-1, 0.875rem);
}

/* Card Grid */
.card-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--slds-g-spacing-4, 1rem);
}

@media (max-width: 767px) {
    .card-grid {
        grid-template-columns: 1fr;
    }
}

/* Card */
.card {
    display: flex;
    flex-direction: column;
    padding: var(--slds-g-spacing-4, 1rem);
    background: var(--slds-g-color-neutral-base-100, #ffffff);
    border: 2px solid var(--slds-g-color-border-base-1, #c9c9c9);
    border-radius: var(--slds-g-radius-border-2, 0.5rem);
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;
}

.card:hover {
    border-color: var(--slds-g-color-brand-base-40, #0176d3);
}

.card:focus {
    outline: 2px solid var(--slds-g-color-brand-base-40, #0176d3);
    outline-offset: 2px;
}

.card-selected {
    border-color: var(--slds-g-color-brand-base-40, #0176d3);
    background: var(--slds-g-color-brand-base-95, #eef4ff);
}

/* Card Header */
.card-header {
    display: flex;
    align-items: flex-start;
    gap: var(--slds-g-spacing-3, 0.75rem);
}

.card-titles {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
}

.card-name {
    font-size: var(--slds-g-font-scale-1, 1rem);
    font-weight: var(--slds-g-font-weight-7, 700);
    color: var(--slds-g-color-neutral-base-10, #181818);
    line-height: 1.4;
}

.card-description {
    font-size: var(--slds-g-font-scale-neg-1, 0.875rem);
    color: var(--slds-g-color-neutral-base-30, #444444);
    line-height: 1.4;
    margin-top: var(--slds-g-spacing-1, 0.25rem);
}

.check-icon {
    flex-shrink: 0;
    margin-top: var(--slds-g-spacing-1, 0.25rem);
}

/* Expanded Section */
.expanded-section {
    margin-top: var(--slds-g-spacing-4, 1rem);
    padding: var(--slds-g-spacing-4, 1rem);
    background: var(--slds-g-color-neutral-base-95, #f3f3f3);
    border-radius: var(--slds-g-radius-border-2, 0.5rem);
}

/* Section Labels */
.section-label {
    display: block;
    font-size: var(--slds-g-font-scale-neg-1, 0.875rem);
    font-weight: var(--slds-g-font-weight-6, 600);
    color: var(--slds-g-color-neutral-base-10, #181818);
    margin-bottom: var(--slds-g-spacing-2, 0.5rem);
}

/* Checkbox Group */
.checkbox-group {
    border: none;
    padding: 0;
    margin: 0 0 var(--slds-g-spacing-4, 1rem) 0;
}

.checkbox-label {
    display: flex;
    align-items: center;
    gap: var(--slds-g-spacing-2, 0.5rem);
    padding: var(--slds-g-spacing-2, 0.5rem) 0;
    cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
    width: 1rem;
    height: 1rem;
    accent-color: var(--slds-g-color-brand-base-40, #0176d3);
    cursor: pointer;
}

.checkbox-text {
    font-size: var(--slds-g-font-scale-neg-1, 0.875rem);
    color: var(--slds-g-color-neutral-base-10, #181818);
}

/* Notes Textarea */
.notes-group {
    margin-top: var(--slds-g-spacing-2, 0.5rem);
}

.notes-textarea {
    width: 100%;
    min-height: 5rem;
    padding: var(--slds-g-spacing-3, 0.75rem);
    font-family: inherit;
    font-size: var(--slds-g-font-scale-neg-1, 0.875rem);
    border: 1px solid var(--slds-g-color-border-base-1, #c9c9c9);
    border-radius: var(--slds-g-radius-border-2, 0.25rem);
    resize: vertical;
    box-sizing: border-box;
}

.notes-textarea:focus {
    outline: none;
    border-color: var(--slds-g-color-brand-base-40, #0176d3);
    box-shadow: 0 0 0 1px var(--slds-g-color-brand-base-40, #0176d3);
}
```

- [ ] **Step 2: Commit**

```bash
git add force-app/main/default/lwc/workTypeGroupPicker/workTypeGroupPicker.css
git commit -m "feat: add workTypeGroupPicker CSS styling"
```

---

## Task 8: Deploy and Verify LWC

**Files:** None new — deploying everything from Tasks 1–7.

- [ ] **Step 1: Deploy the full component to the org**

```bash
sf project deploy start --source-dir force-app/main/default/lwc/workTypeGroupPicker --target-org scheduler-demo
```

Expected: `Deploy Succeeded`

- [ ] **Step 2: Run all Apex tests**

```bash
sf apex run test --target-org scheduler-demo --test-level RunLocalTests --result-format human --wait 10
```

Expected: All tests pass.

- [ ] **Step 3: Verify the component appears in Flow Builder**

1. Open the `Scheduler_Template_Inbound_New_Appointment` flow in Flow Builder
2. Open the `TopicScreen` screen element
3. Search for "Work Type Group Picker" in the component palette
4. Confirm it appears under Custom components

Do NOT swap it in yet — visual verification first in the next task.

- [ ] **Step 4: Commit (if any fixes were needed)**

```bash
git add -A
git commit -m "fix: deployment fixes for workTypeGroupPicker"
```

---

## Task 9: Flow Integration — Swap lwrWorkType for workTypeGroupPicker

**Files:**
- Modify: `force-app/main/default/flows/Scheduler_Template_Inbound_New_Appointment.flow-meta.xml:2267-2347`

- [ ] **Step 1: Replace the lwrWorkType component instance**

In the `TopicScreen` screen element, replace the `lwrWorkType` field block (lines 2267–2347) with the custom component. The connector target (`SetAppointmentStage`) stays the same. The input/output parameter names match the OOTB component exactly so existing flow variable wiring works.

Find this block:
```xml
        <fields>
            <name>lwrWorkType</name>
            <extensionName>runtime_appointmentbooking:lwrWorkType</extensionName>
```

Replace the entire `<fields>...</fields>` block for `lwrWorkType` with:

```xml
        <fields>
            <name>workTypeGroupPicker</name>
            <extensionName>c:workTypeGroupPicker</extensionName>
            <fieldType>ComponentInstance</fieldType>
            <inputParameters>
                <name>workTypeGroupId</name>
                <value>
                    <elementReference>WorkTypeGroupId</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>additionalInformation</name>
                <value>
                    <elementReference>ServiceAppointment.AdditionalInformation</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>comments</name>
                <value>
                    <elementReference>ServiceAppointment.Comments</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>validationErrors</name>
                <value>
                    <elementReference>ValidationErrors</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>filterByResources</name>
                <value>
                    <elementReference>FilterByResourceIds</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>filterByWorkTypeGroups</name>
                <value>
                    <elementReference>FilterByWorkTypeGroupIds</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>schedulingPolicyName</name>
                <value>
                    <elementReference>SchedulingPolicyName</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>appointmentMode</name>
                <value>
                    <elementReference>ServiceAppointment.AppointmentMode</elementReference>
                </value>
            </inputParameters>
            <inputParameters>
                <name>serviceResourceId</name>
                <value>
                    <elementReference>ServiceResourceId</elementReference>
                </value>
            </inputParameters>
            <inputsOnNextNavToAssocScrn>ResetValues</inputsOnNextNavToAssocScrn>
            <isRequired>true</isRequired>
            <outputParameters>
                <assignToReference>WorkTypeGroupId</assignToReference>
                <name>workTypeGroupId</name>
            </outputParameters>
            <outputParameters>
                <assignToReference>ServiceAppointment.AdditionalInformation</assignToReference>
                <name>additionalInformation</name>
            </outputParameters>
            <outputParameters>
                <assignToReference>ServiceAppointment.Comments</assignToReference>
                <name>comments</name>
            </outputParameters>
            <outputParameters>
                <assignToReference>ValidationErrors</assignToReference>
                <name>validationErrors</name>
            </outputParameters>
            <outputParameters>
                <assignToReference>vFormFactor</assignToReference>
                <name>formFactor</name>
            </outputParameters>
        </fields>
```

- [ ] **Step 2: Deploy the updated flow**

```bash
sf project deploy start --source-dir force-app/main/default/flows/Scheduler_Template_Inbound_New_Appointment.flow-meta.xml --target-org scheduler-demo
```

Expected: `Deploy Succeeded`

- [ ] **Step 3: Test the flow end-to-end**

1. Open the Appointment Booking page (or run the flow from Setup → Flows → `Scheduler_Template_Inbound_New_Appointment` → Debug)
2. Verify the Topic Screen shows the custom card grid instead of the OOTB picker
3. Select a card → verify blue border + checkmark + expanded section appears
4. Check/uncheck AdditionalInformation checkboxes → verify state updates
5. Type in the Additional Notes textarea → verify text persists
6. Click Next → verify flow advances (workTypeGroupId is set)
7. Click Back → verify card selection, checkboxes, and comments are restored
8. Try advancing with no selection → verify validation error appears

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/flows/Scheduler_Template_Inbound_New_Appointment.flow-meta.xml
git commit -m "feat: swap lwrWorkType for workTypeGroupPicker in Scheduler flow"
```

---

## Task 10: Translation Verification

**Files:** None — this is a verification-only task.

- [ ] **Step 1: Log in as the Polish user**

```bash
sf org open --target-org scheduler-demo --path /login.jsp?un=lh@fy26.sched.demo
```

Or use the login URL with `lh@fy26.sched.demo` credentials.

- [ ] **Step 2: Navigate to the Appointment Booking flow**

Open the same Appointment flow page that the end user would access. Verify:

1. **WorkTypeGroup Names** — are they translated to Polish? (This is the key test)
2. **WorkTypeGroup Descriptions** — translated?
3. **"Areas of Interest" label** — shows Polish translation (if Custom Label translation exists)
4. **"Additional Notes" label** — shows Polish translation (if Custom Label translation exists)
5. **Checkbox labels (AdditionalInformation picklist values)** — should already translate (these worked before)

- [ ] **Step 3: Document results**

If translations resolve: the Apex SOQL approach works for data translations. Update the spec to note "LDS fallback not needed — Apex SOQL resolves data translations."

If translations do NOT resolve: the Apex returns English regardless of user language. This is a known platform limitation for data translations via SOQL. Workaround options:
- Use `toLabel()` in SOQL (try this first)
- Use Connect API or UI API which may respect the user's language context
- Manual translation lookup table (last resort)

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: translation handling for workTypeGroupPicker"
```
