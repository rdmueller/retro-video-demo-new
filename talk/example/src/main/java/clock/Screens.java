package clock;

import java.awt.GraphicsDevice;
import java.util.Arrays;

final class Screens {
    private Screens() {}

    /** The first screen that is not the main one, otherwise the main one (BR-14). */
    static GraphicsDevice choose(GraphicsDevice[] all, GraphicsDevice main) {
        return Arrays.stream(all).filter(device -> !device.equals(main)).findFirst().orElse(main);
    }
}
