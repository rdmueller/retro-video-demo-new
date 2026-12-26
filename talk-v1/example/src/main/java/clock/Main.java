package clock;

import java.awt.GraphicsEnvironment;
import java.nio.file.Path;
import java.time.Clock;
import javax.swing.SwingUtilities;
import javax.swing.Timer;

public final class Main {
    /** Short enough that the display lags a full second by no more than this. */
    private static final int TICK_MILLIS = 50;

    /** Referenced until the process ends, so the lock is held that long. */
    private static InstanceLock lock;

    private Main() {}

    public static void main(String[] args) {
        lock = InstanceLock.tryAcquire(Path.of("data", "clock.lock")).orElse(null);
        if (lock == null) {
            System.err.println("The stage clock is already running.");
            System.exit(1);
        }
        SwingUtilities.invokeLater(Main::launch);
    }

    private static void launch() {
        GraphicsEnvironment screens = GraphicsEnvironment.getLocalGraphicsEnvironment();
        ClockWindow window = new ClockWindow(Screens.choose(
                screens.getScreenDevices(), screens.getDefaultScreenDevice()));
        StageClock clock = new StageClock(Clock.systemUTC(), System::nanoTime,
                new FileStartStore(Path.of("data", "start.txt")), window, () -> System.exit(0));
        clock.launch();
        window.open(new ClockInput(clock));
        new Timer(TICK_MILLIS, event -> clock.tick()).start();
    }
}
