package clock;

import static java.nio.file.StandardOpenOption.CREATE;
import static java.nio.file.StandardOpenOption.WRITE;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.lang.System.Logger.Level;
import java.nio.channels.FileChannel;
import java.nio.channels.OverlappingFileLockException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

/**
 * Lets only one clock at a time use a saved start (BR-22, ADR 5). The system frees the lock when
 * the process ends, also after a crash. Keep the object referenced for as long as the clock runs:
 * an unreferenced channel would be closed.
 */
final class InstanceLock implements AutoCloseable {
    /** Null if the lock could not be taken at all. */
    private final FileChannel channel;

    private InstanceLock(FileChannel channel) {
        this.channel = channel;
    }

    /**
     * Empty if another clock holds the lock. If locking itself fails, the clock runs unprotected:
     * a talk matters more than the lock.
     */
    static Optional<InstanceLock> tryAcquire(Path file) {
        FileChannel channel = null;
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            channel = FileChannel.open(file, CREATE, WRITE);
            if (channel.tryLock() != null) {
                return Optional.of(new InstanceLock(channel));
            }
        } catch (OverlappingFileLockException e) {
            // Held within this process: the same as held by another.
        } catch (IOException e) {
            System.getLogger(InstanceLock.class.getName()).log(Level.WARNING,
                    "Cannot lock " + file + "; a second clock would not be refused", e);
            close(channel);
            return Optional.of(new InstanceLock(null));
        }
        close(channel);
        return Optional.empty();
    }

    @Override
    public void close() {
        close(channel);
    }

    private static void close(FileChannel channel) {
        if (channel == null) {
            return;
        }
        try {
            channel.close();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
