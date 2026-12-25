package cfp;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class FileTalksTest {
    private static final Instant SAVED_AT = Instant.parse("2027-01-01T10:00:00.123456789Z");

    @TempDir Path dir;
    FileTalks talks;

    @BeforeEach
    void setUp() {
        talks = new FileTalks(dir);
    }

    static void writeTalk(Path dir, String id, String state) throws IOException {
        Files.writeString(dir.resolve(id + ".properties"),
                "speakerId=ada\nspeakerName=Ada\ntitle=Title\nabstract=Old\nstate=" + state + "\n");
    }

    @Test
    @DisplayName("BR-6 a saved abstract survives a restart unaltered, other fields stay")
    void savesAbstract() throws IOException {
        writeTalk(dir, "t1", "ACCEPTED");
        String text = " Zeile 1\r\nZeile 2\n\tkey=value # ! : \\ 😀 \u0000 ";
        assertTrue(talks.saveAbstractIfChangeable("t1", text, SAVED_AT));
        assertEquals(new Talk("t1", new Speaker("ada", "Ada"), "Title", text, TalkState.ACCEPTED,
                        Optional.of(SAVED_AT)),
                new FileTalks(dir).find("t1").orElseThrow());
    }

    @ParameterizedTest
    @ValueSource(strings = {"REJECTED", "WITHDRAWN"})
    @DisplayName("BR-2 the store refuses to save if the talk is not changeable")
    void refusesToSave(String state) throws IOException {
        writeTalk(dir, "t1", state);
        assertFalse(talks.saveAbstractIfChangeable("t1", "New", SAVED_AT));
        assertEquals("Old", talks.find("t1").orElseThrow().abstractText());
    }

    @Test
    @DisplayName("BR-2 the talk cannot change between the check and the save")
    void lockedUntilSaved() throws Exception {
        writeTalk(dir, "t1", "SUBMITTED");
        var seenByOtherWriter = new AtomicReference<String>();
        var otherWriter = new AtomicReference<Thread>();
        var observed = new FileTalks(dir) {
            @Override
            public Optional<Talk> find(String talkId) {
                var found = super.find(talkId);
                if (otherWriter.get() == null) {
                    FileTalks store = this;
                    otherWriter.set(new Thread(() -> {
                        synchronized (store) {
                            seenByOtherWriter.set(talks.find("t1").orElseThrow().abstractText());
                        }
                    }));
                    otherWriter.get().start();
                    try {
                        otherWriter.get().join(500);
                    } catch (InterruptedException e) {
                        throw new AssertionError(e);
                    }
                }
                return found;
            }
        };
        observed.saveAbstractIfChangeable("t1", "New", SAVED_AT);
        otherWriter.get().join();
        assertEquals("New", seenByOtherWriter.get());
    }

    @ParameterizedTest
    @ValueSource(strings = {"nope", "../secret", "a/b", "", "."})
    @DisplayName("BR-1 an unknown or unsafe talk id finds nothing")
    void unknownId(String id) throws IOException {
        Path talkDir = Files.createDirectory(dir.resolve("talks"));
        writeTalk(dir, "secret", "SUBMITTED");
        assertTrue(new FileTalks(talkDir).find(id).isEmpty());
    }
}
