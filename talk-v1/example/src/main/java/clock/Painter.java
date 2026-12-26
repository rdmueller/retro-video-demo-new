package clock;

import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.font.FontRenderContext;
import java.awt.geom.AffineTransform;
import java.awt.geom.Rectangle2D;

/** Draws a view, scaling the glyph outlines to the screen (BR-15). */
final class Painter {
    private static final Font FONT = new Font(Font.MONOSPACED, Font.BOLD, 100);
    private static final double FILL = 0.96;
    /** Share of the height kept for a warning below the digits (BR-13, BR-17). */
    private static final double LABEL_SHARE = 0.15;

    private Painter() {}

    static void paint(Graphics2D g, int width, int height, View view) {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(view.background().fill);
        g.fillRect(0, 0, width, height);
        g.setColor(view.background().text);

        String label = view.warning().text;
        double labelHeight = label.isEmpty() ? 0 : height * LABEL_SHARE;
        // All strings of one shape get the same size, so the digits do not pulse.
        draw(g, view.digits(), view.digits().replaceAll("[0-9]", "8"),
                new Rectangle2D.Double(0, 0, width, height - labelHeight), FILL);
        if (!label.isEmpty()) {
            draw(g, label, label,
                    new Rectangle2D.Double(0, height - labelHeight, width, labelHeight), 0.6);
        }
    }

    /**
     * Sizes and centers the reference text in the box, then draws the text in its place, so the
     * digits stay put while they change.
     */
    private static void draw(Graphics2D g, String text, String reference,
            Rectangle2D box, double fill) {
        FontRenderContext context = new FontRenderContext(null, true, true);
        Rectangle2D size = outline(reference, context).getBounds2D();
        double scale = fill * Math.min(box.getWidth() / size.getWidth(),
                box.getHeight() / size.getHeight());
        AffineTransform place = AffineTransform.getTranslateInstance(
                box.getCenterX(), box.getCenterY());
        place.scale(scale, scale);
        place.translate(-size.getCenterX(), -size.getCenterY());
        g.fill(place.createTransformedShape(outline(text, context)));
    }

    private static Shape outline(String text, FontRenderContext context) {
        return FONT.createGlyphVector(context, text).getOutline();
    }
}
