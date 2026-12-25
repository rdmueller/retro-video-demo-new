package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.lang.System.Logger.Level;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import java.util.regex.Pattern;

/** {@code PUT /talks/{id}/abstract}, the web layer of UC-1. */
public class AbstractEndpoint implements HttpHandler {
    private static final Pattern PATH = Pattern.compile("/talks/([^/]+)/abstract");
    /** 2,000 code points take at most 8,000 bytes: anything longer is too long (BR-3). */
    private static final int MAX_BYTES = 8000;
    private static final System.Logger LOG = System.getLogger(AbstractEndpoint.class.getName());

    private record Answer(int status, String text) {}

    private final Tokens tokens;
    private final Function<Instant, ChangeAbstract> useCaseForReceipt;
    private final Clock clock;
    private final ReentrantLock oneAtATime = new ReentrantLock(true);

    public AbstractEndpoint(Tokens tokens, Function<Instant, ChangeAbstract> useCaseForReceipt, Clock clock) {
        this.tokens = tokens;
        this.useCaseForReceipt = useCaseForReceipt;
        this.clock = clock;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            Answer answer;
            try {
                answer = process(exchange);
            } catch (RuntimeException e) {
                LOG.log(Level.ERROR, "Request failed", e);
                answer = new Answer(500, "The change could not be processed.");
            }
            byte[] body = (answer.text() + "\n").getBytes(UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=UTF-8");
            exchange.sendResponseHeaders(answer.status(), body.length);
            exchange.getResponseBody().write(body);
        }
    }

    private Answer process(HttpExchange exchange) throws IOException {
        var path = PATH.matcher(exchange.getRequestURI().getPath());
        if (!path.matches()) {
            return new Answer(404, "Not found.");
        }
        if (!exchange.getRequestMethod().equals("PUT")) {
            exchange.getResponseHeaders().set("Allow", "PUT");
            return new Answer(405, "Use PUT.");
        }
        var speaker = tokens.speakerFor(exchange.getRequestHeaders().getFirst("Authorization"));
        if (speaker.isEmpty()) {
            exchange.getResponseHeaders().set("WWW-Authenticate", "Bearer");
            // The raw path is still percent-encoded, so it cannot forge log lines.
            LOG.log(Level.WARNING, "Refused with 401: " + exchange.getRequestURI().getRawPath()); // BR-14
            return new Answer(401, "A valid token is required.");            // BR-12
        }
        byte[] bytes = exchange.getRequestBody().readNBytes(MAX_BYTES + 1);
        // BR-5: received once the text is here, and before waiting for other changes.
        Instant receivedAt = clock.instant();
        String text;
        try {
            text = bytes.length > MAX_BYTES
                    ? new String(bytes, UTF_8) // cut off, only good for being refused as too long
                    : UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) {
            return new Answer(400, "The text is not valid UTF-8.");
        }
        Outcome outcome;
        oneAtATime.lock();
        try {
            outcome = useCaseForReceipt.apply(receivedAt).change(path.group(1), speaker.get(), text);
        } catch (UnknownTalkException e) {
            outcome = Outcome.REFUSED_NOT_THE_SPEAKER;                       // BR-1
        } finally {
            oneAtATime.unlock();
        }
        if (outcome == Outcome.REFUSED_NOT_THE_SPEAKER) {
            LOG.log(Level.WARNING, "Refused with 403: " + exchange.getRequestURI().getRawPath()
                    + " for speaker " + speaker.get());                      // BR-14
        }
        return answerFor(outcome);
    }

    private static Answer answerFor(Outcome outcome) {
        return switch (outcome) {
            case SAVED -> new Answer(200, "Saved.");
            case UNCHANGED -> new Answer(200, "Nothing to change.");
            case REQUEST_RECEIVED -> new Answer(202, "Your change request was received.");
            case REFUSED_NOT_THE_SPEAKER -> new Answer(403, "You cannot change this talk.");
            case REFUSED_TALK_STATE -> new Answer(409, "This talk can no longer be changed.");
            case REFUSED_TEXT -> new Answer(422,
                    "The abstract must not be blank or longer than 2,000 characters.");
        };
    }
}
