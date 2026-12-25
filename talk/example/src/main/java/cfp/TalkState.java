package cfp;

public enum TalkState {
    SUBMITTED, ACCEPTED, REJECTED, WITHDRAWN;

    /** BR-2 */
    boolean changeable() {
        return this == SUBMITTED || this == ACCEPTED;
    }
}
