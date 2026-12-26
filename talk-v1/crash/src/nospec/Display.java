package nospec;

import java.time.Duration;

public interface Display {
    void show(Duration timeLeft, Signal signal);
}
