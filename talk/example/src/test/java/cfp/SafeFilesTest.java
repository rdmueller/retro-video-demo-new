package cfp;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class SafeFilesTest {
    @TempDir Path dir;

    @Test
    @DisplayName("BR-8, BR-10 a file in place counts as written, even if the directory sync fails")
    void directorySyncFails() throws IOException {
        Path file = dir.resolve("1.properties");
        SafeFiles.write(file, "text", directory -> {
            throw new IOException("sync");
        });
        assertEquals("text", Files.readString(file));
    }
}
