package clock;

import java.io.UncheckedIOException;
import java.lang.System.Logger.Level;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.Locale;
import java.util.Map;
import java.util.function.LongSupplier;

/** Time, color and key rules of UC-1. Not thread-safe: call it from one thread. */
final class StageClock {
    private static final long TALK_SECONDS = 45 * 60;
    private static final long WARNING_SECONDS = 5 * 60;
    private static final long HOLD_NANOS = Duration.ofSeconds(2).toNanos();
    /** A release followed by a press within this gap is the system's key repeat (ADR 4). */
    private static final long REPEAT_GAP_NANOS = Duration.ofMillis(50).toNanos();

    /** Times are readings of the monotonic timer: only their differences mean anything. */
    private static final class Hold {
        final long pressed;
        long released;
        boolean up;
        boolean done;

        Hold(long pressed) {
            this.pressed = pressed;
        }
    }

    private final Clock time;
    private final LongSupplier nanos;
    private final StartStore store;
    private final Display display;
    private final Runnable quit;
    private final Map<Key, Hold> holds = new EnumMap<>(Key.class);

    /** Null while ready. */
    private Instant start;
    private Warning warning = Warning.NONE;
    private boolean stopped;

    /**
     * @param time the system clock, for the time left (ADR 3)
     * @param nanos a monotonic timer such as {@code System::nanoTime}, for the holds
     */
    StageClock(Clock time, LongSupplier nanos, StartStore store, Display display, Runnable quit) {
        this.time = time;
        this.nanos = nanos;
        this.store = store;
        this.display = display;
        this.quit = quit;
    }

    void launch() {
        Instant now = time.instant();
        store.load().ifPresent(saved -> {
            if (!saved.isAfter(now)) {
                start = saved;
                return;
            }
            System.getLogger(StageClock.class.getName()).log(Level.WARNING,
                    "Deleting the saved start " + saved + ", which lies in the future");
            if (!deleteSavedStart()) {
                // Left on disk, it would become a running talk once its time has passed.
                warning = Warning.NOT_DELETED;
            }
        });
        render(now);
    }

    void tick() {
        if (stopped) {
            return;
        }
        long held = nanos.getAsLong();
        holds.values().removeIf(hold -> hold.up && repeatGapOver(hold, held));
        holds.forEach((key, hold) -> {
            if (!hold.done && !hold.up && heldLongEnough(hold, held)) {
                fire(key, hold);
            }
        });
        if (!stopped) {
            render(time.instant());
        }
    }

    void press(Key key) {
        if (stopped) {
            return;
        }
        if (key == Key.SPACE) {
            if (start == null) {
                Instant now = time.instant();
                begin(now);
                render(now);
            }
            return;
        }
        long now = nanos.getAsLong();
        Hold hold = holds.get(key);
        if (hold == null || hold.up && repeatGapOver(hold, now)) {
            holds.put(key, new Hold(now));
        } else {
            hold.up = false;
        }
    }

    void release(Key key) {
        Hold hold = holds.get(key);
        if (stopped || hold == null) {
            return;
        }
        long now = nanos.getAsLong();
        hold.released = now;
        hold.up = true;
        if (!hold.done && heldLongEnough(hold, now)) {
            fire(key, hold);
            if (!stopped) {
                render(time.instant());
            }
        }
    }

    /**
     * Ends all holds, because their key releases may never arrive. A spent hold stays until its
     * release: forgotten, the key repeat of a key still down would start a new hold (BR-8).
     */
    void releaseAll() {
        holds.values().removeIf(hold -> !hold.done);
    }

    private static boolean heldLongEnough(Hold hold, long now) {
        return now - hold.pressed >= HOLD_NANOS;
    }

    private static boolean repeatGapOver(Hold hold, long now) {
        return now - hold.released > REPEAT_GAP_NANOS;
    }

    private void begin(Instant now) {
        start = now;
        boolean oldStartOnDisk = warning == Warning.NOT_DELETED;
        // Saving replaces whatever could not be deleted.
        warning = Warning.NONE;
        // A hold of R that began before the talk must not reset it (BR-8).
        Hold reset = holds.get(Key.R);
        if (reset != null) {
            reset.done = true;
        }
        try {
            store.save(now);
        } catch (UncheckedIOException e) {
            warning = oldStartOnDisk ? Warning.NOT_SAVED_OLD_START_ON_DISK : Warning.NOT_SAVED;
            log("Cannot save the start", e);
        }
    }

    private void fire(Key key, Hold hold) {
        if (key == Key.R && start != null) {
            hold.done = true;
            warning = deleteSavedStart() ? Warning.NONE : Warning.NOT_DELETED;
            start = null;
        } else if (key == Key.ESC) {
            hold.done = true;
            stopped = true;
            deleteSavedStart();
            quit.run();
        }
    }

    /** False if the saved start may still be on disk. */
    private boolean deleteSavedStart() {
        try {
            store.delete();
            return true;
        } catch (UncheckedIOException e) {
            log("Cannot delete the saved start; the next launch may resume it", e);
            return false;
        }
    }

    private void render(Instant now) {
        display.show(view(now));
    }

    private View view(Instant now) {
        // Never negative, even if the system clock was set back during the talk (BR-3).
        long elapsed = start == null ? 0 : Math.max(0, Duration.between(start, now).getSeconds());
        long left = TALK_SECONDS - elapsed;
        Background background = left > WARNING_SECONDS ? Background.GREEN
                : left > 0 ? Background.YELLOW : Background.RED;
        String digits = String.format(Locale.ROOT, "%s%02d:%02d",
                left < 0 ? "-" : "", Math.abs(left) / 60, Math.abs(left) % 60);
        return new View(digits, background, warning);
    }

    private static void log(String message, Exception e) {
        System.getLogger(StageClock.class.getName()).log(Level.WARNING, message, e);
    }
}
