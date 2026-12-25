package clock;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.awt.event.FocusEvent;
import java.awt.event.KeyEvent;
import javax.swing.JPanel;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClockInputTest {
    @Mock StageClock clock;
    @InjectMocks ClockInput input;

    private static KeyEvent event(int id, int code) {
        return new KeyEvent(new JPanel(), id, 0, 0, code, KeyEvent.CHAR_UNDEFINED);
    }

    @ParameterizedTest(name = "BR-2/8/9 key code {0} is {1}")
    @CsvSource({"32,SPACE", "82,R", "27,ESC"})
    void br2_br8_br9_keys(int code, Key key) {
        input.keyPressed(event(KeyEvent.KEY_PRESSED, code));
        input.keyReleased(event(KeyEvent.KEY_RELEASED, code));
        verify(clock).press(key);
        verify(clock).release(key);
    }

    @Test
    @DisplayName("BR-9 other keys do nothing")
    void br9_otherKeys() {
        input.keyPressed(event(KeyEvent.KEY_PRESSED, KeyEvent.VK_Q));
        input.keyReleased(event(KeyEvent.KEY_RELEASED, KeyEvent.VK_Q));
        verifyNoInteractions(clock);
    }

    @Test
    @DisplayName("BR-19 losing the focus ends all holds")
    void br19_focusLost() {
        input.focusLost(new FocusEvent(new JPanel(), FocusEvent.FOCUS_LOST));
        verify(clock).releaseAll();
    }
}
