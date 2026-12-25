package cfp;

import java.time.Instant;
import java.util.Optional;

public interface Talks {
    Optional<Talk> find(String talkId);

    /**
     * Changes the abstract and the time of its last save only, so that no other field of the talk is
     * overwritten. Saves only if the talk is still submitted or accepted (BR-2). Check and write are
     * one atomic step.
     *
     * @return false if the state did not allow it and nothing was saved
     */
    boolean saveAbstractIfChangeable(String talkId, String abstractText, Instant savedAt);
}
