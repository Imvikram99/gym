package ch.duartesantos.opengym;

import static org.junit.Assert.*;
import org.junit.Test;

public class FocusRulesTest {
    @Test public void walkStartsAfterTenMinutesAndNeverHasNegativeTime() {
        long end = 1234L + FocusRules.LIMIT;
        assertEquals(600000L, FocusRules.remaining(end, 1234L));
        assertEquals(1L, FocusRules.remaining(end, 601233L));
        assertEquals(0L, FocusRules.remaining(end, 601234L));
        assertEquals(0L, FocusRules.remaining(end, 701234L));
    }

    @Test public void pastStepsAndBatchesStraddlingTheLockAreNotBanked() {
        assertEquals(1000, FocusRules.afterSteps(1000, 17000, 10, 20, 30));
        assertEquals(1000, FocusRules.afterSteps(1000, 20, 10, 30, 30));
        assertEquals(999, FocusRules.afterSteps(1000, 300, 20, 40, 30));
        assertEquals(1, FocusRules.afterSteps(999, 998, 40, 100, 30));
        assertEquals(0, FocusRules.afterSteps(1, 1, 100, 110, 30));
        assertEquals(0, FocusRules.afterSteps(0, 123, 110, 120, 30));
    }

    @Test public void midnightAndDeviceRestartDoNotClearTheWalkingRequirement() {
        StepLedger s = new StepLedger();
        s.accept(5, 1, 22000, false, "yesterday");
        assertEquals(0, s.accept(5, 1, 22001, false, "yesterday"));
        long delta = s.accept(5, 100, 22500, false, "today");
        int left = FocusRules.afterSteps(1000, delta, 1, 100, 1);
        assertEquals(500, left);
        assertEquals(0, s.accept(6, 1, 7000, false, "today"));
        delta = s.accept(6, 20, 7501, false, "today");
        assertEquals(0, FocusRules.afterSteps(left, delta, 1, 20, 0));
    }

    @Test public void detectorNeedsExactlyOneThousandNewSteps() {
        int left = FocusRules.STEPS;
        for (int i = 1; i <= 1000; ++i) {
            left = FocusRules.afterSteps(left, 1, i - 1, i, 0);
            assertEquals(1000 - i, left);
        }
    }

}
