package cfp;

/** The precondition of UC-1 is violated: there is no such talk. */
public class UnknownTalkException extends IllegalArgumentException {
    public UnknownTalkException(String talkId) {
        super("Unknown talk: " + talkId);
    }
}
