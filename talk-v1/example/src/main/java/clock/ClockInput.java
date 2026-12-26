package clock;

import java.awt.event.FocusEvent;
import java.awt.event.FocusListener;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;

/** Passes key and focus events on to the clock. */
final class ClockInput extends KeyAdapter implements FocusListener {
    private final StageClock clock;

    ClockInput(StageClock clock) {
        this.clock = clock;
    }

    @Override
    public void keyPressed(KeyEvent e) {
        Key key = key(e);
        if (key != null) {
            clock.press(key);
        }
    }

    @Override
    public void keyReleased(KeyEvent e) {
        Key key = key(e);
        if (key != null) {
            clock.release(key);
        }
    }

    @Override
    public void focusGained(FocusEvent e) {
        // Nothing to do: a hold starts with its key press.
    }

    @Override
    public void focusLost(FocusEvent e) {
        clock.releaseAll();
    }

    private static Key key(KeyEvent e) {
        return switch (e.getKeyCode()) {
            case KeyEvent.VK_SPACE -> Key.SPACE;
            case KeyEvent.VK_R -> Key.R;
            case KeyEvent.VK_ESCAPE -> Key.ESC;
            default -> null;
        };
    }
}
