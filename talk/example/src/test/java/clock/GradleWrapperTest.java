package clock;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class GradleWrapperTest {
    @Test
    @DisplayName("Build: the wrapper pins a Gradle version that runs on Java 21")
    void pinnedGradle() throws IOException {
        Properties wrapper = new Properties();
        try (Reader in = Files.newBufferedReader(
                Path.of("gradle", "wrapper", "gradle-wrapper.properties"))) {
            wrapper.load(in);
        }
        String url = wrapper.getProperty("distributionUrl", "");
        // Gradle 8.5 is the first that runs on Java 21.
        assertTrue(url.matches(".*/gradle-(8\\.([5-9]|[1-9]\\d)|9\\.\\d+)(\\.\\d+)?-bin\\.zip"), url);
    }
}
