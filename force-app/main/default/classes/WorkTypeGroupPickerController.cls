public with sharing class WorkTypeGroupPickerController {

    @AuraEnabled(cacheable=true)
    public static List<WorkTypeGroupResult> getWorkTypeGroups(List<String> filterByIds) {
        List<WorkTypeGroupResult> results = new List<WorkTypeGroupResult>();

        // Build picklist label map for translated checkbox labels
        Map<String, String> picklistLabelMap = getPicklistLabelMap();

        // Query WorkTypeGroup records
        List<WorkTypeGroup> groups;
        if (filterByIds != null && !filterByIds.isEmpty()) {
            groups = [
                SELECT Id, Name, Description, AdditionalInformation, Icon_Name__c
                FROM WorkTypeGroup
                WHERE IsActive = true AND Id IN :filterByIds
                ORDER BY Name ASC
            ];
        } else {
            groups = [
                SELECT Id, Name, Description, AdditionalInformation, Icon_Name__c
                FROM WorkTypeGroup
                WHERE IsActive = true
                ORDER BY Name ASC
            ];
        }

        // Query data translations for the running user's language
        Map<Id, WorkTypeGroupDataTranslation> translationMap = getTranslationMap(groups);

        for (WorkTypeGroup g : groups) {
            WorkTypeGroupResult r = new WorkTypeGroupResult();
            r.id = g.Id;

            // Apply data translations if available
            WorkTypeGroupDataTranslation t = translationMap.get(g.Id);
            r.name = (t != null && String.isNotBlank(t.Name)) ? t.Name : g.Name;
            r.description = (t != null && String.isNotBlank(t.Description)) ? t.Description : g.Description;

            r.iconName = String.isNotBlank(g.Icon_Name__c) ? g.Icon_Name__c : 'standard:service_appointment';
            r.additionalInformationValues = buildPicklistOptions(g.AdditionalInformation, picklistLabelMap);
            results.add(r);
        }

        return results;
    }

    // Query WorkTypeGroupDataTranslation for the running user's language
    private static Map<Id, WorkTypeGroupDataTranslation> getTranslationMap(List<WorkTypeGroup> groups) {
        Map<Id, WorkTypeGroupDataTranslation> translationMap = new Map<Id, WorkTypeGroupDataTranslation>();
        String userLang = UserInfo.getLanguage();

        // Skip query if user is on the org default language (en_US)
        if (userLang == 'en_US') {
            return translationMap;
        }

        Set<Id> groupIds = new Set<Id>();
        for (WorkTypeGroup g : groups) {
            groupIds.add(g.Id);
        }

        for (WorkTypeGroupDataTranslation dt : [
            SELECT ParentId, Name, Description
            FROM WorkTypeGroupDataTranslation
            WHERE ParentId IN :groupIds
              AND Language = :userLang
        ]) {
            translationMap.put(dt.ParentId, dt);
        }

        return translationMap;
    }

    // Get translated picklist labels for AdditionalInformation field
    // Schema describe returns labels in the running user's language
    private static Map<String, String> getPicklistLabelMap() {
        Map<String, String> labelMap = new Map<String, String>();
        Schema.DescribeFieldResult dfr = WorkTypeGroup.AdditionalInformation.getDescribe();
        List<Schema.PicklistEntry> entries = dfr.getPicklistValues();
        for (Schema.PicklistEntry pe : entries) {
            if (pe.isActive()) {
                labelMap.put(pe.getValue(), pe.getLabel());
            }
        }
        return labelMap;
    }

    // Parse semicolon-delimited record value into label/value pairs
    private static List<PicklistOption> buildPicklistOptions(String raw, Map<String, String> labelMap) {
        List<PicklistOption> options = new List<PicklistOption>();
        if (String.isBlank(raw)) return options;

        for (String val : raw.split(';')) {
            String trimmed = val.trim();
            if (String.isNotBlank(trimmed)) {
                PicklistOption opt = new PicklistOption();
                opt.value = trimmed;
                opt.label = labelMap.containsKey(trimmed) ? labelMap.get(trimmed) : trimmed;
                options.add(opt);
            }
        }
        return options;
    }

    public class WorkTypeGroupResult {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public String description;
        @AuraEnabled public String iconName;
        @AuraEnabled public List<PicklistOption> additionalInformationValues;
    }

    public class PicklistOption {
        @AuraEnabled public String label;
        @AuraEnabled public String value;
    }
}
