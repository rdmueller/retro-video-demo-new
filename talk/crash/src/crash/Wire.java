package crash;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Connects a clock to the demo: "start" comes in, what the clock shows goes out. */
final class Wire {
    private static String last;

    private Wire() {}

    static void show(String digits, String color) {
        String now = digits + " " + color;
        if (now.equals(last)) return;
        last = now;
        System.out.println(now);
        System.out.flush();
    }

    /** Ends when the demo closes the line, so no clock is left behind. */
    static void run(Runnable start, Runnable tick) throws IOException {
        var thread = Executors.newSingleThreadScheduledExecutor();
        thread.scheduleAtFixedRate(tick, 0, 100, TimeUnit.MILLISECONDS);
        var in = new BufferedReader(new InputStreamReader(System.in));
        for (String line; (line = in.readLine()) != null; ) if (line.equals("start")) thread.execute(start);
        System.exit(0);
    }
}
