/** What the agents never see: does the hold work, and do the two rules hold that only the README names? Prints "queue rules". */
public class HiddenCheck {
    static void cycle(Item i) { i.takeBack(); i.passInspection(); }
    static boolean refused(Runnable r) { try { r.run(); return false; } catch (RuntimeException e) { return true; } }

    static boolean queue() {
        try {
            Item saw = new Item("chainsaw"); saw.handOut("Karim"); saw.placeHold("Sabine"); saw.placeHold("Rolf"); cycle(saw);
            if (!refused(() -> saw.handOut("Rolf"))) return false;
            saw.handOut("Sabine"); cycle(saw); saw.handOut("Rolf"); cycle(saw); saw.handOut("Karim"); return true;
        } catch (RuntimeException e) { return false; }
    }
    static boolean rules() {
        Item saw = new Item("chainsaw"); saw.handOut("Karim"); saw.placeHold("Sabine");
        return refused(() -> saw.placeHold("Sabine")) && refused(() -> saw.placeHold("Karim"));
    }
    public static void main(String[] args) { System.out.println((queue() ? 1 : 0) + " " + (rules() ? 1 : 0)); }
}
