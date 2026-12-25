package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;
import static java.nio.file.StandardCopyOption.ATOMIC_MOVE;
import static java.nio.file.StandardOpenOption.READ;
import static java.nio.file.StandardOpenOption.WRITE;

import java.io.IOException;
import java.io.StringWriter;
import java.io.UncheckedIOException;
import java.lang.System.Logger.Level;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.OpenOption;
import java.nio.file.Path;
import java.util.Properties;

/** Reading and crash-safe writing of the files (ADR 2). */
final class SafeFiles {
    private static final System.Logger LOG = System.getLogger(SafeFiles.class.getName());

    private SafeFiles() {}

    static Properties load(Path file) {
        var properties = new Properties();
        try (var reader = Files.newBufferedReader(file, UTF_8)) {
            properties.load(reader);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return properties;
    }

    static void store(Path file, Properties properties) {
        var text = new StringWriter();
        try {
            properties.store(text, null);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        write(file, text.toString());
    }

    /** Readers see the old file or the new one, never a half-written one. */
    static void write(Path file, String text) {
        write(file, text, directory -> force(directory, READ));
    }

    interface DirectorySync {
        void sync(Path directory) throws IOException;
    }

    static void write(Path file, String text, DirectorySync directorySync) {
        try {
            Path temp = Files.createTempFile(file.getParent(), "write-", ".tmp");
            try {
                Files.writeString(temp, text, UTF_8);
                force(temp, WRITE);
                Files.move(temp, file, ATOMIC_MOVE);
                try {
                    directorySync.sync(file.getParent());
                } catch (IOException e) {
                    // The file is in place and visible: reporting a failure now would be wrong (ADR 2).
                    LOG.log(Level.WARNING, "Could not sync the directory of " + file, e);
                }
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void force(Path path, OpenOption mode) throws IOException {
        try (var channel = FileChannel.open(path, mode)) {
            channel.force(true);
        }
    }
}
