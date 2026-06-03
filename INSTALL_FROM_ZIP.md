# RachLab Scheduler LWCs — Install from ZIP

**v1.1 — Made with AI (Claude Code)**
**Quick deployment guide for installing from the ZIP package**

---

## 📋 Prerequisites

Before you start, make sure you have:

- ✅ **Salesforce CLI installed** ([Download here](https://developer.salesforce.com/tools/salesforcecli))
- ✅ **Salesforce Scheduler enabled** in your target org
- ✅ **WorkTypeGroup records** configured in your org
- ✅ **Scheduling Policy** active with Service Resources

**Check if SF CLI is installed:**

```bash
sf --version
```

If you see a version number, you're good to go!

---

## 🚀 Installation Steps

### Step 1: Extract the ZIP File

1. Download the `RachLab-Scheduler-LWCs.zip` file
2. Extract it to a location on your computer
3. Note the extracted folder path (e.g., `/Users/yourname/Downloads/Scheduler_LWCs`)

---

### Step 2: Open Terminal/Command Prompt

**Mac/Linux:**
- Open **Terminal** app
- Navigate to the extracted folder:
  ```bash
  cd /path/to/Scheduler_LWCs
  ```

**Windows:**
- Open **Command Prompt** or **PowerShell**
- Navigate to the extracted folder:
  ```cmd
  cd C:\path\to\Scheduler_LWCs
  ```

---

### Step 3: Authorize Your Target Org

```bash
sf org login web --set-default --alias my-scheduler-org
```

**What happens:**
- A browser window opens
- Log into the Salesforce org where you want to deploy
- The CLI confirms the connection

**Verify connection:**

```bash
sf org display --target-org my-scheduler-org
```

You should see your org details (username, org ID, instance URL).

---

### Step 4: Deploy the Package

```bash
sf project deploy start --source-dir force-app --target-org my-scheduler-org --test-level NoTestRun
```

**What this does:**
- Deploys all 5 LWC components
- Deploys 2 flows (RachLab_Scheduler_Inbound, RachLab_Scheduler_Outbound)
- Deploys Apex controllers
- Creates the Icon_Name__c field on WorkTypeGroup
- Skips running tests (faster deployment)

**Expected output:**

```
Deployed Source
────────────────────────────────────────────────────────
 FULL NAME                           TYPE
 ─────────────────────────────────── ──────────────────────────
 workTypeGroupPicker                 LightningComponentBundle
 appointmentSlotPicker               LightningComponentBundle
 schedulerReviewScreen               LightningComponentBundle
 RachLab_Scheduler_Inbound           Flow
 RachLab_Scheduler_Outbound          Flow
 WorkTypeGroupPickerController       ApexClass
 ...
```

**If deployment succeeds:** ✅ Continue to Step 5

**If deployment fails:** Check error messages and see troubleshooting below

---

### Step 5: Post-Deployment Setup

#### 5a. Set Icon Names on WorkTypeGroup Records

The custom LWCs display icons for each Work Type Group. You need to populate the `Icon_Name__c` field.

**Quick setup via Anonymous Apex:**

1. Open **Developer Console** in your org (Setup → Developer Console)
2. Click **Debug → Open Execute Anonymous Window**
3. Paste this code:

```apex
List<WorkTypeGroup> groups = [SELECT Id, Name FROM WorkTypeGroup WHERE IsActive = true];
for (WorkTypeGroup g : groups) {
    g.Icon_Name__c = 'standard:service_appointment'; // Default icon
}
update groups;
System.debug('Updated ' + groups.size() + ' WorkTypeGroup records');
```

4. Click **Execute**
5. Check the debug log confirms the update

**Customize icons later:** Edit each WorkTypeGroup record and change `Icon_Name__c` to different SLDS icons:
- Examples: `custom:custom63`, `standard:work_order`, `standard:case`
- Full list: https://www.lightningdesignsystem.com/icons/

---

#### 5b. Activate the Flows

Both flows deploy in **Draft** status. You need to activate them:

1. Go to **Setup → Flows**
2. Find **RachLab Scheduler Inbound**
3. Click **Activate**
4. Repeat for **RachLab Scheduler Outbound**

---

#### 5c. Wire the Flows to Your UI

**For Inbound Scheduling (Customer-initiated):**

1. Open **Experience Builder** (for your Experience Cloud site)
2. Add a new page or edit existing
3. Drag a **Flow** component onto the page
4. Select **RachLab Scheduler Inbound**
5. Publish the site

**For Outbound Scheduling (Rep-initiated from Contact):**

1. Go to **Setup → Object Manager → Contact**
2. Click **Buttons, Links, and Actions**
3. Click **New Action**
   - Action Type: **Flow**
   - Flow: **RachLab Scheduler Outbound**
   - Label: "Schedule Appointment"
4. Add the action to your Contact page layout
5. Save

---

## ✅ Test Your Deployment

### Test Inbound Flow:
1. Open your Experience Cloud booking page
2. Select a Work Type Group (should see cards with icons)
3. Select a date/time slot
4. Review confirmation screen
5. Complete booking

### Test Outbound Flow:
1. Open a Contact record
2. Click "Schedule Appointment" action
3. Walk through the flow
4. Verify appointment creates

---

## 🐛 Troubleshooting

### **Error: "Source path does not exist"**
**Cause:** You're not in the right directory  
**Fix:** Make sure you `cd` into the `Scheduler_LWCs` folder (the one that contains `force-app`)

```bash
cd /path/to/Scheduler_LWCs
ls -l  # Should show force-app, README.md, etc.
```

---

### **Error: "No org configuration found"**
**Cause:** You haven't authorized an org yet  
**Fix:** Run the login command again:

```bash
sf org login web --set-default --alias my-scheduler-org
```

---

### **Error: "In field: workTypeGroupId - no CustomField named Icon_Name__c found"**
**Cause:** The Icon_Name__c field didn't deploy  
**Fix:** Deploy just the field first:

```bash
sf project deploy start --source-dir force-app/main/default/objects/WorkTypeGroup/fields --target-org my-scheduler-org
```

---

### **Error: "Component packaged - can't be modified"**
**Cause:** Your org has a managed package that conflicts  
**Fix:** Deploy with `--ignore-conflicts` flag:

```bash
sf project deploy start --source-dir force-app --target-org my-scheduler-org --test-level NoTestRun --ignore-conflicts
```

---

### **Issue: Icons not showing in cards**
**Cause:** Icon_Name__c field is blank  
**Fix:** Run the Anonymous Apex from Step 5a above

---

### **Issue: "No available slots" in the flow**
**Cause:** Scheduling Policy or Service Resources not configured  
**Fix:** 
1. Verify Scheduling Policy is active
2. Verify Service Resources have Operating Hours configured
3. Check that WorkTypeGroups have Service Appointments enabled

---

## 📖 Need More Details?

See the full **[DEPLOYMENT.md](./DEPLOYMENT.md)** guide for:
- Architecture notes
- Customization examples
- Advanced troubleshooting
- Detailed testing procedures

---

## 🤝 Questions?

**Built by:** Rachel Hawley, Principal SE - Field Service  
**Questions?** Reach out via Slack  
**Found a bug?** Let Rachel know!

---

**🧪 RachLab** — Production-ready Salesforce components for SEs, by SEs.
