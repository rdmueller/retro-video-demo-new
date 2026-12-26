package nospec;

import java.time.Duration;
import java.util.function.LongSupplier;

public final class NanoStopwatch implements Stopwatch {

    private final LongSupplier nanoTime;
    private boolean started;
    private long startedAt;

    public NanoStopwatch() {
        this(System::nanoTime);
    }

    NanoStopwatch(LongSupplier nanoTime) {
        this.nanoTime = nanoTime;
    }

    @Override
    public void start() {
        startedAt = nanoTime.getAsLong();
        started = true;
    }

    @Override
    public Duration elapsed() {
        return started
            ? Duration.ofNanos(nanoTime.getAsLong() - startedAt)
            : Duration.ZERO;
    }
}
