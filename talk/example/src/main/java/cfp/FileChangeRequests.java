package cfp;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Properties;

/** One file per change request: {@code <number>.properties}. Numbers grow with each request. */
public class FileChangeRequests implements ChangeRequests {
    private static final String SUFFIX = ".properties";

    record Entry(ChangeRequest request, boolean notNotified) {}

    private final Path dir;
    private final Talks talks;

    public FileChangeRequests(Path dir, Talks talks) {
        this.dir = dir;
        this.talks = talks;
    }

    @Override
    public synchronized Addition addNotNotified(ChangeRequest request) {
        // Lock the talks too, so that the state cannot change between check and write.
        synchronized (talks) {
            Talk talk = talks.find(request.talkId()).orElseThrow();
            if (!talk.state().changeable()) {
                return new TalkNotChangeable();                              // BR-2
            }
            List<Long> ids = ids();
            var latest = ids.reversed().stream()
                    .map(id -> read(id).request())
                    .filter(stored -> stored.talkId().equals(request.talkId()))
                    .findFirst();
            boolean isCurrent = request.newAbstract().equals(talk.abstractText());
            if (latest.isEmpty() && isCurrent) {
                return new NothingToChange();                                // BR-4
            }
            if (latest.isPresent() && request.newAbstract().equals(latest.get().newAbstract())
                    && !savedSince(talk, latest.get())) {
                return new SameAsLatest();                                   // BR-4
            }
            long id = ids.isEmpty() ? 1 : ids.getLast() + 1;
            write(id, new Entry(request, true));                             // BR-7
            // The current abstract takes back the earlier request.
            return new Stored(id, latest.filter(earlier -> isCurrent).map(ChangeRequest::newAbstract));
        }
    }

    private static boolean savedSince(Talk talk, ChangeRequest request) {
        return talk.savedAt().filter(saved -> saved.isAfter(request.receivedAt())).isPresent();
    }

    @Override
    public synchronized void clearNotNotified(long requestId) {
        write(requestId, new Entry(read(requestId).request(), false));
    }

    synchronized Entry read(long id) {
        var p = SafeFiles.load(file(id));
        return new Entry(new ChangeRequest(p.getProperty("talkId"), p.getProperty("newAbstract"),
                Instant.parse(p.getProperty("receivedAt"))),
                Boolean.parseBoolean(p.getProperty("notNotified")));
    }

    private void write(long id, Entry entry) {
        var p = new Properties();
        p.setProperty("talkId", entry.request().talkId());
        p.setProperty("newAbstract", entry.request().newAbstract());
        p.setProperty("receivedAt", entry.request().receivedAt().toString());
        p.setProperty("notNotified", Boolean.toString(entry.notNotified()));
        SafeFiles.store(file(id), p);
    }

    private List<Long> ids() {
        try (var files = Files.list(dir)) {
            return files.map(file -> file.getFileName().toString())
                    .filter(name -> name.endsWith(SUFFIX))
                    .map(name -> Long.parseLong(name.substring(0, name.length() - SUFFIX.length())))
                    .sorted()
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private Path file(long id) {
        return dir.resolve(id + SUFFIX);
    }
}
