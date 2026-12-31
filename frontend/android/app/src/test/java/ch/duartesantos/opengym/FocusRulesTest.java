package ch.duartesantos.opengym;

import static org.junit.Assert.*;
import org.junit.Test;

public class FocusRulesTest {
    @Test public void tenContinuousMinutesAcrossSelectedApps() {
        FocusRules.Session s = new FocusRules.Session();
        s.foreground(true, 1000);
        s.foreground(true, 310000);
        assertEquals(1, s.remaining(600999));
        assertEquals(0, s.remaining(601000));
        assertEquals(0, s.remaining(701000));
    }

    @Test public void leavingOrScreenOffBreaksAnUnfinishedSession() {
        FocusRules.Session s = new FocusRules.Session();
        s.foreground(true, 0);
        s.foreground(false, 599999);
        s.foreground(true, 600000);
        assertEquals(600000, s.remaining(600000));
        assertEquals(0, s.remaining(1200000));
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

    @Test public void dailyModeCapsTotalsAndSplitsAtLocalMidnight() {
        assertEquals(300500, FocusRules.dailyUsed(300000, 500, 450000));
        assertEquals(600000, FocusRules.dailyUsed(599000, 5000, 600000));
        assertEquals(3000, FocusRules.dailyUsed(0, 10000, 3000));
    }

    @Test public void cannotSelectSystemSettingsPhoneOrGym() {
        assertEquals("Instagram", FocusRules.APPS.get("com.instagram.android"));
        assertFalse(FocusRules.APPS.containsKey("com.android.settings"));
        assertFalse(FocusRules.APPS.containsKey("com.android.dialer"));
        assertFalse(FocusRules.APPS.containsKey("com.imvikram99.gym"));
    }
}
