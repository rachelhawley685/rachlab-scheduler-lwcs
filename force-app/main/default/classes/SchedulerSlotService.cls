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
        // Build the input JSON — lxscheduler properties have private setters,
        // so we must populate via JSON deserialization.
        Map<String, Object> inputMap = new Map<String, Object>();
        inputMap.put('workTypeGroupId', workTypeGroupId);
        inputMap.put('territoryIds', new List<String>{ serviceTerritoryId });
        inputMap.put('startTime', startDate);
        inputMap.put('endTime', endDate);

        if (!isAnonymousBooking && String.isNotBlank(serviceResourceId)) {
            inputMap.put('requiredResourceIds', new List<String>{ serviceResourceId });
        }
        if (String.isNotBlank(accountId)) {
            inputMap.put('accountId', accountId);
        }

        lxscheduler.GetAppointmentSlotsInput input =
            (lxscheduler.GetAppointmentSlotsInput) JSON.deserialize(
                JSON.serialize(inputMap),
                lxscheduler.GetAppointmentSlotsInput.class
            );

        Object output = lxscheduler.SchedulerResources.getAppointmentSlots(input);

        return JSON.serialize(output);
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getWorkTypeGroupInfo(String workTypeGroupId) {
        // WorkType connects to WorkTypeGroup via WorkTypeGroupMember junction
        WorkTypeGroup wtg = [
            SELECT Id, Name, Description
            FROM WorkTypeGroup
            WHERE Id = :workTypeGroupId
            LIMIT 1
        ];

        Map<String, Object> result = new Map<String, Object>();
        result.put('name', wtg.Name);
        result.put('description', wtg.Description);

        // Query the first WorkType through the junction object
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
}
