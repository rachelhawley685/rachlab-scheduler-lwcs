# RachLab Scheduler LWCs — Quick Start

**5-minute guide to get up and running**
**v1.1 — Made with AI (Claude Code)**

---

## 📦 What You Got

This package includes **5 custom LWC components** and **2 complete flows** ready to deploy.

### **The Two Flows You Need:**

| Flow Name | Use For | Entry Point |
|-----------|---------|-------------|
| **RachLab_Scheduler_Inbound** ✅ | Customer-initiated scheduling | Experience Cloud booking page |
| **RachLab_Scheduler_Outbound** ✅ | Rep-initiated scheduling | Contact record action |

**Note:** You'll see other flows in the package (SDO_*, RH_*, Scheduler_Template_*) — those are development versions. **Deploy all, activate only the RachLab flows.**

---

## ⚡ 3-Step Install

### 1️⃣ Deploy

```bash
cd /path/to/Scheduler_LWCs
sf org login web --set-default --alias my-org
sf project deploy start --source-dir force-app --target-org my-org --test-level NoTestRun
```

### 2️⃣ Setup Icons

Open **Developer Console** → **Debug** → **Execute Anonymous Window** → paste:

```apex
List<WorkTypeGroup> groups = [SELECT Id FROM WorkTypeGroup WHERE IsActive = true];
for (WorkTypeGroup g : groups) {
    g.Icon_Name__c = 'standard:service_appointment';
}
update groups;
```

### 3️⃣ Activate Flows

**Setup** → **Flows** → Activate:
- ✅ **RachLab Scheduler Inbound**
- ✅ **RachLab Scheduler Outbound**

---

## 🎯 Wire to Your UI

**For Experience Cloud (customer booking):**
- Experience Builder → Add **Flow** component → Select **RachLab Scheduler Inbound**

**For Contact record (rep booking):**
- Setup → Object Manager → Contact → **New Action** (Flow) → Select **RachLab Scheduler Outbound**

---

## 📖 Need More Help?

- **[INSTALL_FROM_ZIP.md](./INSTALL_FROM_ZIP.md)** — Step-by-step guide with troubleshooting
- **[DEPLOYMENT.md](./DEPLOYMENT.md)** — Full architecture and customization details
- **[README.md](./README.md)** — Project overview and use cases

---

**Questions?** Reach out to Rachel Hawley on Slack

**🧪 RachLab** — Production-ready Salesforce components for SEs, by SEs.
