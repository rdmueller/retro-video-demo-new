package clock;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.mock;

import java.awt.GraphicsDevice;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ScreensTest {
    private final GraphicsDevice main = mock(GraphicsDevice.class);
    private final GraphicsDevice external = mock(GraphicsDevice.class);

    @Test
    @DisplayName("BR-14 a screen that is not the main one is preferred")
    void br14_external() {
        assertSame(external, Screens.choose(new GraphicsDevice[] {main, external}, main));
        assertSame(external, Screens.choose(new GraphicsDevice[] {external, main}, main));
    }

    @Test
    @DisplayName("BR-14 otherwise the main screen")
    void br14_main() {
        assertSame(main, Screens.choose(new GraphicsDevice[] {main}, main));
    }
}
