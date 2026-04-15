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
