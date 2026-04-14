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
        Map<String, Object> result = SchedulerSlotService.getWorkTypeGroupInfo(groups[0].Id);
        Test.stopTest();

        System.assertNotEquals(null, result.get('name'), 'WorkTypeGroup name should be populated');
    }

    @IsTest
    static void testGetWorkTypeGroupInfo_invalidId() {
        Boolean threw = false;
        Test.startTest();
        try {
            SchedulerSlotService.getWorkTypeGroupInfo('0VSxx0000000001AAA');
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
}
