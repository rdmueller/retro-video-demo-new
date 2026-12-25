package clock;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.AccessDeniedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class FileStartStoreTest {
    private static final Instant T0 = Instant.parse("2026-03-01T10:00:00.123Z");

    @TempDir Path dir;

    private Path file() {
        return dir.resolve("data/start.txt");
    }

    private FileStartStore store() {
        return new FileStartStore(file());
    }

    @Test
    @DisplayName("BR-2 the start is saved as a UTC timestamp, creating the directory")
    void br2_save() throws IOException {
        store().save(T0);
        assertEquals("2026-03-01T10:00:00.123Z", Files.readString(file()));
    }

    @Test
    @DisplayName("BR-11 a saved start is read back by a new process")
    void br11_load() {
        store().save(T0);
        assertEquals(Optional.of(T0), store().load());
    }

    @Test
    @DisplayName("BR-1 there is no saved start before the first save")
    void br1_nothingSaved() {
        assertEquals(Optional.empty(), store().load());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "yesterday", "2026-03-01T10:0"})
    @DisplayName("BR-12 garbage is unreadable")
    void br12_garbage(String content) throws IOException {
        Files.createDirectories(file().getParent());
        Files.writeString(file(), content);
        assertEquals(Optional.empty(), store().load());
    }

    @Test
    @DisplayName("BR-12 an oversized file is unreadable")
    void br12_oversized() throws IOException {
        Files.createDirectories(file().getParent());
        Files.writeString(file(), T0 + " ".repeat(10_000));
        assertEquals(Optional.empty(), store().load());
    }

    @Test
    @DisplayName("BR-12 a directory in place of the file is unreadable")
    void br12_directory() throws IOException {
        Files.createDirectories(file());
        assertEquals(Optional.empty(), store().load());
    }

    @Test
    @DisplayName("BR-9 delete removes the start and tolerates its absence")
    void br9_delete() {
        store().save(T0);
        store().delete();
        store().delete();
        assertFalse(Files.exists(file()));
    }

    private final FileStartStore.DirectorySync sync = mock(FileStartStore.DirectorySync.class);

    private FileStartStore syncedStore() {
        return new FileStartStore(file(), sync);
    }

    @Test
    @DisplayName("BR-2 the new directory and its parent are both forced to disk")
    void br2_forcesDirectoryAndParent() throws IOException {
        syncedStore().save(T0);
        verify(sync).force(file().getParent());
        verify(sync).force(dir);
    }

    @Test
    @DisplayName("BR-13 a directory that cannot be forced to disk is reported")
    void br13_forceFails() throws IOException {
        doThrow(new IOException("I/O error")).when(sync).force(any());
        assertThrows(UncheckedIOException.class, () -> syncedStore().save(T0));
    }

    @Test
    @DisplayName("BR-17 a deletion that cannot be forced to disk is reported")
    void br17_forceFails() throws IOException {
        store().save(T0);
        doThrow(new IOException("I/O error")).when(sync).force(any());
        assertThrows(UncheckedIOException.class, () -> syncedStore().delete());
    }

    @Test
    @DisplayName("BR-13 forcing a real directory succeeds, and its errors are not swallowed")
    void br13_realForce() {
        assertDoesNotThrow(() -> FileStartStore.forceDirectory(dir));
        assertThrows(IOException.class,
                () -> FileStartStore.forceDirectory(dir.resolve("missing")));
    }

    private static final FileStartStore.Opener DENIED = directory -> {
        throw new AccessDeniedException(directory.toString());
    };

    @Test
    @DisplayName("BR-13 Windows refuses to open directories, which is accepted")
    void br13_deniedOnWindows() {
        assertDoesNotThrow(() -> FileStartStore.forceDirectory(dir, true, DENIED));
    }

    @Test
    @DisplayName("BR-13 elsewhere a directory that denies access is reported")
    void br13_deniedElsewhere() {
        assertThrows(AccessDeniedException.class,
                () -> FileStartStore.forceDirectory(dir, false, DENIED));
    }

    @Test
    @DisplayName("BR-17 a repeated deletion keeps failing while it cannot be forced to disk")
    void br17_forceFailsAgain() throws IOException {
        store().save(T0);
        doThrow(new IOException("I/O error")).when(sync).force(any());
        FileStartStore store = syncedStore();
        assertThrows(UncheckedIOException.class, store::delete);
        assertThrows(UncheckedIOException.class, store::delete);
    }

    @Test
    @DisplayName("BR-9 there is nothing to force to disk before the directory exists")
    void br9_deleteWithoutDirectory() {
        syncedStore().delete();
        verifyNoInteractions(sync);
    }

    private List<String> logOfLoad() {
        try (CapturedLog log = new CapturedLog(FileStartStore.class)) {
            assertEquals(Optional.empty(), store().load());
            return log.messages();
        }
    }

    @ParameterizedTest(name = "BR-12 the log says why \"{0}\" is unreadable")
    @ValueSource(strings = {"", "yesterday"})
    void br12_garbageLogged(String content) throws IOException {
        Files.createDirectories(file().getParent());
        Files.writeString(file(), content);
        assertEquals(1, logOfLoad().size());
    }

    @Test
    @DisplayName("BR-12 an oversized file is logged")
    void br12_oversizedLogged() throws IOException {
        Files.createDirectories(file().getParent());
        Files.writeString(file(), T0 + " ".repeat(10_000));
        assertEquals(1, logOfLoad().size());
    }

    @Test
    @DisplayName("BR-12 a directory in place of the file is logged")
    void br12_directoryLogged() throws IOException {
        Files.createDirectories(file());
        assertEquals(1, logOfLoad().size());
    }

    @Test
    @DisplayName("BR-12 a missing start is normal and not logged")
    void br12_missingNotLogged() {
        assertEquals(List.of(), logOfLoad());
    }

    @Test
    @DisplayName("BR-13 a refused write is reported")
    void br13_refused() throws IOException {
        Files.writeString(dir.resolve("data"), "a file where the directory should be");
        assertThrows(UncheckedIOException.class, () -> store().save(T0));
    }
}
