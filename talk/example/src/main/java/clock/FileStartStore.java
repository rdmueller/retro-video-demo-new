package clock;

import static java.nio.file.StandardCopyOption.ATOMIC_MOVE;
import static java.nio.file.StandardOpenOption.CREATE;
import static java.nio.file.StandardOpenOption.READ;
import static java.nio.file.StandardOpenOption.TRUNCATE_EXISTING;
import static java.nio.file.StandardOpenOption.WRITE;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.lang.System.Logger.Level;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.AccessDeniedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Optional;

/** The start as a UTC timestamp in a file (ADR 2). */
final class FileStartStore implements StartStore {
    /** Longer than any timestamp we write; bounds what we read. */
    private static final int MAX_BYTES = 64;

    /** Makes renames, deletions and new entries in a directory durable. */
    interface DirectorySync {
        void force(Path directory) throws IOException;
    }

    private final Path file;
    private final DirectorySync sync;

    FileStartStore(Path file) {
        this(file, FileStartStore::forceDirectory);
    }

    FileStartStore(Path file, DirectorySync sync) {
        this.file = file.toAbsolutePath();
        this.sync = sync;
    }

    /** Opens a directory for forcing it to disk. */
    interface Opener {
        FileChannel open(Path directory) throws IOException;
    }

    static void forceDirectory(Path directory) throws IOException {
        boolean windows = System.getProperty("os.name").startsWith("Windows");
        forceDirectory(directory, windows, path -> FileChannel.open(path, READ));
    }

    /** Windows refuses to open directories, which we accept. Every other failure counts. */
    static void forceDirectory(Path directory, boolean windows, Opener opener) throws IOException {
        FileChannel channel;
        try {
            channel = opener.open(directory);
        } catch (AccessDeniedException e) {
            if (windows) {
                return;
            }
            throw e;
        }
        try (channel) {
            channel.force(true);
        }
    }

    @Override
    public Optional<Instant> load() {
        if (Files.notExists(file)) {
            return Optional.empty();
        }
        if (!Files.isRegularFile(file)) {
            return unreadable("it is not a regular file", null);
        }
        try (InputStream in = Files.newInputStream(file)) {
            byte[] bytes = in.readNBytes(MAX_BYTES + 1);
            if (bytes.length > MAX_BYTES) {
                return unreadable("it is too long", null);
            }
            String text = new String(bytes, StandardCharsets.US_ASCII).strip();
            return Optional.of(Instant.parse(text));
        } catch (IOException | DateTimeParseException e) {
            return unreadable("it cannot be read or parsed", e);
        }
    }

    /** Logs why a talk could not be resumed (BR-12). */
    private Optional<Instant> unreadable(String reason, Exception cause) {
        System.getLogger(FileStartStore.class.getName()).log(Level.WARNING,
                "Ignoring the saved start " + file + ": " + reason, cause);
        return Optional.empty();
    }

    /** Writes a temporary file, forces it to disk and renames it, so no half file remains. */
    @Override
    public void save(Instant start) {
        Path directory = file.getParent();
        Path temporary = file.resolveSibling(file.getFileName() + ".tmp");
        try {
            Files.createDirectories(directory);
            try (FileChannel out = FileChannel.open(temporary, CREATE, TRUNCATE_EXISTING, WRITE)) {
                ByteBuffer bytes = StandardCharsets.US_ASCII.encode(start.toString());
                while (bytes.hasRemaining()) {
                    out.write(bytes);
                }
                out.force(true);
            }
            Files.move(temporary, file, ATOMIC_MOVE);
            sync.force(directory);
            // The directory may be new: its own entry is in the parent.
            sync.force(directory.getParent());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public void delete() {
        try {
            Files.deleteIfExists(file);
            // Also without a file: an earlier deletion may not have reached the disk.
            if (Files.isDirectory(file.getParent())) {
                sync.force(file.getParent());
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
