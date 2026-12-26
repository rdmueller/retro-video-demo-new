package crash;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;
import javax.swing.JComponent;
import javax.swing.JFrame;
import javax.swing.SwingUtilities;

/**
 * Two clocks for the stage, the same job and the same model, one without a spec and one with it.
 * Each runs in a process of its own. One key starts them, kills them, launches them again.
 */
@SuppressWarnings("serial")
public final class CrashDemo extends JComponent {
    private enum Step { START, KILL, LAUNCH, RESET }

    private static final int W = 1600, H = 900, DEBOUNCE_MILLIS = 600, SIGKILL = 128 + 9;
    private static final Color DEEP = new Color(0x0e2a2f), PALE = new Color(0xe6f1ef), DIM = new Color(0x9abab9),
            LINE = new Color(0x2f5a64), RED = new Color(0xff8f78);

    private final Path saved;
    private final Clock without, with;
    private boolean started, revived, german = Locale.getDefault().getLanguage().equals("de");
    private long lastStep;

    private CrashDemo(Path folder) {
        saved = folder.resolve("start");
        without = new Clock(WithoutSpec.class, this::repaint);
        with = new Clock(WithSpec.class, this::repaint, saved.toString());
        clocks().forEach(Clock::launch);
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                new CrashDemo(Files.createTempDirectory("crash-demo")).open();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        });
    }

    private Stream<Clock> clocks() {
        return Stream.of(without, with);
    }

    /** Asks the processes themselves, so a clock killed from a terminal counts as well. */
    private Step next() {
        if (clocks().anyMatch(Clock::dead)) return Step.LAUNCH;
        return !started ? Step.START : revived ? Step.RESET : Step.KILL;
    }

    private void step() {
        if (System.currentTimeMillis() - lastStep < DEBOUNCE_MILLIS) return;       // a held key is one step
        lastStep = System.currentTimeMillis();
        switch (next()) {
            case START -> {
                clocks().forEach(Clock::start);
                started = true;
            }
            case KILL -> clocks().forEach(Clock::kill);
            case LAUNCH -> {
                clocks().filter(Clock::dead).forEach(Clock::launch);
                revived = started;
            }
            case RESET -> {
                clocks().forEach(Clock::kill);
                forget();
                clocks().forEach(Clock::launch);
                started = revived = false;
            }
        }
        repaint();
    }

    private void forget() {
        try {
            Files.deleteIfExists(saved);
        } catch (IOException e) {
            System.err.println("Cannot delete " + saved + ": " + e.getMessage());
        }
    }

    private void open() {
        JFrame frame = new JFrame("Crash demo");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setSize(1280, 760);
        frame.setLocationRelativeTo(null);
        frame.setExtendedState(JFrame.MAXIMIZED_BOTH);
        frame.add(this);
        frame.addKeyListener(new KeyAdapter() {
            @Override
            public void keyPressed(KeyEvent e) {
                switch (e.getKeyCode()) {
                    case KeyEvent.VK_SPACE, KeyEvent.VK_ENTER, KeyEvent.VK_RIGHT, KeyEvent.VK_PAGE_DOWN -> step();
                    case KeyEvent.VK_L -> {
                        german = !german;
                        repaint();
                    }
                    default -> { }
                }
            }
        });
        addMouseListener(new MouseAdapter() {
            @Override
            public void mousePressed(MouseEvent e) {
                step();
            }
        });
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            clocks().forEach(Clock::kill);
            forget();
            saved.getParent().toFile().delete();
        }));
        frame.setVisible(true);
    }

    @Override
    protected void paintComponent(Graphics graphics) {
        Graphics2D g = (Graphics2D) graphics;
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setColor(DEEP);
        g.fillRect(0, 0, getWidth(), getHeight());
        double scale = Math.min(getWidth() / (double) W, getHeight() / (double) H);
        g.translate((getWidth() - W * scale) / 2, (getHeight() - H * scale) / 2);
        g.scale(scale, scale);
        paint(g, without, 60, german ? "ohne Spec" : "without a spec");
        paint(g, with, 820, german ? "mit Spec" : "with the spec");
        text(g, german ? "Dasselbe Modell, derselbe Auftrag. Nur die Spec kam dazu."
                : "The same model, the same job. Only the spec was added.", 60, 810, 32, Font.PLAIN, PALE);
        String hint = (german ? "Leertaste: " : "Space: ") + verb();
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 26));
        text(g, hint, W - 60 - g.getFontMetrics().stringWidth(hint), 810, 26, Font.PLAIN, DIM);
    }

    private String verb() {
        return switch (next()) {
            case START -> german ? "Uhren starten" : "start the clocks";
            case KILL -> german ? "abschießen" : "kill them";
            case LAUNCH -> german ? "Programme neu starten" : "launch them again";
            case RESET -> german ? "von vorn" : "from the top";
        };
    }

    private void paint(Graphics2D g, Clock clock, int x, String title) {
        text(g, title, x, 130, 56, Font.BOLD, PALE);
        boolean lit = !clock.dead() && clock.digits != null;
        g.setColor(lit ? background(clock.color) : new Color(0x07191d));
        g.fillRoundRect(x, 170, 720, 400, 12, 12);
        if (lit) {
            g.setFont(new Font(Font.MONOSPACED, Font.BOLD, 210));
            int width = g.getFontMetrics().stringWidth(clock.digits);
            text(g, clock.digits, x + (720 - width) / 2, 442, 210, Font.BOLD, clock.color.equals("YELLOW") ? Color.BLACK : Color.WHITE);
        } else {
            g.setColor(LINE);
            g.drawRoundRect(x, 170, 720, 400, 12, 12);
        }
        String process = (german ? "Prozess " : "process ") + clock.pid();
        List<String> lines = !clock.dead() ? List.of(process)
                : List.of(clock.exit == SIGKILL ? "kill -9 " + clock.pid() : process, (german ? "tot, Exit-Code " : "dead, exit code ") + clock.exit);
        for (int i = 0; i < lines.size(); i++) mono(g, lines.get(i), x, 630 + i * 46, clock.dead() ? RED : DIM);
    }

    private static Color background(String color) {
        return new Color(switch (color) {
            case "GREEN" -> 0x006400;
            case "YELLOW" -> 0xffd600;
            default -> 0xb00000;
        });
    }

    private static void text(Graphics2D g, String text, int x, int y, int size, int style, Color color) {
        g.setFont(new Font(size == 210 ? Font.MONOSPACED : Font.SANS_SERIF, style, size));
        g.setColor(color);
        g.drawString(text, x, y);
    }

    private static void mono(Graphics2D g, String text, int x, int y, Color color) {
        g.setFont(new Font(Font.MONOSPACED, Font.PLAIN, 34));
        g.setColor(color);
        g.drawString(text, x, y);
    }
}
