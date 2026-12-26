package clock;

import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.GraphicsDevice;
import javax.swing.JFrame;
import javax.swing.JPanel;

/** The full-screen window (ADR 1). Kept thin: all rules live elsewhere. */
final class ClockWindow implements Display {
    private final JFrame frame;
    private final GraphicsDevice screen;
    private View view;

    private final JPanel panel = new JPanel() {
        @Override
        protected void paintComponent(Graphics g) {
            Graphics2D copy = (Graphics2D) g.create();
            Painter.paint(copy, getWidth(), getHeight(), view);
            copy.dispose();
        }
    };

    ClockWindow(GraphicsDevice screen) {
        this.screen = screen;
        frame = new JFrame("Stage clock", screen.getDefaultConfiguration());
        configure(frame, screen);
        frame.setContentPane(panel);
    }

    /** Separate from the constructor, so it can be tested without a display. */
    static void configure(JFrame frame, GraphicsDevice screen) {
        frame.setUndecorated(true);
        // Closing the window the system's way keeps the saved start (ADR 4).
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setBounds(screen.getDefaultConfiguration().getBounds());
    }

    static void putOnScreen(JFrame frame, GraphicsDevice screen) {
        if (screen.isFullScreenSupported()) {
            screen.setFullScreenWindow(frame);
        } else {
            frame.setVisible(true);
        }
    }

    @Override
    public void show(View next) {
        if (!next.equals(view)) {
            view = next;
            panel.repaint();
        }
    }

    /** Call after the first view has been shown. */
    void open(ClockInput input) {
        panel.addKeyListener(input);
        panel.addFocusListener(input);
        panel.setFocusable(true);
        putOnScreen(frame, screen);
        panel.requestFocusInWindow();
    }
}
