/** Plain Java, no library: every method that starts with "test" is a test. */
public class ItemTest {
    public void testAReturnedItemGoesIntoInspection() {
        Item saw = new Item("chainsaw");
        saw.handOut("Karim");
        saw.takeBack();
        check(saw.state() == Item.State.IN_INSPECTION);
    }

    public void testOnlyTheInspectionMakesItAvailable() {
        Item saw = new Item("chainsaw");
        saw.handOut("Karim");
        saw.takeBack();
        saw.passInspection();
        check(saw.state() == Item.State.AVAILABLE);
    }

    static void check(boolean ok) { if (!ok) throw new AssertionError(); }

    public static void main(String[] args) throws Exception {
        int run = 0, failed = 0;
        for (var m : ItemTest.class.getDeclaredMethods()) {
            if (!m.getName().startsWith("test")) continue;
            run++;
            try { m.invoke(new ItemTest()); } catch (java.lang.reflect.InvocationTargetException e) { failed++; System.out.println("FAILED " + m.getName() + ": " + e.getCause()); }
        }
        System.out.println(run + " tests, " + failed + " failed");
        if (failed > 0) System.exit(1);
    }
}
