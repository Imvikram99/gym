package ch.duartesantos.opengym;

/** A missing reading or an unconfirmed location is never a reason to alert. */
final class HomeBrightnessRules {
    static final int RADIUS_METRES = 100;
    static final int LIMIT = 25;

    static boolean usableFix(long ageMs, float accuracy) {
        return ageMs >= 0 && ageMs <= 120000 && accuracy > 0 && accuracy <= RADIUS_METRES;
    }

    static int estimate(int raw) {
        return raw < 0 || raw > 255 ? -1 : 100 * raw / 255;
    }

    static boolean high(boolean inside, int percent, int raw, int marker) {
        if (!inside) return false;
        if (marker > 0) return raw >= marker && raw <= 255;
        return percent >= LIMIT && percent <= 100;
    }
}
