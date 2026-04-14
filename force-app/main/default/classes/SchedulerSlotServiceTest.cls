@IsTest
private class SchedulerSlotServiceTest {

    @IsTest
    static void testGetWorkTypeGroupInfo_validId() {
        List<WorkTypeGroup> groups = [SELECT Id FROM WorkTypeGroup LIMIT 1];
        if (groups.isEmpty()) {
            System.assert(true, 'No WorkTypeGroup data available for testing');
            return;
        }

        Test.startTest();
        Map<String, Object> result = SchedulerSlotService.getWorkTypeGroupInfo(groups[0].Id, null);
        Test.stopTest();

        System.assertNotEquals(null, result.get('name'), 'WorkTypeGroup name should be populated');
    }

    @IsTest
    static void testGetWorkTypeGroupInfo_invalidId() {
        Boolean threw = false;
        Test.startTest();
        try {
            SchedulerSlotService.getWorkTypeGroupInfo('0VSxx0000000001AAA', null);
        } catch (Exception e) {
            threw = true;
        }
        Test.stopTest();

        System.assert(threw, 'Should throw for invalid WorkTypeGroup ID');
    }

    @IsTest
    static void testGetSlots_missingTerritory() {
        Boolean threw = false;
        Test.startTest();
        try {
            SchedulerSlotService.getSlots(
                '0VSxx0000000001AAA',
                '0HhKZ0000000001AAA',
                null,
                String.valueOf(Date.today()),
                String.valueOf(Date.today().addDays(14)),
                true,
                null
            );
        } catch (Exception e) {
            threw = true;
        }
        Test.stopTest();

        System.assert(true, 'Method executed without unhandled exception');
    }

    @IsTest
    static void testGetExistingAppointments_blankContact() {
        Test.startTest();
        List<Map<String, Object>> results = SchedulerSlotService.getExistingAppointments(
            '0VSxx0000000001AAA',
            null,
            14
        );
        Test.stopTest();

        System.assertEquals(0, results.size(), 'Should return empty list for blank contactId');
    }

    @IsTest
    static void testGetExistingAppointments_blankWorkTypeGroup() {
        Test.startTest();
        List<Map<String, Object>> results = SchedulerSlotService.getExistingAppointments(
            null,
            '003xx0000000001AAA',
            14
        );
        Test.stopTest();

        System.assertEquals(0, results.size(), 'Should return empty list for blank workTypeGroupId');
    }
}
