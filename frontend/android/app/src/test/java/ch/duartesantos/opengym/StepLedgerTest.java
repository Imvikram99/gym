package ch.duartesantos.opengym;

import static org.junit.Assert.*;
import java.util.Calendar;
import org.junit.Test;

public class StepLedgerTest {
    private final StepLedger steps = new StepLedger();
    private final String today = "2026-12-30";
    private long count() { return steps.days.getOrDefault(today, 0L); }

    @Test public void onlyCountsMovementAfterOptInAndSkipsStaleSamples() {
        steps.accept(3, 1, 5010, false, today);
        assertEquals(0, count());
        steps.accept(3, 3, 5022, false, today);
        steps.accept(3, 2, 5009, false, today);
        steps.accept(3, 3, 5022, false, today);
        steps.accept(3, 4, 5024, false, today);
        assertEquals(14, count());
    }

    @Test public void baselineSurvivesServiceRecreationButNotAPause() {
        steps.accept(1, 10, 500, false, today);
        steps.accept(1, 20, 507, false, today);
        StepLedger resumed = new StepLedger();
        resumed.days.putAll(steps.days);
        resumed.boot = steps.boot;
        resumed.last = steps.last;
        resumed.timestamp = steps.timestamp;
        resumed.accept(1, 30, 510, false, today);
        assertEquals(10L, (long)resumed.days.get(today));
        resumed.pause();
        resumed.accept(1, 50, 640, false, today);
        resumed.accept(1, 60, 643, false, today);
        assertEquals(13L, (long)resumed.days.get(today));
    }

    @Test public void rebootAndSensorResetPreserveTodayWithoutAPhantomJump() {
        steps.accept(3, 10, 100, false, today);
        steps.accept(3, 11, 109, false, today);
        steps.accept(4, 1, 510, false, today);
        steps.accept(4, 2, 515, false, today);
        steps.accept(4, 3, 0, false, today);
        steps.accept(4, 4, 2, false, today);
        assertEquals(16, count());
    }

    @Test public void midnightDoesNotCarryYesterdayOrLoseTheFirstNewSteps() {
        steps.accept(1, 1, 50, false, today);
        steps.accept(1, 2, 57, false, today);
        steps.accept(1, 3, 60, false, "2026-12-31");
        assertEquals(7, count());
        assertEquals(3L, (long)steps.days.get("2026-12-31"));
    }

    @Test public void detectorCountsOnePerDistinctEvent() {
        steps.accept(2, 4, 1, true, today);
        steps.accept(2, 4, 1, true, today);
        steps.accept(2, 5, 1, true, today);
        assertEquals(2, count());
    }

    @Test public void sevenLocalDatesIncludeTheNewYear() {
        Calendar date = Calendar.getInstance();
        date.set(2027, Calendar.JANUARY, 2, 0, 5, 0);
        String[] days = StepLedger.week(date.getTimeInMillis());
        assertEquals("2026-12-27", days[0]);
        assertEquals("2027-01-02", days[6]);
    }
}
