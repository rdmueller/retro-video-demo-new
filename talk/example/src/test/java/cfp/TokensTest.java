package cfp;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class TokensTest {
    // SHA-256 of "secret"
    private final Tokens tokens = new Tokens(
            Map.of("ada", "2bb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b"));

    @Test
    @DisplayName("BR-12 a known token names its speaker")
    void known() {
        assertEquals(Optional.of("ada"), tokens.speakerFor("Bearer secret"));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "secret", "Bearer ", "Bearer wrong", "Basic secret",
            "Bearer 2bb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b"})
    @DisplayName("BR-12 anything else names nobody")
    void unknown(String header) {
        assertEquals(Optional.empty(), tokens.speakerFor(header));
    }

    @ParameterizedTest
    @ValueSource(strings = {"bearer secret", "BEARER secret"})
    @DisplayName("BR-12 the scheme name is not case-sensitive")
    void schemeCase(String header) {
        assertEquals(Optional.of("ada"), tokens.speakerFor(header));
    }

    @Test
    @DisplayName("BR-13 two speakers with the same token hash are refused, naming both")
    void sharedHash() {
        String hash = "2bb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b";
        var failure = assertThrows(IllegalArgumentException.class,
                () -> new Tokens(Map.of("ada", hash, "bob", hash.toUpperCase())));
        assertTrue(failure.getMessage().contains("ada"));
        assertTrue(failure.getMessage().contains("bob"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "abc", "not-a-hash", "2bb80d53",
            "zzb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b"})
    @DisplayName("BR-13 a malformed token hash is refused at once, naming the speaker")
    void malformedHash(String hash) {
        var failure = assertThrows(IllegalArgumentException.class, () -> new Tokens(Map.of("bob", hash)));
        assertTrue(failure.getMessage().contains("bob"));
    }
}
