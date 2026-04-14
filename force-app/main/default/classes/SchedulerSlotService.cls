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
        // Use the REST API endpoint instead of the lxscheduler Apex API.
        // The managed package Apex API has a datetime parsing bug with
        // all standard ISO 8601 formats. The REST API handles them correctly.
        Map<String, Object> body = new Map<String, Object>();
        body.put('workTypeGroupId', workTypeGroupId);
        body.put('territoryIds', new List<String>{ serviceTerritoryId });

        // Normalize date strings to yyyy-MM-ddTHH:mm:ss.SSS+0000
        body.put('startTime', normalizeDateTime(startDate));
        body.put('endTime', normalizeDateTime(endDate));

        if (!isAnonymousBooking && String.isNotBlank(serviceResourceId)) {
            body.put('requiredResourceIds', new List<String>{ serviceResourceId });
        }
        if (String.isNotBlank(accountId)) {
            body.put('accountId', accountId);
        }

        String baseUrl = URL.getOrgDomainUrl().toExternalForm();
        HttpRequest req = new HttpRequest();
        req.setEndpoint(baseUrl + '/services/data/v62.0/scheduling/getAppointmentSlots');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setHeader('Authorization', 'Bearer ' + UserInfo.getSessionId());
        req.setBody(JSON.serialize(body));
        req.setTimeout(30000);

        Http http = new Http();
        HttpResponse res = http.send(req);

        if (res.getStatusCode() >= 400) {
            throw new CalloutException('Scheduler API error (' + res.getStatusCode() + '): ' + res.getBody());
        }

        return res.getBody();
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getWorkTypeGroupInfo(String workTypeGroupId) {
        WorkTypeGroup wtg = [
            SELECT Id, Name, Description
            FROM WorkTypeGroup
            WHERE Id = :workTypeGroupId
            LIMIT 1
        ];

        Map<String, Object> result = new Map<String, Object>();
        result.put('name', wtg.Name);
        result.put('description', wtg.Description);

        List<WorkTypeGroupMember> members = [
            SELECT WorkTypeId, WorkType.Name, WorkType.EstimatedDuration,
                   WorkType.DurationType, WorkType.DurationInMinutes,
                   WorkType.TimeframeStart, WorkType.TimeframeEnd
            FROM WorkTypeGroupMember
            WHERE WorkTypeGroupId = :workTypeGroupId
            LIMIT 1
        ];

        if (!members.isEmpty()) {
            WorkType wt = members[0].WorkType;
            result.put('duration', wt.EstimatedDuration);
            result.put('durationType', wt.DurationType);
        }

        return result;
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
