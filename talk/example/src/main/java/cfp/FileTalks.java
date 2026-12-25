package cfp;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Optional;
import java.util.regex.Pattern;

/** One file per talk: {@code <id>.properties}. */
public class FileTalks implements Talks {
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{1,64}");

    private final Path dir;

    public FileTalks(Path dir) {
        this.dir = dir;
    }

    @Override
    public synchronized Optional<Talk> find(String talkId) {
        // The id comes from the URL: nothing but plain names may reach the file system.
        if (!ID.matcher(talkId).matches() || !Files.exists(file(talkId))) {
            return Optional.empty();
        }
        var p = SafeFiles.load(file(talkId));
        return Optional.of(new Talk(talkId,
                new Speaker(p.getProperty("speakerId"), p.getProperty("speakerName")),
                p.getProperty("title"), p.getProperty("abstract"),
                TalkState.valueOf(p.getProperty("state")),
                Optional.ofNullable(p.getProperty("savedAt")).map(Instant::parse)));
    }

    @Override
    public synchronized boolean saveAbstractIfChangeable(String talkId, String abstractText,
                                                         Instant savedAt) {
        Talk talk = find(talkId).orElseThrow(() -> new UnknownTalkException(talkId));
        if (!talk.state().changeable()) {
            return false;                                                    // BR-2
        }
        var p = SafeFiles.load(file(talkId));
        p.setProperty("abstract", abstractText);
        p.setProperty("savedAt", savedAt.toString());
        SafeFiles.store(file(talkId), p);
        return true;
    }

    private Path file(String talkId) {
        return dir.resolve(talkId + ".properties");
    }
}
