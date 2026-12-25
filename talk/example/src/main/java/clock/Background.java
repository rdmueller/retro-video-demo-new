package clock;

import java.awt.Color;

/** Background colors with a text color that contrasts at least 4.5:1 (BR-15). */
enum Background {
    GREEN(new Color(0x00, 0x64, 0x00), Color.WHITE),
    YELLOW(new Color(0xFF, 0xD6, 0x00), Color.BLACK),
    RED(new Color(0xB0, 0x00, 0x00), Color.WHITE);

    final Color fill;
    final Color text;

    Background(Color fill, Color text) {
        this.fill = fill;
        this.text = text;
    }
}
