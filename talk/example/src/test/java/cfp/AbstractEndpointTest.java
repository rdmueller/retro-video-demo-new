package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AbstractEndpointTest {
    private static final Instant NOW = Instant.parse("2027-01-01T00:00:00Z");

    @Mock Tokens tokens;
    @Mock ChangeAbstract useCase;
    HttpServer server;
    Instant receivedAt;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", new AbstractEndpoint(tokens, at -> {
            receivedAt = at;
            return useCase;
        }, Clock.fixed(NOW, ZoneOffset.UTC)));
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private HttpResponse<String> send(String method, String path, byte[] body) throws Exception {
        var uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + path);
        var request = HttpRequest.newBuilder(uri).header("Authorization", "Bearer x")
                .method(method, HttpRequest.BodyPublishers.ofByteArray(body)).build();
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }

    private HttpResponse<String> put(String text) throws Exception {
        return send("PUT", "/talks/t1/abstract", text.getBytes(UTF_8));
    }

    private void givenAda() {
        when(tokens.speakerFor("Bearer x")).thenReturn(Optional.of("ada"));
    }

    @ParameterizedTest
    @CsvSource({"SAVED,200", "UNCHANGED,200", "REQUEST_RECEIVED,202", "REFUSED_NOT_THE_SPEAKER,403",
            "REFUSED_TALK_STATE,409", "REFUSED_TEXT,422"})
    @DisplayName("BR-1, BR-2, BR-3, BR-4, BR-6, BR-10 each outcome has its status")
    void statuses(Outcome outcome, int status) throws Exception {
        givenAda();
        when(useCase.change("t1", "ada", "Neü\n")).thenReturn(outcome);
        assertEquals(status, put("Neü\n").statusCode());
    }

    @Test
    @DisplayName("BR-5 the time of receipt is handed to the use case")
    void timeOfReceipt() throws Exception {
        givenAda();
        when(useCase.change("t1", "ada", "New")).thenReturn(Outcome.SAVED);
        put("New");
        assertEquals(NOW, receivedAt);
    }

    @Test
    @DisplayName("BR-1 an unknown talk is answered like another speaker's talk")
    void unknownTalk() throws Exception {
        givenAda();
        when(useCase.change("t1", "ada", "New"))
                .thenThrow(new UnknownTalkException("t1"))
                .thenReturn(Outcome.REFUSED_NOT_THE_SPEAKER);
        var unknown = put("New");
        var other = put("New");
        assertEquals(403, unknown.statusCode());
        assertEquals(other.body(), unknown.body());
    }

    @Test
    @DisplayName("BR-12 without a valid token the use case is not called")
    void noToken() throws Exception {
        when(tokens.speakerFor("Bearer x")).thenReturn(Optional.empty());
        var response = put("New");
        assertEquals(401, response.statusCode());
        assertEquals("Bearer", response.headers().firstValue("WWW-Authenticate").orElseThrow());
        verifyNoInteractions(useCase);
    }

    @Test
    @DisplayName("BR-3 a huge body reaches the use case cut off, still too long")
    void hugeBody() throws Exception {
        givenAda();
        when(useCase.change(eq("t1"), eq("ada"), argThat(t -> t.codePointCount(0, t.length()) > 2000
                && t.length() <= 8001))).thenReturn(Outcome.REFUSED_TEXT);
        assertEquals(422, put("😀".repeat(3000)).statusCode());
    }

    @Test
    @DisplayName("BR-3 a body that is not UTF-8 is rejected")
    void notUtf8() throws Exception {
        givenAda();
        assertEquals(400, send("PUT", "/talks/t1/abstract", new byte[] {(byte) 0xff}).statusCode());
        verifyNoInteractions(useCase);
    }

    @ParameterizedTest
    @CsvSource({"GET,/talks/t1/abstract,405", "PUT,/talks/t1,404", "PUT,/talks/t1/abstract/x,404"})
    @DisplayName("BR-6 only PUT on the abstract of a talk changes anything")
    void otherRequests(String method, String path, int status) throws Exception {
        assertEquals(status, send(method, path, new byte[0]).statusCode());
        verifyNoInteractions(useCase);
    }

    @Test
    @DisplayName("BR-7 a failing store is reported without details")
    void failure() throws Exception {
        givenAda();
        when(useCase.change("t1", "ada", "New")).thenThrow(new IllegalStateException("/secret/path"));
        var response = put("New");
        assertEquals(500, response.statusCode());
        assertFalse(response.body().contains("secret"));
    }

    /** A clock that the test moves, and that tells when it was read. */
    private static class MovingClock extends Clock {
        volatile Instant now = NOW;
        final Semaphore reads = new Semaphore(0);

        @Override
        public Instant instant() {
            Instant read = now;
            reads.release();
            return read;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }

    private void restart(Clock clock, Consumer<Instant> onReceipt) throws Exception {
        server.stop(0);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", new AbstractEndpoint(tokens, at -> {
            onReceipt.accept(at);
            return useCase;
        }, clock));
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
    }

    @Test
    @DisplayName("BR-5 a change is received when its whole text has arrived")
    void receivedWithWholeText() throws Exception {
        var clock = new MovingClock();
        var authenticated = new CountDownLatch(1);
        when(tokens.speakerFor("Bearer x")).thenAnswer(call -> {
            authenticated.countDown();
            return Optional.of("ada");
        });
        when(useCase.change("t1", "ada", "New")).thenReturn(Outcome.SAVED);
        var received = new CompletableFuture<Instant>();
        restart(clock, received::complete);
        try (var socket = new Socket("127.0.0.1", server.getAddress().getPort())) {
            var out = socket.getOutputStream();
            out.write(("PUT /talks/t1/abstract HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer x\r\n"
                    + "Content-Length: 3\r\n\r\nN").getBytes(UTF_8));
            out.flush();
            assertTrue(authenticated.await(5, TimeUnit.SECONDS));
            Thread.sleep(200); // lets a too early reading of the clock happen
            clock.now = NOW.plusSeconds(60);
            out.write("ew".getBytes(UTF_8));
            out.flush();
            assertEquals(NOW.plusSeconds(60), received.get(5, TimeUnit.SECONDS));
        }
    }

    @Test
    @DisplayName("BR-5 waiting for other changes does not count")
    void waitingDoesNotCount() throws Exception {
        var clock = new MovingClock();
        givenAda();
        var firstIsIn = new CountDownLatch(1);
        var releaseFirst = new CountDownLatch(1);
        when(useCase.change("t1", "ada", "First")).thenAnswer(call -> {
            firstIsIn.countDown();
            releaseFirst.await();
            return Outcome.SAVED;
        });
        when(useCase.change("t1", "ada", "Second")).thenReturn(Outcome.SAVED);
        var received = new CopyOnWriteArrayList<Instant>();
        restart(clock, received::add);
        try (var clients = Executors.newFixedThreadPool(2)) {
            var first = clients.submit(() -> put("First"));
            try {
                assertTrue(firstIsIn.await(5, TimeUnit.SECONDS));
                clock.reads.drainPermits();
                var second = clients.submit(() -> put("Second"));
                assertTrue(clock.reads.tryAcquire(5, TimeUnit.SECONDS), "not read while waiting");
                clock.now = NOW.plusSeconds(60);
                releaseFirst.countDown();
                second.get();
                first.get();
            } finally {
                releaseFirst.countDown();
            }
        }
        assertEquals(List.of(NOW, NOW), received);
    }

    private List<String> logged(Callable<?> action) throws Exception {
        var messages = new CopyOnWriteArrayList<String>();
        var logger = Logger.getLogger(AbstractEndpoint.class.getName());
        var handler = new Handler() {
            @Override
            public void publish(LogRecord record) {
                messages.add(record.getMessage());
            }

            @Override
            public void flush() {}

            @Override
            public void close() {}
        };
        logger.addHandler(handler);
        try {
            action.call();
        } finally {
            logger.removeHandler(handler);
        }
        return messages;
    }

    @Test
    @DisplayName("BR-14 a request without a valid token is logged, without the token")
    void logsMissingToken() throws Exception {
        when(tokens.speakerFor("Bearer x")).thenReturn(Optional.empty());
        var messages = logged(() -> send("PUT", "/talks/t%0Aforged/abstract", new byte[0]));
        assertEquals(List.of("Refused with 401: /talks/t%0Aforged/abstract"), messages);
    }

    @Test
    @DisplayName("BR-14 a refused talk is logged with the speaker")
    void logsForeignTalk() throws Exception {
        givenAda();
        when(useCase.change("t1", "ada", "New")).thenReturn(Outcome.REFUSED_NOT_THE_SPEAKER);
        var messages = logged(() -> put("New"));
        assertEquals(List.of("Refused with 403: /talks/t1/abstract for speaker ada"), messages);
    }
}
