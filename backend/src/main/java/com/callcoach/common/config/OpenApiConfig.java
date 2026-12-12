package com.callcoach.common.config;

import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.servers.Server;

/**
 * Metadata for the generated OpenAPI document. A relative server URL keeps {@code contracts/openapi.json}
 * identical on every machine. The document is served only when {@code API_DOCS_ENABLED=true}.
 */
@Configuration
@OpenAPIDefinition(info = @Info(title = "CallCoach API", version = "v1"), servers = @Server(url = "/"))
public class OpenApiConfig {
}
