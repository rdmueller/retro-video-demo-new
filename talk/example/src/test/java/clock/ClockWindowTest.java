package clock;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.awt.GraphicsConfiguration;
import java.awt.GraphicsDevice;
import java.awt.Rectangle;
import javax.swing.JFrame;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** What can be checked without a display; README.adoc lists the manual check for the rest. */
class ClockWindowTest {
    private final JFrame frame = mock(JFrame.class);
    private final GraphicsDevice screen = mock(GraphicsDevice.class);

    private void configure(Rectangle bounds) {
        GraphicsConfiguration configuration = mock(GraphicsConfiguration.class);
        when(screen.getDefaultConfiguration()).thenReturn(configuration);
        when(configuration.getBounds()).thenReturn(bounds);
        ClockWindow.configure(frame, screen);
    }

    @Test
    @DisplayName("BR-14 the window is undecorated and covers the whole chosen screen")
    void br14_covers() {
        configure(new Rectangle(1920, 0, 2560, 1440));
        verify(frame).setUndecorated(true);
        verify(frame).setBounds(new Rectangle(1920, 0, 2560, 1440));
    }

    @Test
    @DisplayName("BR-20 closing the window ends the program")
    void br20_exitOnClose() {
        configure(new Rectangle(1920, 1080));
        verify(frame).setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
    }

    @Test
    @DisplayName("BR-14 the window takes the full screen where the system supports it")
    void br14_fullScreen() {
        when(screen.isFullScreenSupported()).thenReturn(true);
        ClockWindow.putOnScreen(frame, screen);
        verify(screen).setFullScreenWindow(frame);
        verify(frame, never()).setVisible(true);
    }

    @Test
    @DisplayName("BR-14 otherwise the window is shown with the bounds of the screen")
    void br14_noFullScreen() {
        ClockWindow.putOnScreen(frame, screen);
        verify(frame).setVisible(true);
        verify(screen, never()).setFullScreenWindow(frame);
    }
}
