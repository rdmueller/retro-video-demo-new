package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class OutboxMailerTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2027-02-01T10:00:00Z"), ZoneOffset.UTC);
    private static final Duration LIMIT = Duration.ofSeconds(10);

    @TempDir Path dir;

    private String onlyMail() throws IOException {
        try (var files = Files.list(dir)) {
            var all = files.toList();
            assertEquals(1, all.size());
            assertTrue(all.get(0).toString().endsWith(".eml"));
            return Files.readString(all.get(0));
        }
    }

    private static String body(String mail) {
        return new String(Base64.getMimeDecoder().decode(mail.split("\r\n\r\n", 2)[1]), UTF_8);
    }

    @Test
    @DisplayName("BR-8 the mail has the address, title, speaker, old and new abstract")
    void writesMail() throws IOException {
        new OutboxMailer(dir, CLOCK).send("pc@example.org", "Title", "Ada", "Old", "New 😀", LIMIT);
        String mail = onlyMail();
        assertTrue(mail.contains("To: pc@example.org\r\n"));
        assertTrue(mail.contains("Date: Mon, 1 Feb 2027 10:00:00 GMT\r\n"));
        String body = body(mail);
        for (String part : new String[] {"Title", "Ada", "> Old", "> New 😀"}) {
            assertTrue(body.contains(part), part);
        }
    }

    @Test
    @DisplayName("BR-8 untrusted text cannot add headers or fake parts of the body")
    void noInjection() throws IOException {
        new OutboxMailer(dir, CLOCK).send("pc@example.org", "T\r\nBcc: evil@example.org " + "ü".repeat(100),
                "Ada\nNew abstract:", "Old", "x\r\nSpeaker: Bob\rmore", LIMIT);
        String mail = onlyMail();
        String headers = mail.split("\r\n\r\n", 2)[0];
        assertTrue(headers.lines().noneMatch(line -> line.startsWith("Bcc:")));
        assertTrue(headers.lines().allMatch(line -> line.length() <= 78));
        String body = body(mail);
        assertTrue(body.contains("Speaker: Ada New abstract:"));
        assertTrue(body.contains("> x\r\n> Speaker: Bob\r\n> more"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"\n", "\r\n", "\r", "\u000B", "\f", "\u0085", "\u2028", "\u2029"})
    @DisplayName("BR-8 every kind of line break in an abstract is quoted")
    void quotesEveryLineBreak(String lineBreak) throws IOException {
        new OutboxMailer(dir, CLOCK).send("pc@example.org", "T", "Ada",
                "Old" + lineBreak + "New abstract:", "New", LIMIT);
        assertTrue(body(onlyMail()).contains("> Old\r\n> New abstract:\r\n"));
    }

    @Test
    @DisplayName("BR-8 a withdrawal says so and quotes the withdrawn request")
    void writesWithdrawal() throws IOException {
        new OutboxMailer(dir, CLOCK).sendWithdrawal("pc@example.org", "Title", "Ada", "New\nSpeaker: Bob", LIMIT);
        String body = body(onlyMail());
        assertTrue(body.contains("withdraws the earlier change request"));
        assertTrue(body.contains("Talk: Title\r\nSpeaker: Ada\r\n"));
        assertTrue(body.contains("Withdrawn request:\r\n> New\r\n> Speaker: Bob\r\n"));
    }

    @Test
    @DisplayName("BR-8 line breaks at the end of an abstract are quoted")
    void quotesTrailingLineBreaks() throws IOException {
        new OutboxMailer(dir, CLOCK).send("pc@example.org", "T", "Ada", "Text", "Text\n\n", LIMIT);
        assertTrue(body(onlyMail()).endsWith("New abstract:\r\n> Text\r\n> \r\n> \r\n"));
    }

    @Test
    @DisplayName("BR-9 a mail that cannot be written is a failure")
    void unwritable() throws IOException {
        Path file = Files.writeString(dir.resolve("file"), "");
        var mailer = new OutboxMailer(file, CLOCK);
        assertThrows(RuntimeException.class,
                () -> mailer.send("pc@example.org", "T", "Ada", "Old", "New", LIMIT));
    }

    @Test
    @DisplayName("BR-9 a hanging outbox is given up after the time limit")
    void hangs() {
        var mailer = new OutboxMailer(dir, CLOCK, (file, text) -> {
            try {
                Thread.sleep(Duration.ofMinutes(1));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        assertTimeoutPreemptively(Duration.ofSeconds(5), () -> assertThrows(RuntimeException.class,
                () -> mailer.send("pc@example.org", "T", "Ada", "Old", "New", Duration.ofMillis(100))));
    }
}
