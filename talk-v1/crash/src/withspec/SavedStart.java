package withspec;

import java.io.IOException;
import java.time.Instant;
import java.util.Optional;

public interface SavedStart {
    /** Empty if there is no saved start or it is unreadable. */
    Optional<Instant> load();

    void save(Instant start) throws IOException;

    /** Never throws: a disk problem must not block reset or quit. */
    void delete();
}
