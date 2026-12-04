package dev.reanhamkke.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** Single source of "now" and of the zone used to bucket activity into days. */
@Component
public class TimeService {
    private final ZoneId zone;
    private final Clock clock;

    public TimeService(@Value("${app.timezone:}") String zone) {
        this.zone = zone == null || zone.isBlank() ? ZoneId.systemDefault() : ZoneId.of(zone);
        this.clock = Clock.system(this.zone);
    }

    public ZoneId zone() { return zone; }
    public Instant now() { return clock.instant(); }
    public LocalDate today() { return LocalDate.now(clock); }
    public LocalDate toDate(Instant instant) { return instant.atZone(zone).toLocalDate(); }
    public Instant startOfDay(LocalDate date) { return date.atStartOfDay(zone).toInstant(); }
}
