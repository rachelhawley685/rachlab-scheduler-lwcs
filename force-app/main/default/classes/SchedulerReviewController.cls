public with sharing class SchedulerReviewController {

    @AuraEnabled(cacheable=true)
    public static ReviewContext getReviewContext(Id workTypeGroupId, Id serviceResourceId) {
        ReviewContext ctx = new ReviewContext();

        if (workTypeGroupId != null) {
            WorkTypeGroup g = [
                SELECT Id, Name, Icon_Name__c
                FROM WorkTypeGroup
                WHERE Id = :workTypeGroupId
                LIMIT 1
            ];
            ctx.workTypeGroupName = g.Name;
            ctx.iconName = String.isNotBlank(g.Icon_Name__c) ? g.Icon_Name__c : 'standard:service_appointment';

            String userLang = UserInfo.getLanguage();
            if (userLang != 'en_US') {
                List<WorkTypeGroupDataTranslation> translations = [
                    SELECT Name
                    FROM WorkTypeGroupDataTranslation
                    WHERE ParentId = :workTypeGroupId
                      AND Language = :userLang
                    LIMIT 1
                ];
                if (!translations.isEmpty() && String.isNotBlank(translations[0].Name)) {
                    ctx.workTypeGroupName = translations[0].Name;
                }
            }
        }

        if (serviceResourceId != null) {
            List<ServiceResource> resources = [
                SELECT Id, Name
                FROM ServiceResource
                WHERE Id = :serviceResourceId
                LIMIT 1
            ];
            if (!resources.isEmpty()) {
                ctx.resourceName = resources[0].Name;
            }
        }

        return ctx;
    }

    public class ReviewContext {
        @AuraEnabled public String workTypeGroupName;
        @AuraEnabled public String iconName;
        @AuraEnabled public String resourceName;
    }
}
