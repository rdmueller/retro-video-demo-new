package nospec;

import java.time.Duration;

public interface Stopwatch {
    void start();

    /** Time since start; zero if not started. */
    Duration elapsed();
}
