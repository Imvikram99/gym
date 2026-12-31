package ch.duartesantos.opengym;

import org.junit.Test;
import static org.junit.Assert.*;

public class HomeBrightnessRulesTest {
    @Test public void onlyInsideAndAtOrAboveThreshold() {
        assertFalse(HomeBrightnessRules.high(false, 100, 255, 0));
        assertFalse(HomeBrightnessRules.high(true, 24, 61, 0));
        assertTrue(HomeBrightnessRules.high(true, 25, 64, 0));
        assertTrue(HomeBrightnessRules.high(true, 100, 255, 0));
        assertFalse(HomeBrightnessRules.high(true, -1, -1, 0));
    }

    @Test public void calibrationOverridesRawPercentage() {
        assertTrue(HomeBrightnessRules.high(true, 7, 18, 18));
        assertFalse(HomeBrightnessRules.high(true, 7, 17, 18));
        assertFalse(HomeBrightnessRules.high(false, 90, 230, 18));
        assertFalse(HomeBrightnessRules.high(true, -1, -1, 18));
    }

    @Test public void legacyBrightnessIsBounded() {
        assertEquals(-1, HomeBrightnessRules.estimate(-1));
        assertEquals(-1, HomeBrightnessRules.estimate(256));
        assertEquals(0, HomeBrightnessRules.estimate(0));
        assertEquals(24, HomeBrightnessRules.estimate(63));
        assertEquals(25, HomeBrightnessRules.estimate(64));
        assertEquals(100, HomeBrightnessRules.estimate(255));
    }

    @Test public void rejectsStaleOrImpreciseHomeFixes() {
        assertTrue(HomeBrightnessRules.usableFix(1000, 15));
        assertFalse(HomeBrightnessRules.usableFix(120001, 15));
        assertFalse(HomeBrightnessRules.usableFix(0, 101));
        assertFalse(HomeBrightnessRules.usableFix(50, 0));
        assertFalse(HomeBrightnessRules.usableFix(-1, 10));
    }
}
