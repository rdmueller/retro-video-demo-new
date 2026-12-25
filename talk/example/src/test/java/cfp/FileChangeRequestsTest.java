package cfp;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.nio.file.Path;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.BrokenBarrierException;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FileChangeRequestsTest {
    private static final Instant AT = Instant.parse("2027-02-01T10:00:00.123456789Z");

    @TempDir Path dir;
    @Mock Talks talks;
    FileChangeRequests requests;

    @BeforeEach
    void setUp() {
        requests = new FileChangeRequests(dir, talks);
    }

    private void givenTalk(String id, TalkState state) {
        when(talks.find(id)).thenReturn(
                Optional.of(new Talk(id, new Speaker("ada", "Ada"), "Title", "Old", state)));
    }

    private static ChangeRequests.Addition stored(long id) {
        return new ChangeRequests.Stored(id, Optional.empty());
    }

    private void givenTalkSaved(String text, Instant savedAt) {
        when(talks.find("t1")).thenReturn(Optional.of(new Talk("t1", new Speaker("ada", "Ada"), "Title",
                text, TalkState.SUBMITTED, Optional.of(savedAt))));
    }

    @Test
    @DisplayName("BR-4, BR-7 a repeated request is new if the abstract was saved since")
    void repeatedAfterSave() {
        givenTalk("t1", TalkState.SUBMITTED);
        add("t1", "A");
        givenTalkSaved("B", AT.plusSeconds(1));
        assertEquals(stored(2), add("t1", "A"));
    }

    @Test
    @DisplayName("BR-4 a save before the latest request does not make its repetition new")
    void repeatedAfterEarlierSave() {
        givenTalkSaved("B", AT.minusSeconds(1));
        add("t1", "A");
        assertEquals(new ChangeRequests.SameAsLatest(), add("t1", "A"));
    }

    private ChangeRequests.Addition add(String talkId, String text) {
        return requests.addNotNotified(new ChangeRequest(talkId, text, AT));
    }

    @Test
    @DisplayName("BR-7 a request is stored with its time and marked as not notified")
    void stores() {
        givenTalk("t1", TalkState.SUBMITTED);
        assertEquals(stored(1), add("t1", "New\nline"));
        assertEquals(new FileChangeRequests.Entry(new ChangeRequest("t1", "New\nline", AT), true),
                new FileChangeRequests(dir, talks).read(1));
    }

    @Test
    @DisplayName("BR-11 clearing the mark keeps the request")
    void clears() {
        givenTalk("t1", TalkState.SUBMITTED);
        add("t1", "New");
        requests.clearNotNotified(1);
        assertEquals(new FileChangeRequests.Entry(new ChangeRequest("t1", "New", AT), false),
                requests.read(1));
    }

    @Test
    @DisplayName("BR-4 only the latest request of the same talk counts as a repetition")
    void latestOfTalk() {
        givenTalk("t1", TalkState.SUBMITTED);
        givenTalk("t2", TalkState.ACCEPTED);
        add("t1", "A");
        add("t2", "B");
        assertEquals(new ChangeRequests.SameAsLatest(), add("t1", "A"));
        assertEquals(stored(3), add("t1", "B"));
        assertEquals(stored(4), add("t1", "A"));
    }

    @Test
    @DisplayName("BR-4 the latest request is found by number, also from ten on")
    void numericOrder() {
        givenTalk("t1", TalkState.SUBMITTED);
        for (int i = 1; i <= 10; i++) {
            add("t1", "v" + i);
        }
        assertEquals(new ChangeRequests.SameAsLatest(), add("t1", "v10"));
    }

    @Test
    @DisplayName("BR-2 nothing is stored if the talk is no longer changeable")
    void notChangeable() {
        givenTalk("t1", TalkState.WITHDRAWN);
        assertEquals(new ChangeRequests.TalkNotChangeable(), add("t1", "New"));
        assertEquals(0, dir.toFile().list().length);
    }

    @Test
    @DisplayName("BR-4 the current abstract is nothing to change while there is no request")
    void currentAbstractWithoutRequest() {
        givenTalk("t1", TalkState.SUBMITTED);
        assertEquals(new ChangeRequests.NothingToChange(), add("t1", "Old"));
        assertEquals(0, dir.toFile().list().length);
    }

    @Test
    @DisplayName("BR-7 the current abstract is stored if it takes back a request")
    void takesBack() {
        givenTalk("t1", TalkState.SUBMITTED);
        add("t1", "New");
        assertEquals(new ChangeRequests.Stored(2, Optional.of("New")), add("t1", "Old"));
        assertEquals(new ChangeRequests.SameAsLatest(), add("t1", "Old"));
    }

    @Test
    @DisplayName("BR-4 concurrent repetitions store one request")
    void concurrentRepetitions() throws Exception {
        var bothInside = new CyclicBarrier(2);
        when(talks.find("t1")).thenAnswer(call -> {
            try {
                bothInside.await(500, TimeUnit.MILLISECONDS); // only trips if the check is not atomic
            } catch (TimeoutException | BrokenBarrierException expected) {
                // the other call is kept out
            }
            return Optional.of(new Talk("t1", new Speaker("ada", "Ada"), "Title", "Old", TalkState.SUBMITTED));
        });
        try (var threads = Executors.newFixedThreadPool(2)) {
            var first = threads.submit(() -> add("t1", "New"));
            var second = threads.submit(() -> add("t1", "New"));
            assertEquals(Set.of(stored(1), new ChangeRequests.SameAsLatest()),
                    Set.of(first.get(), second.get()));
        }
    }

    @Test
    @DisplayName("BR-2 the talk cannot change between the check and the write of a request")
    void stateLockedUntilWritten() throws Exception {
        var requestsSeenByOtherWriter = new AtomicInteger(-1);
        var otherWriter = new Thread(() -> {
            synchronized (talks) {
                requestsSeenByOtherWriter.set(dir.toFile().list().length);
            }
        });
        when(talks.find("t1")).thenAnswer(call -> {
            otherWriter.start();
            otherWriter.join(500);
            return Optional.of(new Talk("t1", new Speaker("ada", "Ada"), "Title", "Old", TalkState.SUBMITTED));
        });
        add("t1", "New");
        otherWriter.join();
        assertEquals(1, requestsSeenByOtherWriter.get());
    }
}
