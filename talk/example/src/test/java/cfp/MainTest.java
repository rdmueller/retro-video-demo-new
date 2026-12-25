package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.net.Socket;
import java.net.SocketException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** UC-1 end to end over HTTP, with real files. */
class MainTest {
    @TempDir Path dir;

    private int put(int port, String text) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/talks/t1/abstract"))
                .header("Authorization", "Bearer secret")
                .PUT(HttpRequest.BodyPublishers.ofString(text)).build();
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        }
    }

    private Path data(String deadline) throws IOException {
        Path data = Files.createTempDirectory(dir, "data");
        Files.writeString(data.resolve("conference.properties"),
                "deadline=" + deadline + "\ncommitteeAddress=pc@example.org\n");
        Files.writeString(data.resolve("tokens.properties"),
                "ada=2bb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b\n");
        Files.createDirectory(data.resolve("talks"));
        FileTalksTest.writeTalk(data.resolve("talks"), "t1", "SUBMITTED");
        return data;
    }

    @Test
    @DisplayName("BR-5, BR-6 an on-time change is saved")
    void onTime() throws Exception {
        Path data = data("2999-01-01T00:00:00Z");
        var server = Main.start(data, dir.resolve("outbox"), 0);
        try {
            assertEquals(200, put(server.getAddress().getPort(), "New"));
        } finally {
            server.stop(0);
        }
        assertEquals("New", new FileTalks(data.resolve("talks")).find("t1").orElseThrow().abstractText());
        assertEquals(0, dir.resolve("outbox").toFile().list().length);
    }

    @Test
    @DisplayName("BR-7, BR-8, BR-11 a late change is stored, mailed and unmarked")
    void late() throws Exception {
        Path data = data("2000-01-01T00:00:00+01:00[Europe/Berlin]");
        var server = Main.start(data, dir.resolve("outbox"), 0);
        try {
            assertEquals(202, put(server.getAddress().getPort(), "New"));
            assertEquals(202, put(server.getAddress().getPort(), "New"));
        } finally {
            server.stop(0);
        }
        var talks = new FileTalks(data.resolve("talks"));
        assertEquals("Old", talks.find("t1").orElseThrow().abstractText());
        assertFalse(new FileChangeRequests(data.resolve("requests"), talks).read(1).notNotified());
        assertEquals(1, dir.resolve("outbox").toFile().list().length);
    }

    @Test
    @DisplayName("BR-15 a client that does not finish its request is cut off after 10 seconds")
    void slowRequest() throws Exception {
        // A process of its own: the JDK reads the limit only once, and other tests start servers too.
        var process = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-cp", System.getProperty("java.class.path"), "cfp.Main",
                data("2999-01-01T00:00:00Z").toString(), dir.resolve("outbox").toString(), "0")
                .redirectError(ProcessBuilder.Redirect.DISCARD).start();
        try (var output = process.inputReader()) {
            String line = output.readLine();
            while (!line.startsWith("Listening on ")) {
                line = output.readLine();
            }
            int port = URI.create(line.substring("Listening on ".length())).getPort();
            try (var socket = new Socket("127.0.0.1", port)) {
                socket.setSoTimeout(20_000);
                long start = System.nanoTime();
                socket.getOutputStream().write(("PUT /talks/t1/abstract HTTP/1.1\r\nHost: x\r\n"
                        + "Authorization: Bearer secret\r\nContent-Length: 3\r\n\r\nN").getBytes(UTF_8));
                int read;
                try {
                    read = socket.getInputStream().read();
                } catch (SocketException reset) {
                    read = -1;
                }
                assertEquals(-1, read);
                assertTrue(Duration.ofNanos(System.nanoTime() - start).toSeconds() >= 9);
            }
        } finally {
            process.destroyForcibly();
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "committeeAdress=pc@example.org", "committeeAddress=",
            "committeeAddress=pc.example.org", "committeeAddress=pc@example.org, x@example.org"})
    @DisplayName("BR-13 the server does not start without a committee address")
    void noCommitteeAddress(String line) throws Exception {
        Path data = data("2999-01-01T00:00:00Z");
        Files.writeString(data.resolve("conference.properties"),
                "deadline=2999-01-01T00:00:00Z\n" + line + "\n");
        assertThrows(IllegalArgumentException.class,
                () -> Main.start(data, dir.resolve("outbox"), 0).stop(0));
    }

    @Test
    @DisplayName("BR-13 the server does not start with a malformed token hash")
    void malformedTokenHash() throws Exception {
        Path data = data("2999-01-01T00:00:00Z");
        Files.writeString(data.resolve("tokens.properties"), "ada=nonsense\n");
        assertThrows(IllegalArgumentException.class,
                () -> Main.start(data, dir.resolve("outbox"), 0).stop(0));
    }
}
