package clock;

import static org.junit.jupiter.api.Assertions.assertFalse;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SilenceTest {

    @Test
    @DisplayName("BR-16 no source uses a sound API")
    void br16_noSound() throws IOException {
        List<Path> sources;
        try (Stream<Path> files = Files.walk(Path.of("src/main/java"))) {
            sources = files.filter(path -> path.toString().endsWith(".java")).toList();
        }
        assertFalse(sources.isEmpty());
        for (Path source : sources) {
            String code = Files.readString(source);
            for (String api : List.of("beep", "javax.sound", "AudioClip", "JOptionPane")) {
                assertFalse(code.contains(api), source + " uses " + api);
            }
        }
    }
}
