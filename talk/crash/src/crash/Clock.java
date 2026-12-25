package crash;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import javax.swing.SwingUtilities;

/** One clock, running in a process of its own. Everything here happens on the Swing thread. */
final class Clock {
    private static final long BEGIN = System.nanoTime();

    final String name;
    private final List<String> command = new ArrayList<>();
    private final Runnable changed;
    private Process process;
    String digits, color;
    /** Null while the process runs. */
    Integer exit;

    Clock(Class<?> main, Runnable changed, String... args) {
        this.name = main.getSimpleName();
        this.changed = changed;
        command.addAll(List.of(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-Djava.awt.headless=true", "-cp", System.getProperty("java.class.path"), main.getName()));
        command.addAll(List.of(args));
    }

    void launch() {
        digits = color = null;
        exit = null;
        try {
            process = new ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.INHERIT).start();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        var launched = process;
        log("process " + launched.pid());
        Thread.ofPlatform().daemon().start(() -> listen(launched));
    }

    void start() {
        try {
            process.getOutputStream().write("start\n".getBytes());
            process.getOutputStream().flush();
        } catch (IOException e) {
            log("cannot be started: " + e.getMessage());
        }
    }

    /** SIGKILL on Linux and macOS, TerminateProcess on Windows: the clock cannot clean up. */
    void kill() {
        process.destroyForcibly();
    }

    boolean dead() {
        return exit != null;
    }

    long pid() {
        return process.pid();
    }

    private void listen(Process from) {
        try (var out = new BufferedReader(new InputStreamReader(from.getInputStream()))) {
            for (String line; (line = out.readLine()) != null; ) {
                String shown = line;
                String[] face = line.split(" ");
                update(from, () -> {
                    digits = face[0];
                    color = face[1];
                    log(shown);
                });
            }
        } catch (IOException e) {
            // the process is gone, which is the point of this demo
        }
        from.onExit().thenAccept(ended -> update(from, () -> {
            exit = ended.exitValue();
            log("process " + ended.pid() + " ended with exit code " + exit);
        }));
    }

    private void update(Process from, Runnable change) {
        SwingUtilities.invokeLater(() -> {
            if (from != process) return;             // a late word from the clock before
            change.run();
            changed.run();
        });
    }

    private void log(String what) {
        System.out.printf(Locale.ROOT, "%8.2f  %-11s  %s%n", (System.nanoTime() - BEGIN) / 1e9, name, what);
    }
}
