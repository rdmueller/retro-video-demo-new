package clock;

/** What the clock says below the digits (BR-13, BR-17, BR-21). */
enum Warning {
    NONE(""),
    NOT_SAVED("NOT SAVED"),
    NOT_DELETED("NOT DELETED"),
    NOT_SAVED_OLD_START_ON_DISK("NOT SAVED – OLD START ON DISK");

    final String text;

    Warning(String text) {
        this.text = text;
    }
}
