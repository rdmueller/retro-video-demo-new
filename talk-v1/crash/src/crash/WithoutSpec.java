package crash;

import java.time.Duration;
import nospec.NanoStopwatch;
import nospec.StageClock;

/** Runs the clock that a model wrote without a spec (data/answers/opus-B1.txt). */
public final class WithoutSpec {
    public static void main(String[] args) throws Exception {
        var clock = new StageClock(new NanoStopwatch(),
                (left, signal) -> Wire.show(digits(left), signal.name()));
        Wire.run(clock::start, clock::tick);
    }

    /** Rounded up, as the answer itself recommends. */
    private static String digits(Duration left) {
        long seconds = (left.toMillis() + 999) / 1000;
        return "%02d:%02d".formatted(seconds / 60, seconds % 60);
    }
}
