# RachLab Scheduler LWCs — Deployment Guide

**v1.1 — Made with AI (Claude Code)**
**Built by Rachel Hawley, Principal SE — Field Service**
**RachLab provides production-ready Salesforce components for the SE community**

---

## 📦 What's Included

### **5 Custom Lightning Web Components:**
1. **workTypeGroupPicker** — Card-based Work Type Group selector with inline expand for AdditionalInformation and Comments (replaces OOTB `lwrWorkType`)
2. **appointmentSlotPicker** — Calendar-based appointment slot picker with timezone awareness
3. **schedulerReviewScreen** — Confirmation card showing selected appointment details before booking
4. **slotCalendar** — Supporting component for calendar view
5. **slotTimeGroup** — Supporting component for time slot grouping

### **2 Complete Scheduler Flows:**
1. **RachLab_Scheduler_Inbound** — Customer-initiated scheduling (Experience Cloud, embedded booking)
2. **RachLab_Scheduler_Outbound** — Rep-initiated scheduling from Contact record

### **Apex Controllers:**
- `WorkTypeGroupPickerController` — Queries WorkTypeGroup records with translation support
- `SchedulerReviewController` — Resolves work-type name + icon and resource name for the review screen (translation-aware)
- `SchedulerSlotService` — Handles slot availability and booking logic

### **Custom Metadata & Fields:**
- `Icon_Name__c` on WorkTypeGroup — Stores SLDS icon names for visual display

---

## 🎯 Prerequisites

Before deploying, ensure your target org has:

- ✅ **Salesforce Scheduler** enabled (not Field Service Lightning — these are separate products)
- ✅ **WorkTypeGroup** records configured
- ✅ **Scheduling Policies** active
- ✅ **Service Resources** with operating hours
- ✅ API version 62.0 or higher

---

## 🚀 Deployment Steps

### Step 1: Clone or Download This Repository

```bash
cd /path/to/your/workspace
# If using git:
git clone https://github.com/rachelhawley685/rachlab-scheduler-lwcs.git
cd rachlab-scheduler-lwcs

# Or download and extract the ZIP
```

### Step 2: Authorize Your Target Org

```bash
sf org login web --set-default --alias my-scheduler-org
sf org display --target-org my-scheduler-org
```

### Step 3: Deploy All Components

```bash
sf project deploy start \
  --source-dir force-app \
  --target-org my-scheduler-org \
  --test-level NoTestRun
```

**Expected output:**
```
Deployed Source
───────────────────────────────────────────────────────
 FULL NAME                           TYPE                       PATH
 ─────────────────────────────────── ────────────────────────── ──────────────
 workTypeGroupPicker                 LightningComponentBundle   force-app/...
 appointmentSlotPicker               LightningComponentBundle   force-app/...
 schedulerReviewScreen               LightningComponentBundle   force-app/...
 slotCalendar                        LightningComponentBundle   force-app/...
 slotTimeGroup                       LightningComponentBundle   force-app/...
 WorkTypeGroupPickerController       ApexClass                  force-app/...
 RachLab_Scheduler_Inbound           Flow                       force-app/...
 RachLab_Scheduler_Outbound          Flow                       force-app/...
 Icon_Name__c                        CustomField                force-app/...
```

**If deployment fails:** Check error messages for missing dependencies or API version mismatches.

---

## ⚙️ Post-Deployment Setup

### Step 1: Populate Icon_Name__c on WorkTypeGroup Records

The custom LWCs use `Icon_Name__c` to display icons for each Work Type Group. Populate this field on your WorkTypeGroup records:

**Option A: Anonymous Apex (Quick Default)**

```apex
List<WorkTypeGroup> groups = [SELECT Id, Name FROM WorkTypeGroup WHERE IsActive = true];
for (WorkTypeGroup g : groups) {
    g.Icon_Name__c = 'standard:service_appointment'; // Default icon
}
update groups;
System.debug('Updated ' + groups.size() + ' WorkTypeGroup records');
```

**Option B: Manual Assignment**

1. Go to Setup → Object Manager → Work Type Group
2. Edit each WorkTypeGroup record
3. Set `Icon_Name__c` to an SLDS icon name:
   - Examples: `standard:service_appointment`, `custom:custom63`, `standard:work_order`
   - Full list: [SLDS Icons](https://www.lightningdesignsystem.com/icons/)

---

### Step 2: Activate the Flows

Both flows are deployed in **Draft** status. Activate them:

**Option A: Via UI**

1. Setup → Flows
2. Open **RachLab Scheduler Inbound**
3. Click **Activate**
4. Repeat for **RachLab Scheduler Outbound**

**Option B: Via CLI**

```bash
# Activate via Metadata API (requires updating flow-meta.xml status to "Active" and redeploying)
```

---

### Step 3: Wire Flows to Your UI

#### **For Inbound Scheduling (Experience Cloud / Embedded Booking):**

1. Open Experience Builder
2. Add a new page or edit existing booking page
3. Drag a **Flow** component onto the page
4. Select **RachLab Scheduler Inbound**
5. Map input variables if needed (e.g., pre-populate Contact ID, Account ID)
6. Publish the Experience

#### **For Outbound Scheduling (Contact Record Action):**

1. Setup → Object Manager → Contact
2. Go to **Buttons, Links, and Actions**
3. Click **New Action**
   - Action Type: **Flow**
   - Flow: **RachLab Scheduler Outbound**
   - Label: "Schedule Appointment"
4. Add the action to the Contact page layout
5. Save and test

---

### Step 4: Assign Permission Sets (If Needed)

If you've created custom permission sets for timezone or scheduling access, assign them:

```bash
sf org assign permset --name Your_Permission_Set_Name --target-org my-scheduler-org
```

---

## 🧪 Testing Your Deployment

### Test Inbound Flow:

1. Open your Experience Cloud booking page
2. Select a Work Type Group → verify cards display with icons
3. Select a date/time → verify slots appear
4. Review appointment details → verify confirmation screen shows correctly
5. Complete booking → verify ServiceAppointment creates successfully

### Test Outbound Flow:

1. Open a Contact record
2. Click "Schedule Appointment" action
3. Walk through the flow
4. Verify ServiceAppointment links to the Contact

---

## 🎨 Customization Options

### Change LWC Styling

Edit the CSS files in `force-app/main/default/lwc/{componentName}/{componentName}.css` to match your brand:

- Color schemes (SLDS design tokens)
- Card layouts
- Button styles

### Modify Flow Logic

1. Open the flow in Flow Builder
2. Customize screens, decision logic, or integrations
3. Save as a new version
4. Activate

### Add Custom Fields to Review Screen

Edit `schedulerReviewScreen.js` to display additional fields from your ServiceAppointment or WorkOrder.

---

## 📚 Architecture Notes

### LWC Component Relationships

```
appointmentSlotPicker
├── slotCalendar (calendar grid view)
└── slotTimeGroup (time slot grouping)

workTypeGroupPicker (standalone)
schedulerReviewScreen (standalone)
```

### Flow Structure

**Inbound Flow:**
1. Work Type Group Selection → `workTypeGroupPicker`
2. Slot Selection → `appointmentSlotPicker`
3. Review → `schedulerReviewScreen`
4. Save Appointment → Salesforce action

**Outbound Flow:**
1. Pre-populate Contact context
2. Work Type Group Selection → `workTypeGroupPicker`
3. Slot Selection → `appointmentSlotPicker`
4. Review → `schedulerReviewScreen`
5. Save Appointment → Salesforce action

---

## 🐛 Troubleshooting

### **Issue: "Component not found" error**
- **Cause:** LWC didn't deploy or API version mismatch
- **Fix:** Re-deploy with `--test-level NoTestRun`, check API version in `-meta.xml` files

### **Issue: Icons not showing in workTypeGroupPicker**
- **Cause:** `Icon_Name__c` field is blank
- **Fix:** Populate `Icon_Name__c` on WorkTypeGroup records (see Step 1 above)

### **Issue: Flow shows "No available slots"**
- **Cause:** Scheduling Policy not configured or no Service Resources with operating hours
- **Fix:** Verify Scheduling Policy is active and Service Resources have availability

### **Issue: Translation not working for WorkTypeGroup names**
- **Cause:** Data translations may not resolve via LDS wire
- **Fix:** The Apex controller handles this — verify `WorkTypeGroupPickerController` is accessible

---

## 📖 Additional Resources

- [Salesforce Scheduler Documentation](https://help.salesforce.com/s/articleView?id=sf.scheduler_overview.htm)
- [SLDS Design System](https://www.lightningdesignsystem.com/)
- [LWC Dev Guide](https://developer.salesforce.com/docs/component-library/documentation/en/lwc)

---

## 🤝 Support & Contributions

**Built by:** Rachel Hawley, Principal SE - Field Service  
**Questions?** Reach out via Slack or email  
**Found a bug?** Create an issue or submit a PR

---

## 📝 License

These components are provided as-is for Salesforce SE community use. Feel free to modify, extend, and share with your customers.

---

**🧪 RachLab** — Production-ready Salesforce components for SEs, by SEs.
