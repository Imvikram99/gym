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

    @Test public void newDayResetsOnlyIntakeAndRetainsTargets() {
        assertEquals("Protein 0/75 g  ·  Water 0/2100 ml", DailyStatus.progress("old", "now", 270, 750, 500, 2100));
        assertEquals("Protein 27/75 g  ·  Water 500 ml", DailyStatus.progress("now", "now", 270, 750, 500, 0));
    }
}
