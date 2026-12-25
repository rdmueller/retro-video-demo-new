package cfp;

import java.time.ZonedDateTime;
import java.util.regex.Pattern;

public record Conference(ZonedDateTime deadline, String committeeAddress) {
    /** One address: something, an at sign, something; no spaces or lists. */
    private static final Pattern ADDRESS = Pattern.compile("[^@\\s,;]+@[^@\\s,;]+");

    public Conference {
        if (committeeAddress == null || !ADDRESS.matcher(committeeAddress).matches()) {
            throw new IllegalArgumentException(                              // BR-13
                    "committeeAddress is missing or not an address: " + committeeAddress);
        }
    }
}
