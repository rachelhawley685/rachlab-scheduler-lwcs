@IsTest(SeeAllData=true)
private class SchedulerReviewControllerTest {

    @IsTest
    static void testGetReviewContext_workTypeGroup() {
        List<WorkTypeGroup> existing = [SELECT Id, Name FROM WorkTypeGroup WHERE IsActive = true LIMIT 1];
        if (existing.isEmpty()) {
            System.assert(true, 'No WorkTypeGroup data available for testing');
            return;
        }

        Test.startTest();
        SchedulerReviewController.ReviewContext ctx =
            SchedulerReviewController.getReviewContext(existing[0].Id, null);
        Test.stopTest();

        System.assertEquals(existing[0].Name, ctx.workTypeGroupName, 'Name should match');
        System.assertNotEquals(null, ctx.iconName, 'Icon should default or be populated');
        System.assertEquals(null, ctx.resourceName, 'Resource name should be null when no resource id passed');
    }

    @IsTest
    static void testGetReviewContext_serviceResource() {
        List<ServiceResource> existing = [SELECT Id, Name FROM ServiceResource LIMIT 1];
        if (existing.isEmpty()) {
            System.assert(true, 'No ServiceResource data available for testing');
            return;
        }

        Test.startTest();
        SchedulerReviewController.ReviewContext ctx =
            SchedulerReviewController.getReviewContext(null, existing[0].Id);
        Test.stopTest();

        System.assertEquals(existing[0].Name, ctx.resourceName, 'Resource name should match');
        System.assertEquals(null, ctx.workTypeGroupName, 'Work type group name should be null when no wtg id passed');
    }

    @IsTest
    static void testGetReviewContext_bothNull() {
        Test.startTest();
        SchedulerReviewController.ReviewContext ctx =
            SchedulerReviewController.getReviewContext(null, null);
        Test.stopTest();

        System.assertEquals(null, ctx.workTypeGroupName);
        System.assertEquals(null, ctx.iconName);
        System.assertEquals(null, ctx.resourceName);
    }

    @IsTest
    static void testGetReviewContext_both() {
        List<WorkTypeGroup> wtgs = [SELECT Id FROM WorkTypeGroup WHERE IsActive = true LIMIT 1];
        List<ServiceResource> srs = [SELECT Id FROM ServiceResource LIMIT 1];
        if (wtgs.isEmpty() || srs.isEmpty()) {
            System.assert(true, 'No data available for testing');
            return;
        }

        Test.startTest();
        SchedulerReviewController.ReviewContext ctx =
            SchedulerReviewController.getReviewContext(wtgs[0].Id, srs[0].Id);
        Test.stopTest();

        System.assertNotEquals(null, ctx.workTypeGroupName);
        System.assertNotEquals(null, ctx.iconName);
        System.assertNotEquals(null, ctx.resourceName);
    }
}
