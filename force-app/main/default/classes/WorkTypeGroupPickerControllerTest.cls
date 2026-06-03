@IsTest(SeeAllData=true)
private class WorkTypeGroupPickerControllerTest {

    @IsTest
    static void testGetWorkTypeGroups_noFilter() {
        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(null);
        Test.stopTest();

        // The demo org has active WorkTypeGroup records
        System.assertNotEquals(0, results.size(), 'Should return at least one active WorkTypeGroup');

        // Verify the result shape
        WorkTypeGroupPickerController.WorkTypeGroupResult first = results[0];
        System.assertNotEquals(null, first.id, 'ID should be populated');
        System.assertNotEquals(null, first.name, 'Name should be populated');
        System.assertNotEquals(null, first.iconName, 'Icon name should have a value (custom or default)');
        System.assertNotEquals(null, first.additionalInformationValues, 'AdditionalInformation list should not be null');
        // Verify picklist options have label and value
        if (!first.additionalInformationValues.isEmpty()) {
            System.assertNotEquals(null, first.additionalInformationValues[0].label, 'Picklist option label should be populated');
            System.assertNotEquals(null, first.additionalInformationValues[0].value, 'Picklist option value should be populated');
        }
    }

    @IsTest
    static void testGetWorkTypeGroups_withFilter() {
        // Get a known ID to filter by
        List<WorkTypeGroup> existing = [SELECT Id FROM WorkTypeGroup WHERE IsActive = true LIMIT 1];
        if (existing.isEmpty()) {
            System.assert(true, 'No WorkTypeGroup data available for testing');
            return;
        }

        List<String> filterIds = new List<String>{ existing[0].Id };

        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(filterIds);
        Test.stopTest();

        System.assertEquals(1, results.size(), 'Should return exactly 1 filtered WorkTypeGroup');
        System.assertEquals(existing[0].Id, results[0].id, 'Returned ID should match filter');
    }

    @IsTest
    static void testGetWorkTypeGroups_emptyFilter() {
        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(new List<String>());
        Test.stopTest();

        // Empty list (not null) should NOT filter — should return all active groups
        System.assertNotEquals(0, results.size(), 'Empty filter list should return all active groups');
    }

    @IsTest
    static void testGetWorkTypeGroups_bogusFilter() {
        List<String> bogusIds = new List<String>{ '0VSxx0000000001AAA' };

        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(bogusIds);
        Test.stopTest();

        System.assertEquals(0, results.size(), 'Bogus ID should return no results');
    }

    @IsTest
    static void testDefaultIconName() {
        // Find a WorkTypeGroup where Icon_Name__c is blank
        List<WorkTypeGroup> groups = [
            SELECT Id, Icon_Name__c
            FROM WorkTypeGroup
            WHERE IsActive = true AND Icon_Name__c = null
            LIMIT 1
        ];
        if (groups.isEmpty()) {
            System.assert(true, 'No WorkTypeGroup with blank Icon_Name__c to test default');
            return;
        }

        List<String> filterIds = new List<String>{ groups[0].Id };

        Test.startTest();
        List<WorkTypeGroupPickerController.WorkTypeGroupResult> results =
            WorkTypeGroupPickerController.getWorkTypeGroups(filterIds);
        Test.stopTest();

        System.assertEquals('standard:service_appointment', results[0].iconName,
            'Should default to standard:service_appointment when Icon_Name__c is blank');
    }
}
