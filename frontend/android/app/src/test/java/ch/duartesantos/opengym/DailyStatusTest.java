package ch.duartesantos.opengym;

import org.junit.Test;
import java.util.Calendar;
import static org.junit.Assert.*;

public class DailyStatusTest {
    @Test public void completionExpiresOnTheNextLocalDate() {
        assertFalse(DailyStatus.due("", "", "2026-12-30"));
        assertTrue(DailyStatus.due("Reminder", "", "2026-12-30"));
        assertFalse(DailyStatus.due("Reminder", "2026-12-30", "2026-12-30"));
        assertTrue(DailyStatus.due("Reminder", "2026-12-30", "2026-12-31"));
    }

    @Test public void staleActionsCannotMarkANewDayOrReplacementReminder() {
        assertTrue(DailyStatus.current("one", "one", "today", "today"));
        assertFalse(DailyStatus.current("one", "one", "yesterday", "today"));
        assertFalse(DailyStatus.current("two", "one", "today", "today"));
        assertFalse(DailyStatus.current("", "", "today", "today"));
    }

    @Test public void nextMidnightRollsOverYear() {
        Calendar c = Calendar.getInstance();
        c.set(2026, Calendar.DECEMBER, 31, 20, 33, 9);
        c.setTimeInMillis(DailyStatus.nextDay(c.getTimeInMillis()));
        assertEquals("2027-01-01", StepLedger.day(c.getTimeInMillis()));
        assertEquals(0, c.get(Calendar.HOUR_OF_DAY));
        assertEquals(0, c.get(Calendar.MINUTE));
        assertEquals(0, c.get(Calendar.SECOND));
    }

    private long at(int day, int hour, int minute) {
        Calendar c = Calendar.getInstance();
        c.clear();
        c.set(2026, Calendar.DECEMBER, day, hour, minute);
        return c.getTimeInMillis();
    }

    @Test public void remindersUseLocalEvenHoursFromEightThroughTwenty() {
        assertEquals(at(30, 8, 0), DailyStatus.nextReminder(at(30, 7, 59)));
        for (int hour = 8; hour < 20; hour += 2) {
            assertEquals(at(30, hour + 2, 0), DailyStatus.nextReminder(at(30, hour, 0)));
            assertEquals(at(30, hour + 2, 0), DailyStatus.nextReminder(at(30, hour + 1, 52)));
        }
        assertEquals(at(31, 8, 0), DailyStatus.nextReminder(at(30, 20, 0)));
        assertEquals(at(31, 8, 0), DailyStatus.nextReminder(at(30, 23, 59)));
    }

    @Test public void skipStaleAndOvernightAlarms() {
        assertTrue(DailyStatus.inWindow(at(30, 8, 0), at(30, 8, 22)));
        assertFalse(DailyStatus.inWindow(at(30, 8, 0), at(30, 7, 59)));
        assertFalse(DailyStatus.inWindow(at(30, 20, 0), at(30, 21, 0)));
        assertFalse(DailyStatus.inWindow(at(30, 20, 0), at(31, 8, 0)));
        assertFalse(DailyStatus.inWindow(at(30, 23, 0), at(30, 23, 1)));
    }

    @Test public void separateGoalsStopIndependentlyAndResetAtMidnight() {
        DailyStatus.Intake water = new DailyStatus.Intake(true, true, 750, 2000);
        assertTrue(water.pending());
        assertEquals("Water · 750 / 2000 ml", water.title());
        assertEquals("37% · 1250 ml left today", water.detail());
        DailyStatus.Intake protein = new DailyStatus.Intake(false, true, 910, 900);
        assertFalse(protein.pending());
        assertEquals("Goal reached today", protein.detail());
        assertFalse(new DailyStatus.Intake(true, true, 2000, 2000).pending());
        assertFalse(new DailyStatus.Intake(true, true, 0, 0).pending());
        assertEquals("Water · 0 / 2000 ml", new DailyStatus.Intake(true, false, 2000, 2000).title());
        assertTrue(new DailyStatus.Intake(false, false, 910, 900).pending());
    }

    @Test public void proteinKeepsFractionalGrams() {
        DailyStatus.Intake protein = new DailyStatus.Intake(false, true, 134, 900);
        assertEquals("Protein · 13.4 / 90 g", protein.title());
        assertEquals("14% · 76.6 g left today", protein.detail());
    }

    @Test public void notificationGlassesSurviveSyncWithoutDuplication() {
        assertEquals(750, DailyStatus.waterTotal(true, 250, 0, 2));
        assertEquals(750, DailyStatus.waterTotal(true, 750, 2, 2));
        assertEquals(500, DailyStatus.waterTotal(true, 500, 2, 2));
        assertEquals(250, DailyStatus.waterTotal(false, 2000, 8, 1));
    }

    @Test public void rejectOldOrRepeatedWaterActions() {
        DailyStatus.Intake pending = new DailyStatus.Intake(true, true, 1750, 2000);
        assertTrue(DailyStatus.acceptGlass("A", "A", "day", "day", 3, 3, true, pending));
        assertFalse(DailyStatus.acceptGlass("A", "B", "day", "day", 3, 3, true, pending));
        assertFalse(DailyStatus.acceptGlass("A", "A", "old", "day", 3, 3, true, pending));
        assertFalse(DailyStatus.acceptGlass("A", "A", "day", "day", 4, 3, true, pending));
        assertFalse(DailyStatus.acceptGlass("A", "A", "day", "day", 3, 3, false, pending));
        assertFalse(DailyStatus.acceptGlass("A", "A", "day", "day", 3, 3, true,
                new DailyStatus.Intake(true, true, 2000, 2000)));
    }
}
