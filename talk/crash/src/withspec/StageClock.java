package withspec;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.InstantSource;
import java.util.EnumMap;
import java.util.Map;

/** Not thread-safe: call all methods from the same thread. */
public final class StageClock {

    private static final Duration HOLD = Duration.ofSeconds(2);

    private final InstantSource time;
    private final SavedStart savedStart;
    private final Display display;
    private final Shutdown shutdown;

    private final Map<Key, Instant> heldSince = new EnumMap<>(Key.class);
    private Instant start; // null while ready
    private boolean notSaved;

    public StageClock(InstantSource time, SavedStart savedStart, Display display, Shutdown shutdown) {
        this.time = time;
        this.savedStart = savedStart;
        this.display = display;
        this.shutdown = shutdown;
    }

    public void launch() {
        Instant now = time.instant();
        start = savedStart.load().filter(saved -> !saved.isAfter(now)).orElse(null);
        show();
    }

    public void press(Key key) {
        switch (key) {
            case SPACE -> { if (!isRunning()) begin(); }
            case R -> { if (isRunning()) hold(key); }
            case ESC -> hold(key);
        }
    }

    public void release(Key key) {
        obeyCompletedHolds();
        heldSince.remove(key);
    }

    /** Call several times per second, for example every 100 ms. */
    public void tick() {
        obeyCompletedHolds();
        show();
    }

    private boolean isRunning() {
        return start != null;
    }

    private void begin() {
        start = time.instant();
        try {
            savedStart.save(start);
        } catch (IOException e) {
            notSaved = true;
        }
        show();
    }

    private void hold(Key key) {
        heldSince.putIfAbsent(key, time.instant()); // auto-repeat keeps the first press
    }

    private void obeyCompletedHolds() {
        if (completedHold(Key.R)) reset();
        if (completedHold(Key.ESC)) quit();
    }

    private boolean completedHold(Key key) {
        Instant since = heldSince.get(key);
        if (since == null || time.instant().isBefore(since.plus(HOLD))) return false;
        heldSince.remove(key);
        return true;
    }

    private void reset() {
        savedStart.delete();
        start = null;
        notSaved = false;
        show();
    }

    private void quit() {
        savedStart.delete();
        shutdown.quit();
    }

    private void show() {
        display.show(isRunning()
            ? Face.after(Duration.between(start, time.instant()), notSaved)
            : Face.ready());
    }
}
