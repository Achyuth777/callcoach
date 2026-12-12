package com.callcoach;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CallcoachBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(CallcoachBackendApplication.class, args);
	}

}
