/** One thing the club lends out. */
public final class Item {
    public enum State { AVAILABLE, LENT, IN_INSPECTION }

    private final String name;
    private State state = State.AVAILABLE;
    private String borrower;

    public Item(String name) { this.name = name; }

    public String name() { return name; }
    public State state() { return state; }
    public String borrower() { return borrower; }

    public void handOut(String member) {
        require(State.AVAILABLE);
        borrower = member;
        state = State.LENT;
    }

    public void takeBack() {
        require(State.LENT);
        borrower = null;
        state = State.IN_INSPECTION;
    }

    public void passInspection() {
        require(State.IN_INSPECTION);
        state = State.AVAILABLE;
    }

    private void require(State expected) {
        if (state != expected) throw new IllegalStateException(name + " is " + state + ", not " + expected);
    }
}
