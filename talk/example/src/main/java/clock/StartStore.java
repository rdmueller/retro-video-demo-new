package clock;

import java.time.Instant;
import java.util.Optional;

/** The saved start. {@code save} and {@code delete} throw UncheckedIOException on failure. */
interface StartStore {
    /** Empty if there is no saved start or it is unreadable. */
    Optional<Instant> load();

    void save(Instant start);

    void delete();
}
