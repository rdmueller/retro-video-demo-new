package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.BiConsumer;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Writes each mail as an .eml file. The outbox takes the place of the mail server (ADR 2). */
public class OutboxMailer implements CommitteeMailer {
    private static final Pattern LINE_BREAK = Pattern.compile("\\R");

    private final Path outbox;
    private final Clock clock;
    private final BiConsumer<Path, String> writer;

    public OutboxMailer(Path outbox, Clock clock) {
        this(outbox, clock, SafeFiles::write);
    }

    OutboxMailer(Path outbox, Clock clock, BiConsumer<Path, String> writer) {
        this.outbox = outbox;
        this.clock = clock;
        this.writer = writer;
    }

    @Override
    public void send(String address, String talkTitle, String speakerName, String oldAbstract,
                     String newAbstract, Duration timeLimit) {
        deliver(mail(address, "Late change", talkTitle,
                "A speaker asks for a change after the deadline.", speakerName,
                "Old abstract:\r\n" + quote(oldAbstract) + "\r\n\r\n"
                        + "New abstract:\r\n" + quote(newAbstract)), timeLimit);
    }

    @Override
    public void sendWithdrawal(String address, String talkTitle, String speakerName,
                               String withdrawnAbstract, Duration timeLimit) {
        deliver(mail(address, "Withdrawn change", talkTitle,
                "A speaker withdraws the earlier change request. The abstract stays as it is.",
                speakerName, "Withdrawn request:\r\n" + quote(withdrawnAbstract)), timeLimit);
    }

    private void deliver(String mail, Duration timeLimit) {
        Path file = outbox.resolve(UUID.randomUUID() + ".eml");
        var task = new FutureTask<Void>(() -> writer.accept(file, mail), null);
        Thread.ofVirtual().start(task);
        try {
            task.get(timeLimit.toNanos(), TimeUnit.NANOSECONDS);             // BR-9
        } catch (TimeoutException e) {
            task.cancel(true);
            throw new IllegalStateException("Mail not accepted within " + timeLimit, e);
        } catch (InterruptedException e) {
            task.cancel(true);
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while mailing", e);
        } catch (ExecutionException e) {
            throw new IllegalStateException("Mail could not be written", e.getCause());
        }
    }

    private String mail(String address, String subject, String title, String intro, String speaker,
                        String quoted) {
        String body = intro + "\r\n\r\n"
                + "Talk: " + oneLine(title) + "\r\n"
                + "Speaker: " + oneLine(speaker) + "\r\n\r\n"
                + quoted + "\r\n";
        return "From: cfp@localhost\r\n"
                + "To: " + oneLine(address) + "\r\n"
                + "Date: " + DateTimeFormatter.RFC_1123_DATE_TIME.format(
                        clock.instant().atZone(ZoneOffset.UTC)) + "\r\n"
                + "Subject: " + encodedWords(subject + ": " + oneLine(title)) + "\r\n"
                + "MIME-Version: 1.0\r\n"
                + "Content-Type: text/plain; charset=UTF-8\r\n"
                + "Content-Transfer-Encoding: base64\r\n\r\n"
                + Base64.getMimeEncoder().encodeToString(body.getBytes(UTF_8)) + "\r\n";
    }

    private static String oneLine(String text) {
        return text.replaceAll("[\\p{Cc}\\x{2028}\\x{2029}]+", " ");
    }

    /** Marks every line, so that an abstract cannot pose as another part of the mail. */
    private static String quote(String text) {
        // \R also splits at U+0085, U+2028 and U+2029, which some mail clients break at.
        // The limit of -1 keeps the empty lines at the end: a change of those must show.
        return Arrays.stream(LINE_BREAK.split(text, -1)).map(line -> "> " + line)
                .collect(Collectors.joining("\r\n"));
    }

    /** RFC 2047: any text is safe in a header, folded into short words. */
    private static String encodedWords(String text) {
        var words = new ArrayList<String>();
        var chunk = new StringBuilder();
        text.codePoints().forEach(codePoint -> {
            String character = Character.toString(codePoint);
            if ((chunk + character).getBytes(UTF_8).length > 39) {
                words.add(word(chunk.toString()));
                chunk.setLength(0);
            }
            chunk.append(character);
        });
        words.add(word(chunk.toString()));
        return String.join("\r\n ", words);
    }

    private static String word(String chunk) {
        return "=?UTF-8?B?" + Base64.getEncoder().encodeToString(chunk.getBytes(UTF_8)) + "?=";
    }
}
