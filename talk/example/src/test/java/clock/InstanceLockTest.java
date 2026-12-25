package clock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class InstanceLockTest {
    @TempDir Path dir;

    private Path file() {
        return dir.resolve("data/clock.lock");
    }

    @Test
    @DisplayName("BR-22 while one clock holds the lock, another gets none")
    void br22_second() {
        try (InstanceLock first = InstanceLock.tryAcquire(file()).orElseThrow()) {
            assertEquals(Optional.empty(), InstanceLock.tryAcquire(file()));
        }
    }

    @Test
    @DisplayName("BR-22 the lock is free again once its holder is gone, even if the file remains")
    void br22_again() {
        InstanceLock.tryAcquire(file()).orElseThrow().close();
        assertTrue(Files.exists(file()));
        InstanceLock.tryAcquire(file()).orElseThrow().close();
    }

    @Test
    @DisplayName("BR-22 the clock still runs if the lock cannot be taken at all")
    void br22_noLockPossible() throws IOException {
        Files.writeString(dir.resolve("data"), "a file where the directory should be");
        try (CapturedLog log = new CapturedLog(InstanceLock.class)) {
            assertTrue(InstanceLock.tryAcquire(file()).isPresent());
            assertEquals(1, log.messages().size());
        }
    }

    @Test
    @DisplayName("BR-22 a second launch quits and leaves the saved start alone")
    void br22_secondLaunch() throws IOException, InterruptedException {
        Path start = dir.resolve("data/start.txt");
        Path output = dir.resolve("output.txt");
        try (InstanceLock running = InstanceLock.tryAcquire(file()).orElseThrow()) {
            // The future start would be deleted by a launch that got past the lock.
            Files.writeString(start, "2999-01-01T00:00:00Z");
            Process second = new ProcessBuilder(
                    Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                    "-Djava.awt.headless=true",
                    "-cp", System.getProperty("java.class.path"), "clock.Main")
                    .directory(dir.toFile())
                    .redirectErrorStream(true)
                    .redirectOutput(output.toFile())
                    .start();
            boolean ended = second.waitFor(30, TimeUnit.SECONDS);
            second.destroyForcibly();
            assertTrue(ended, "the second clock kept running");
            assertEquals(1, second.exitValue(), Files.readString(output));
            assertTrue(Files.readString(output).contains("already running"));
            assertFalse(Files.notExists(start));
        }
    }
}
