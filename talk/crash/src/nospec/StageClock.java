package nospec;

import java.time.Duration;

public final class StageClock {

    private static final Duration TALK_LENGTH = Duration.ofMinutes(45);
    private static final Duration WARNING_TIME = Duration.ofMinutes(5);

    private final Stopwatch stopwatch;
    private final Display display;

    public StageClock(Stopwatch stopwatch, Display display) {
        this.stopwatch = stopwatch;
        this.display = display;
    }

    public void start() {
        stopwatch.start();
        tick();
    }

    public void tick() {
        var left = timeLeft();
        display.show(left, signalFor(left));
    }

    private Duration timeLeft() {
        var left = TALK_LENGTH.minus(stopwatch.elapsed());
        return left.isNegative() ? Duration.ZERO : left;
    }

    private static Signal signalFor(Duration left) {
        if (left.isZero()) return Signal.RED;
        if (left.compareTo(WARNING_TIME) <= 0) return Signal.YELLOW;
        return Signal.GREEN;
    }
}
