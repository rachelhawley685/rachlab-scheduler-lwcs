# Work Type Group Picker — Design Spec

**Date:** 2026-04-15
**Project:** RachLab/Scheduler_LWCs
**Org:** scheduler-demo (bh@fy26.sched.demo)
**Customer context:** Datasite — needs Scheduler flows translated into Turkish, Polish, and Chinese Traditional

## Problem

The OOTB `runtime_appointmentbooking:lwrWorkType` managed component does not resolve Translation Workbench data translations for WorkTypeGroup Name and Description fields. Picklist values (AdditionalInformation) translate correctly, but record data does not. This component replaces `lwrWorkType` with a translation-aware, visually improved alternative.

## Component

**Name:** `workTypeGroupPicker`
**Type:** LWC Flow Screen Component (single component, no children)
**Location:** `force-app/main/default/lwc/workTypeGroupPicker/`

## Visual Design

- **Layout:** 2-column card grid (single column on mobile/small screens)
- **Each card displays:**
  - SLDS icon (from `Icon_Name__c` custom field, or default `standard:service_appointment`)
  - WorkTypeGroup Name (title)
  - WorkTypeGroup Description (subtitle)
- **Selected state:** Blue border (`#0176d3`), light blue background (`#eef4ff`), checkmark indicator
- **Inline expand on selection:** The selected card expands to show:
  - **"Areas of Interest"** — checkboxes rendered from the AdditionalInformation multi-select picklist values on the selected WorkTypeGroup record
  - **"Additional Notes"** — textarea for free-text comments
- Cards with no AdditionalInformation values show only the Additional Notes textarea
- Clicking a different card collapses the current selection and expands the new one

## Custom Field

- **Object:** WorkTypeGroup
- **API Name:** `Icon_Name__c`
- **Type:** Text (100 characters)
- **Label:** Icon Name
- **Description:** SLDS icon name for display in the Work Type Group Picker (e.g., `custom:custom63`, `standard:service_appointment`). Leave blank for default icon.

## Custom Labels

| Label API Name | Default Value (en_US) | Purpose |
|---|---|---|
| `WorkTypeGroupPicker_AreasOfInterest` | Areas of Interest | Section header for AdditionalInformation checkboxes |
| `WorkTypeGroupPicker_AdditionalNotes` | Additional Notes | Label for comments textarea |
| `WorkTypeGroupPicker_SelectService` | Select a service to continue | Validation error when no selection |
| `WorkTypeGroupPicker_Placeholder` | Anything else we should know? | Textarea placeholder text |

## Data Fetching Strategy

**Primary approach:** LDS wire adapter (`lightning/uiObjectInfoApi` + `lightning/uiRecordApi`) to fetch active WorkTypeGroup records. LDS goes through the platform's standard data layer, which may resolve data translations automatically based on the user's language.

**Fallback:** If LDS does not resolve data translations (tested during implementation), create a lightweight Apex controller:

```
WorkTypeGroupPickerController.cls
  @AuraEnabled(cacheable=true)
  getWorkTypeGroups(filterByIds: List<String>) → List<WorkTypeGroup>
```

The component structure remains identical regardless of which approach is used — only the data source changes.

**AdditionalInformation values:** Parsed from the multi-select picklist field on each WorkTypeGroup record (semicolon-delimited string → array). These are picklist values and already translate via Translation Workbench.

## Flow Integration

### @api Inputs

| Property | Type | Required | Purpose |
|---|---|---|---|
| `workTypeGroupId` | String | No | Pre-selected WorkTypeGroup ID (back-navigation) |
| `additionalInformation` | String | No | Pre-selected values, semicolon-delimited |
| `comments` | String | No | Pre-filled comments text |
| `validationErrors` | String | No | Error messages from flow |
| `filterByWorkTypeGroups` | String | No | Comma-separated WorkTypeGroup IDs — if provided, only these groups are shown. If blank, all active groups display. |
| `filterByResources` | String | No | Pass-through to flow |
| `serviceResourceId` | String | No | Pass-through to flow |
| `schedulingPolicyName` | String | No | Pass-through to flow |
| `appointmentMode` | String | No | Pass-through to flow |

### @api Outputs

| Property | Type | Purpose |
|---|---|---|
| `workTypeGroupId` | String | Selected WorkTypeGroup ID |
| `additionalInformation` | String | Selected checkbox values, semicolon-delimited |
| `comments` | String | Contents of the Additional Notes textarea |
| `validationErrors` | String | Current validation state |
| `formFactor` | String | Device form factor for downstream screens |

### validate() Method

Called by the flow runtime before advancing to the next screen.

- Returns `{ isValid: true }` if a WorkTypeGroup is selected
- Returns `{ isValid: false, errorMessage: <CustomLabel> }` if nothing is selected

### Back-Navigation Support

When `workTypeGroupId` is pre-populated (user clicked Back in the flow), the component:
1. Pre-selects the matching card with highlight
2. Expands it to show checkboxes and notes
3. Restores `additionalInformation` checkbox state from the semicolon-delimited string
4. Restores `comments` textarea content

## Translation Behavior

| Element | Translation Mechanism |
|---|---|
| WorkTypeGroup Name | LDS resolution (or Apex fallback) — platform data translation |
| WorkTypeGroup Description | LDS resolution (or Apex fallback) — platform data translation |
| AdditionalInformation checkbox labels | Platform picklist translation (already working) |
| "Areas of Interest" label | Custom Label — translatable per language |
| "Additional Notes" label | Custom Label — translatable per language |
| Validation error message | Custom Label — translatable per language |
| Placeholder text | Custom Label — translatable per language |

## Files

| File | Purpose |
|---|---|
| `lwc/workTypeGroupPicker/workTypeGroupPicker.js` | Component logic |
| `lwc/workTypeGroupPicker/workTypeGroupPicker.html` | Template |
| `lwc/workTypeGroupPicker/workTypeGroupPicker.css` | Styling (SLDS hooks) |
| `lwc/workTypeGroupPicker/workTypeGroupPicker.js-meta.xml` | Flow screen component config |
| `objects/WorkTypeGroup/fields/Icon_Name__c.field-meta.xml` | Custom icon field |
| `labels/CustomLabels.labels-meta.xml` | 4 custom labels |

If LDS does not resolve translations, add:

| File | Purpose |
|---|---|
| `classes/WorkTypeGroupPickerController.cls` | Apex data source |
| `classes/WorkTypeGroupPickerController.cls-meta.xml` | Apex metadata |

## Flow Modification

Replace the `lwrWorkType` ComponentInstance on the `TopicScreen` with `c:workTypeGroupPicker`, wiring the same input/output parameters. The screen's connector target (`SetAppointmentStage`) remains unchanged.

## Out of Scope

- Replacing any other OOTB Scheduler screen components
- WorkTypeGroup record page translation (platform limitation, accepted)
- Multi-select of WorkTypeGroups (single selection only, matching OOTB behavior)
- Payment integration (handled by downstream flow elements)
