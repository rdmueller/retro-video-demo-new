package clock;

import static java.nio.file.StandardCopyOption.ATOMIC_MOVE;
import static java.nio.file.StandardOpenOption.CREATE;
import static java.nio.file.StandardOpenOption.READ;
import static java.nio.file.StandardOpenOption.TRUNCATE_EXISTING;
import static java.nio.file.StandardOpenOption.WRITE;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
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

    /** Windows refuses to open directories, which we accept. Every other failure counts. */
    static void forceDirectory(Path directory) throws IOException {
        FileChannel channel;
        try {
            channel = FileChannel.open(directory, READ);
        } catch (AccessDeniedException e) {
            return;
        }
        try (channel) {
            channel.force(true);
        }
    }

    @Override
    public Optional<Instant> load() {
        if (!Files.isRegularFile(file)) {
            return Optional.empty();
        }
        try (InputStream in = Files.newInputStream(file)) {
            byte[] bytes = in.readNBytes(MAX_BYTES + 1);
            if (bytes.length > MAX_BYTES) {
                return Optional.empty();
            }
            String text = new String(bytes, StandardCharsets.US_ASCII).strip();
            return Optional.of(Instant.parse(text));
        } catch (IOException | DateTimeParseException e) {
            return Optional.empty();
        }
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
            if (Files.deleteIfExists(file)) {
                sync.force(file.getParent());
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
