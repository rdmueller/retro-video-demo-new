package clock;

import java.awt.GraphicsEnvironment;
import java.nio.file.Path;
import java.time.Clock;
import javax.swing.SwingUtilities;
import javax.swing.Timer;

public final class Main {
    /** Short enough that the display lags a full second by no more than this. */
    private static final int TICK_MILLIS = 50;

    private Main() {}

    public static void main(String[] args) {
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
