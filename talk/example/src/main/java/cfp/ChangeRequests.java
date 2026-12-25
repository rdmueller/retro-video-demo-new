package cfp;

import java.util.Optional;

public interface ChangeRequests {
    /**
     * Stores the request, marked as not notified, unless the talk is no longer submitted or accepted
     * (BR-2), the latest request of the talk has the same text and the abstract has not been saved
     * since, or there is no request and the text is the talk's current abstract (BR-4). Checks and
     * write are one atomic step, so that concurrent calls cannot both pass them.
     */
    Addition addNotNotified(ChangeRequest request);

    void clearNotNotified(long requestId);

    sealed interface Addition {}

    /** {@code withdrawn}: the text of the earlier request, if the stored one takes it back (BR-7). */
    record Stored(long requestId, Optional<String> withdrawn) implements Addition {}

    record SameAsLatest() implements Addition {}

    record NothingToChange() implements Addition {}

    record TalkNotChangeable() implements Addition {}
}
