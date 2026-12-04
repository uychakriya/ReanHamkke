package dev.reanhamkke.it;

import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/** Integration tests start from an empty reanhamkke_test schema: clean, migrate, then the seeder runs. */
@TestConfiguration
public class CleanDatabaseConfig {
    @Bean
    FlywayMigrationStrategy cleanMigrate() {
        return flyway -> {
            flyway.clean();
            flyway.migrate();
        };
    }
}
