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
        // Use getAppointmentCandidates (not getAppointmentSlots).
        // - Candidates: finds available resources + time slots (pool-based / inbound booking)
        // - Slots: requires you to specify exact resourceIds upfront
        // We use the REST API because the lxscheduler Apex API has a datetime parsing bug.
        Map<String, Object> body = new Map<String, Object>();
        body.put('workTypeGroupId', workTypeGroupId);
        body.put('territoryIds', new List<String>{ serviceTerritoryId });

        // Normalize date strings to yyyy-MM-ddTHH:mm:ss.SSS+0000
        body.put('startTime', normalizeDateTime(startDate));
        body.put('endTime', normalizeDateTime(endDate));

        // For named-resource booking, pass the specific resource
        if (String.isNotBlank(serviceResourceId)) {
            body.put('resourceIds', new List<String>{ serviceResourceId });
        }
        if (String.isNotBlank(accountId)) {
            body.put('accountId', accountId);
        }

        String baseUrl = URL.getOrgDomainUrl().toExternalForm();
        String sessionId = UserInfo.getSessionId();

        HttpRequest req = new HttpRequest();
        req.setEndpoint(baseUrl + '/services/data/v62.0/scheduling/getAppointmentCandidates');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setHeader('Authorization', 'Bearer ' + sessionId);
        req.setBody(JSON.serialize(body));
        req.setTimeout(30000);

        Http http = new Http();
        HttpResponse res;
        try {
            res = http.send(req);
        } catch (Exception calloutEx) {
            throw new AuraHandledException('Callout failed: ' + calloutEx.getMessage());
        }

        if (res.getStatusCode() >= 400) {
            throw new AuraHandledException(
                'Scheduler API error (' + res.getStatusCode() + '): ' + res.getBody().abbreviate(300)
            );
        }

        return res.getBody();
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getWorkTypeGroupInfo(String workTypeGroupId, String serviceTerritoryId) {
        WorkTypeGroup wtg = [
            SELECT Id, Name, Description
            FROM WorkTypeGroup
            WHERE Id = :workTypeGroupId
            LIMIT 1
        ];

        Map<String, Object> result = new Map<String, Object>();
        result.put('name', wtg.Name);
        result.put('description', wtg.Description);

        // Get work type IDs supported by this territory
        Set<Id> territoryWorkTypeIds = new Set<Id>();
        if (String.isNotBlank(serviceTerritoryId)) {
            for (ServiceTerritoryWorkType stWt : [
                SELECT WorkTypeId
                FROM ServiceTerritoryWorkType
                WHERE ServiceTerritoryId = :serviceTerritoryId
            ]) {
                territoryWorkTypeIds.add(stWt.WorkTypeId);
            }
        }

        // Find the work type that's in BOTH the group AND the territory
        List<WorkTypeGroupMember> members = [
            SELECT WorkTypeId, WorkType.Name, WorkType.EstimatedDuration,
                   WorkType.DurationType, WorkType.DurationInMinutes,
                   WorkType.TimeframeStart, WorkType.TimeframeEnd
            FROM WorkTypeGroupMember
            WHERE WorkTypeGroupId = :workTypeGroupId
        ];

        WorkType matchedWt = null;
        for (WorkTypeGroupMember m : members) {
            if (territoryWorkTypeIds.contains(m.WorkTypeId)) {
                matchedWt = m.WorkType;
                break;
            }
        }
        // Fallback to first member if no territory match
        if (matchedWt == null && !members.isEmpty()) {
            matchedWt = members[0].WorkType;
        }

        if (matchedWt != null) {
            result.put('duration', matchedWt.EstimatedDuration);
            result.put('durationType', matchedWt.DurationType);
        }

        return result;
    }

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

        // WorkType → WorkTypeGroup is a many-to-many via WorkTypeGroupMember,
        // so we first collect the WorkType IDs that belong to this group.
        Set<Id> workTypeIds = new Set<Id>();
        for (WorkTypeGroupMember m : [
            SELECT WorkTypeId
            FROM WorkTypeGroupMember
            WHERE WorkTypeGroupId = :workTypeGroupId
        ]) {
            workTypeIds.add(m.WorkTypeId);
        }
        if (workTypeIds.isEmpty()) {
            return results;
        }

        List<ServiceAppointment> existing = [
            SELECT Id, SchedStartTime, WorkType.Name
            FROM ServiceAppointment
            WHERE ContactId = :contactId
              AND WorkTypeId IN :workTypeIds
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

    private static String normalizeDateTime(String dt) {
        if (String.isBlank(dt)) return dt;
        // Strip millis and zone, then add .000+0000
        String cleaned = dt.replace('Z', '').replace('z', '');
        if (cleaned.contains('+')) {
            cleaned = cleaned.substringBefore('+');
        }
        if (cleaned.contains('.')) {
            cleaned = cleaned.substringBefore('.');
        }
        // Ensure T separator
        if (!cleaned.contains('T')) {
            cleaned = cleaned.replace(' ', 'T');
        }
        return cleaned + '.000+0000';
    }
}
