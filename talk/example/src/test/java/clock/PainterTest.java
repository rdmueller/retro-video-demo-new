package clock;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

class PainterTest {

    private static BufferedImage paint(int width, int height, View view) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        Painter.paint(g, width, height, view);
        g.dispose();
        return image;
    }

    /** Bounds of everything that is not background; null if there is none. */
    private static Rectangle ink(BufferedImage image, Color fill) {
        Rectangle bounds = null;
        for (int y = 0; y < image.getHeight(); y++) {
            for (int x = 0; x < image.getWidth(); x++) {
                if (image.getRGB(x, y) != fill.getRGB()) {
                    if (bounds == null) {
                        bounds = new Rectangle(x, y, 1, 1);
                    } else {
                        bounds.add(new Rectangle(x, y, 1, 1));
                    }
                }
            }
        }
        return bounds;
    }

    @ParameterizedTest(name = "BR-15 {0} on {1}x{2}")
    @CsvSource({
        "45:00,1920,1080", "05:00,1920,1080", "-01:30,1920,1080", "11:11,1920,1080",
        "-100:00,1920,1080", "45:00,1080,1920", "45:00,3840,1080", "45:00,1024,768",
        "-01:30,3840,720"
    })
    void br15_digitsAsLargeAsTheScreenAllows(String digits, int width, int height) {
        BufferedImage image = paint(width, height, new View(digits, Background.GREEN, Warning.NONE));
        Rectangle ink = ink(image, Background.GREEN.fill);
        assertTrue(ink.width >= 0.9 * width || ink.height >= 0.9 * height, ink.toString());
        assertTrue(ink.x > 0 && ink.y > 0 && ink.x + ink.width < width
                && ink.y + ink.height < height, "clipped: " + ink);
    }

    /** The columns from {@code from} to {@code to}, as fractions of the width. */
    private static int[] columns(String digits, double from, double to) {
        BufferedImage image = paint(1920, 1080, new View(digits, Background.GREEN, Warning.NONE));
        int x = (int) (from * image.getWidth());
        int width = (int) (to * image.getWidth()) - x;
        return image.getRGB(x, 0, width, image.getHeight(), null, 0, width);
    }

    @ParameterizedTest(name = "BR-15 {1} leaves the digits it shares with {0} in place")
    @CsvSource({
        "88:88,18:88,0.25,1", "88:88,88:81,0,0.75", "45:00,44:59,0,0.2",
        "-00:08,-00:11,0,0.6"
    })
    void br15_digitsDoNotShift(String before, String after, double from, double to) {
        assertArrayEquals(columns(before, from, to), columns(after, from, to));
    }

    @ParameterizedTest(name = "BR-15 contrast on {0} is at least 4.5:1")
    @EnumSource
    void br15_contrast(Background background) {
        double a = luminance(background.fill);
        double b = luminance(background.text);
        assertTrue((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5);
    }

    private static double luminance(Color c) {
        return 0.2126 * channel(c.getRed()) + 0.7152 * channel(c.getGreen())
                + 0.0722 * channel(c.getBlue());
    }

    private static double channel(int value) {
        double s = value / 255.0;
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }

    @ParameterizedTest(name = "BR-13/17 {2} is drawn below the digits on {0}x{1}")
    @CsvSource({
        "1920,1080,NOT_SAVED", "3840,720,NOT_SAVED", "1080,1920,NOT_SAVED",
        "1920,1080,NOT_DELETED", "3840,720,NOT_DELETED", "1080,1920,NOT_DELETED",
        "1920,1080,NOT_SAVED_OLD_START_ON_DISK", "1080,1920,NOT_SAVED_OLD_START_ON_DISK"
    })
    void br13_br17_warningBelowDigits(int width, int height, Warning warning) {
        BufferedImage image = paint(width, height, new View("45:00", Background.GREEN, warning));
        // Rows with ink form two separate blocks: digits above, the label below.
        int blocks = 0;
        boolean inside = false;
        for (int y = 0; y < height; y++) {
            boolean inked = ink(image.getSubimage(0, y, width, 1), Background.GREEN.fill) != null;
            if (inked && !inside) {
                blocks++;
            }
            inside = inked;
        }
        assertEquals(2, blocks);
    }
}
