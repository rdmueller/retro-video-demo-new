package clock;

import static clock.Background.GREEN;
import static clock.Background.RED;
import static clock.Background.YELLOW;
import static clock.Key.ESC;
import static clock.Key.R;
import static clock.Key.SPACE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StageClockTest {
    private static final Instant T0 = Instant.parse("2026-03-01T10:00:00Z");

    @Mock Clock time;
    @Mock StartStore store;
    @Mock Display display;
    @Mock Runnable quit;

    private Instant now = T0;
    /** The monotonic timer. It overflows during a test, as nanoTime() may. */
    private long nanos = Long.MAX_VALUE - 1_000_000_000L;
    private StageClock clock;

    @BeforeEach
    void setUp() {
        lenient().when(time.instant()).thenAnswer(call -> now);
        lenient().when(store.load()).thenReturn(Optional.empty());
        clock = new StageClock(time, () -> nanos, store, display, quit);
    }

    /** Time passes for the system clock and the monotonic timer alike. */
    private void elapse(long millis) {
        now = now.plusMillis(millis);
        nanos += millis * 1_000_000;
    }

    private void pass(long millis) {
        elapse(millis);
        clock.tick();
    }

    private View shown() {
        ArgumentCaptor<View> view = ArgumentCaptor.forClass(View.class);
        verify(display, atLeastOnce()).show(view.capture());
        return view.getValue();
    }

    private void start() {
        clock.launch();
        clock.press(SPACE);
        clock.release(SPACE);
    }

    private void launchWithSavedStart(Instant saved) {
        when(store.load()).thenReturn(Optional.of(saved));
        clock.launch();
    }

    @Test
    @DisplayName("BR-1 ready clock shows 45:00 on green and keeps showing it")
    void br1_ready() {
        clock.launch();
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
        pass(10_000);
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
    }

    @Test
    @DisplayName("BR-2 Space while ready saves the start and begins running")
    void br2_start() {
        start();
        verify(store).save(T0);
        pass(1_000);
        assertEquals("44:59", shown().digits());
    }

    @ParameterizedTest(name = "BR-3/5/6/7 after {0}s: {1} {2}")
    @CsvSource({
        "0, 45:00, GREEN", "1, 44:59, GREEN", "2399, 05:01, GREEN",
        "2400, 05:00, YELLOW", "2699, 00:01, YELLOW", "2700, 00:00, RED",
        "2701, -00:01, RED", "2790, -01:30, RED", "8700, -100:00, RED",
        "62700, -1000:00, RED"
    })
    void br3_br5_br6_br7_timeAndColor(long elapsed, String digits, Background color) {
        start();
        pass(elapsed * 1000);
        assertEquals(new View(digits, color, Warning.NONE), shown());
    }

    @Test
    @DisplayName("BR-3 only whole elapsed seconds count")
    void br3_wholeSeconds() {
        start();
        pass(999);
        assertEquals("45:00", shown().digits());
        pass(1);
        assertEquals("44:59", shown().digits());
    }

    @ParameterizedTest(name = "BR-3/7 Latin digits with locale {0}")
    @ValueSource(strings = {"ar-EG", "th-TH-u-nu-thai", "fa-IR"})
    void br3_br7_latinDigits(String locale) {
        Locale before = Locale.getDefault();
        try {
            Locale.setDefault(Locale.forLanguageTag(locale));
            start();
            assertEquals("45:00", shown().digits());
            pass(2_790_000);
            assertEquals("-01:30", shown().digits());
        } finally {
            Locale.setDefault(before);
        }
    }

    @Test
    @DisplayName("BR-4 Space while running changes nothing")
    void br4_spaceIgnored() {
        start();
        pass(600_000);
        clock.press(SPACE);
        clock.release(SPACE);
        assertEquals("35:00", shown().digits());
        verify(store, times(1)).save(any());
    }

    @Test
    @DisplayName("BR-8 holding R for two seconds deletes the start and readies the clock")
    void br8_reset() {
        start();
        pass(60_000);
        clock.press(R);
        pass(1_999);
        verify(store, never()).delete();
        pass(1);
        verify(store).delete();
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
        pass(5_000);
        assertEquals("45:00", shown().digits());
    }

    @Test
    @DisplayName("BR-8 the clock can be started again after a reset")
    void br8_startAfterReset() {
        start();
        clock.press(R);
        pass(2_000);
        clock.release(R);
        clock.press(SPACE);
        pass(1_000);
        verify(store, times(2)).save(any());
        assertEquals("44:59", shown().digits());
    }

    @Test
    @DisplayName("BR-8 one hold resets once, even if R stays down across a new start")
    void br8_oneResetPerHold() {
        start();
        clock.press(R);
        pass(2_000);
        clock.press(SPACE);
        clock.press(R);
        pass(3_000);
        verify(store, times(1)).delete();
        assertEquals("44:57", shown().digits());
    }

    @Test
    @DisplayName("BR-8 holding R while ready does nothing")
    void br8_onlyWhileRunning() {
        clock.launch();
        clock.press(R);
        pass(3_000);
        verify(store, never()).delete();
    }

    @Test
    @DisplayName("BR-8 R held since before the start does not reset the talk")
    void br8_heldBeforeStart() {
        clock.launch();
        clock.press(R);
        pass(3_000);
        clock.press(SPACE);
        pass(50);
        clock.release(R);
        clock.press(R);
        pass(3_000);
        clock.release(R);
        verify(store, never()).delete();
        assertEquals("44:57", shown().digits());
    }

    @Test
    @DisplayName("BR-8 R pressed anew after such a hold resets")
    void br8_pressedAnewAfterStart() {
        clock.launch();
        clock.press(R);
        clock.press(SPACE);
        clock.release(R);
        pass(100);
        clock.press(R);
        pass(2_000);
        verify(store).delete();
    }

    @Test
    @DisplayName("BR-9 holding Esc for two seconds deletes the start, then quits")
    void br9_quit() {
        start();
        clock.press(ESC);
        pass(2_000);
        InOrder order = inOrder(store, quit);
        order.verify(store).delete();
        order.verify(quit).run();
        pass(1_000);
        verify(quit, times(1)).run();
    }

    @Test
    @DisplayName("BR-9 holding Esc while ready deletes any saved start and quits")
    void br9_quitWhileReady() {
        clock.launch();
        clock.press(ESC);
        pass(2_000);
        verify(store).delete();
        verify(quit).run();
    }

    @ParameterizedTest(name = "BR-10 {0} released after 1.9s is ignored")
    @EnumSource(names = {"R", "ESC"})
    void br10_shortPress(Key key) {
        start();
        clock.press(key);
        pass(1_900);
        clock.release(key);
        pass(100);
        pass(5_000);
        verify(store, never()).delete();
        verify(quit, never()).run();
        assertEquals("44:53", shown().digits());
    }

    @ParameterizedTest(name = "BR-10 two short presses of {0} do not add up")
    @EnumSource(names = {"R", "ESC"})
    void br10_pressesDoNotAccumulate(Key key) {
        start();
        clock.press(key);
        pass(1_500);
        clock.release(key);
        pass(200);
        clock.press(key);
        pass(1_500);
        verify(store, never()).delete();
    }

    @ParameterizedTest(name = "BR-18 auto-repeat of {0} counts as one hold")
    @EnumSource(names = {"R", "ESC"})
    void br18_autoRepeat(Key key) {
        start();
        clock.press(key);
        pass(500);
        for (int i = 0; i < 50; i++) {
            clock.release(key);
            clock.press(key);
            pass(30);
        }
        verify(store, times(1)).delete();
    }

    @ParameterizedTest(name = "BR-8/9 {0} released after two seconds, before the next tick, counts")
    @EnumSource(names = {"R", "ESC"})
    void br8_br9_releaseJustAfterTwoSeconds(Key key) {
        start();
        clock.press(key);
        elapse(2_001);
        clock.release(key);
        verify(store).delete();
    }

    @ParameterizedTest(name = "BR-10 a clock correction does not turn a tap of {0} into a hold")
    @EnumSource(names = {"R", "ESC"})
    void br10_correctionForward(Key key) {
        start();
        clock.press(key);
        now = now.plusSeconds(2);
        pass(100);
        clock.release(key);
        verify(store, never()).delete();
        verify(quit, never()).run();
    }

    @ParameterizedTest(name = "BR-8/9 a clock correction does not delay the hold of {0}")
    @EnumSource(names = {"R", "ESC"})
    void br8_br9_correctionBackward(Key key) {
        start();
        clock.press(key);
        now = now.minusSeconds(60);
        pass(2_000);
        verify(store).delete();
    }

    @ParameterizedTest(name = "BR-19 losing the focus ends the hold of {0}")
    @EnumSource(names = {"R", "ESC"})
    void br19_focusLost(Key key) {
        start();
        clock.press(key);
        pass(500);
        clock.releaseAll();
        pass(5_000);
        verify(store, never()).delete();
        verify(quit, never()).run();
    }

    @Test
    @DisplayName("BR-11 a saved start is resumed without a key press, outage included")
    void br11_resume() {
        launchWithSavedStart(T0.minusSeconds(660));
        assertEquals(new View("34:00", GREEN, Warning.NONE), shown());
        pass(1_000);
        assertEquals("33:59", shown().digits());
        verify(store, never()).save(any());
    }

    @Test
    @DisplayName("BR-12 a start in the future leaves the clock ready")
    void br12_future() {
        launchWithSavedStart(T0.plusMillis(1));
        pass(10_000);
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
    }

    @Test
    @DisplayName("BR-7 an absurdly old saved start does not crash the clock")
    void br7_ancientStart() {
        launchWithSavedStart(Instant.MIN);
        assertEquals(RED, shown().background());
    }

    @Test
    @DisplayName("BR-13 a failed save leaves the clock running and says NOT SAVED until reset")
    void br13_notSaved() {
        doThrow(new UncheckedIOException(new IOException("disk full"))).when(store).save(any());
        start();
        assertEquals(new View("45:00", GREEN, Warning.NOT_SAVED), shown());
        pass(2_400_000);
        assertEquals(new View("05:00", YELLOW, Warning.NOT_SAVED), shown());
        clock.press(R);
        pass(2_000);
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
    }

    @Test
    @DisplayName("BR-8 reset still readies the clock if the start cannot be deleted")
    void br8_deleteFails() {
        doThrow(new UncheckedIOException(new IOException("locked"))).when(store).delete();
        start();
        clock.press(R);
        pass(2_000);
        clearInvocations(display);
        pass(1_000);
        assertEquals("45:00", shown().digits());
    }

    private void refuseDelete() {
        doThrow(new UncheckedIOException(new IOException("locked"))).when(store).delete();
    }

    @Test
    @DisplayName("BR-17 a reset that cannot delete the start says NOT DELETED")
    void br17_notDeleted() {
        refuseDelete();
        start();
        clock.press(R);
        pass(2_000);
        assertEquals(new View("45:00", GREEN, Warning.NOT_DELETED), shown());
        pass(60_000);
        assertEquals(new View("45:00", GREEN, Warning.NOT_DELETED), shown());
    }

    @Test
    @DisplayName("BR-17 the next start replaces the old one and ends NOT DELETED")
    void br17_endsAtNextStart() {
        refuseDelete();
        start();
        clock.press(R);
        pass(2_000);
        clock.press(SPACE);
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
    }

    @Test
    @DisplayName("BR-12 a start in the future is deleted, so it cannot come back")
    void br12_futureDeleted() {
        launchWithSavedStart(T0.plusMillis(1));
        verify(store).delete();
    }

    @Test
    @DisplayName("BR-17 a start in the future that cannot be deleted says NOT DELETED")
    void br17_futureNotDeleted() {
        refuseDelete();
        launchWithSavedStart(T0.plusSeconds(60));
        assertEquals(new View("45:00", GREEN, Warning.NOT_DELETED), shown());
    }

    @Test
    @DisplayName("BR-11 a usable saved start is not deleted")
    void br11_kept() {
        launchWithSavedStart(T0);
        verify(store, never()).delete();
    }

    @Test
    @DisplayName("BR-21 a failed save keeps saying that the old start is still on disk")
    void br21_notSavedAndOldStartOnDisk() {
        refuseDelete();
        start();
        clock.press(R);
        pass(2_000);
        clock.release(R);
        doThrow(new UncheckedIOException(new IOException("read-only"))).when(store).save(any());
        clock.press(SPACE);
        Warning both = Warning.NOT_SAVED_OLD_START_ON_DISK;
        assertEquals(new View("45:00", GREEN, both), shown());
        pass(2_400_000);
        assertEquals(new View("05:00", YELLOW, both), shown());
    }

    @Test
    @DisplayName("BR-8 a hold from before the start stays spent when the focus is lost")
    void br8_heldBeforeStartAcrossFocusLoss() {
        clock.launch();
        clock.press(R);
        clock.press(SPACE);
        clock.releaseAll();
        clock.press(R); // key repeat of the key that is still down
        pass(3_000);
        verify(store, never()).delete();
    }

    @Test
    @DisplayName("BR-19 after the release of a spent hold, R can be held again")
    void br19_spentHoldEndsAtRelease() {
        clock.launch();
        clock.press(R);
        clock.press(SPACE);
        clock.releaseAll();
        clock.press(R);
        clock.release(R);
        pass(100);
        clock.press(R);
        pass(2_000);
        verify(store).delete();
    }

    @Test
    @DisplayName("BR-19 Esc held since before the start can be held anew after a focus loss")
    void br19_escHeldAtStartAcrossFocusLoss() {
        clock.launch();
        clock.press(ESC);
        clock.press(SPACE);
        clock.releaseAll();
        clock.press(ESC); // key repeat of the key that is still down
        pass(2_000);
        verify(quit).run();
    }

    @ParameterizedTest(name = "BR-3 a system clock set back by {0} ms shows 45:00")
    @ValueSource(longs = {1, 60_000})
    void br3_clockSetBack(long millis) {
        start();
        now = now.minusMillis(millis);
        clock.tick();
        assertEquals(new View("45:00", GREEN, Warning.NONE), shown());
    }

    @Test
    @DisplayName("BR-12 deleting a start in the future is logged")
    void br12_futureLogged() {
        try (CapturedLog log = new CapturedLog(StageClock.class)) {
            launchWithSavedStart(T0.plusSeconds(60));
            assertTrue(log.messages().stream().anyMatch(m -> m.contains("2026-03-01T10:01:00Z")),
                    log.messages().toString());
        }
    }

    @Test
    @DisplayName("BR-9 quit still happens if the start cannot be deleted")
    void br9_deleteFails() {
        doThrow(new UncheckedIOException(new IOException("locked"))).when(store).delete();
        start();
        clock.press(ESC);
        pass(2_000);
        verify(quit).run();
    }
}
