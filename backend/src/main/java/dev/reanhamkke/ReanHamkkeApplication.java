package dev.reanhamkke;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ReanHamkkeApplication {
    public static void main(String[] args) {
        SpringApplication.run(ReanHamkkeApplication.class, args);
    }
}
