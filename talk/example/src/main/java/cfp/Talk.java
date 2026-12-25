package cfp;

import java.time.Instant;
import java.util.Optional;

/** {@code savedAt}: when the server received the change that last saved the abstract. */
public record Talk(String id, Speaker speaker, String title, String abstractText, TalkState state,
                   Optional<Instant> savedAt) {
    /** A talk whose abstract has not been saved since it was submitted. */
    public Talk(String id, Speaker speaker, String title, String abstractText, TalkState state) {
        this(id, speaker, title, abstractText, state, Optional.empty());
    }
}
