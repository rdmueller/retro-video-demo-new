package crash;

import java.nio.file.Path;
import java.time.InstantSource;
import withspec.FileSavedStart;
import withspec.Key;
import withspec.StageClock;

/** Runs the clock that the same model wrote with the spec (data/answers/opus-D1.txt). */
public final class WithSpec {
    public static void main(String[] args) throws Exception {
        var clock = new StageClock(InstantSource.system(), new FileSavedStart(Path.of(args[0])),
                face -> Wire.show(face.digits(), face.color().name()), () -> System.exit(0));
        clock.launch();
        Wire.run(() -> clock.press(Key.SPACE), clock::tick);
    }
}
