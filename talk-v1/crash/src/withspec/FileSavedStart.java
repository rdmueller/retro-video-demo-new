package withspec;

import static java.nio.file.StandardOpenOption.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Optional;

public final class FileSavedStart implements SavedStart {

    private static final System.Logger LOG = System.getLogger(FileSavedStart.class.getName());

    private final Path file;

    public FileSavedStart(Path file) {
        this.file = file.toAbsolutePath();
    }

    @Override
    public Optional<Instant> load() {
        try {
            return Optional.of(Instant.parse(Files.readString(file)));
        } catch (IOException | DateTimeParseException e) {
            return Optional.empty();
        }
    }

    @Override
    public void save(Instant start) throws IOException {
        Files.createDirectories(file.getParent());
        // SYNC: the start must reach the disk before a possible power failure.
        // A half-written instant lacks its final "Z" and is therefore unreadable.
        Files.writeString(file, start.toString(), CREATE, TRUNCATE_EXISTING, WRITE, SYNC);
    }

    @Override
    public void delete() {
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            LOG.log(System.Logger.Level.WARNING, "Cannot delete saved start " + file, e);
        }
    }
}
