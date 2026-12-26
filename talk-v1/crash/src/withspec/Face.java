package withspec;

import java.time.Duration;
import java.util.Locale;

/** What the speaker sees. */
public record Face(String digits, Color color, boolean notSaved) {

    private static final long TALK_SECONDS = Duration.ofMinutes(45).toSeconds();
    private static final long YELLOW_SECONDS = Duration.ofMinutes(5).toSeconds();

    static Face ready() {
        return after(Duration.ZERO, false);
    }

    static Face after(Duration elapsed, boolean notSaved) {
        long left = TALK_SECONDS - elapsed.toSeconds();
        return new Face(format(left), colorFor(left), notSaved);
    }

    private static String format(long left) {
        long seconds = Math.abs(left);
        return String.format(Locale.ROOT, "%s%02d:%02d",
            left < 0 ? "-" : "", seconds / 60, seconds % 60);
    }

    private static Color colorFor(long left) {
        if (left > YELLOW_SECONDS) return Color.GREEN;
        if (left > 0) return Color.YELLOW;
        return Color.RED;
    }
}
