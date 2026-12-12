package com.callcoach;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Regenerates {@code contracts/openapi.json} (committed) from the running application. The frontend turns it
 * into TypeScript types with {@code npm run api:types}, so REST types have one source of truth.
 */
@SpringBootTest(properties = "springdoc.api-docs.enabled=true")
@AutoConfigureMockMvc
class OpenApiContractIT {

    private static final Path CONTRACT = Path.of("..", "contracts", "openapi.json");

    @Autowired
    private MockMvc mockMvc;

    @Test
    @WithMockUser
    void writesTheContract() throws Exception {
        String json = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertThat(json).contains("\"/api/v1/interviews\"", "\"/api/v1/auth/login\"");
        Files.createDirectories(CONTRACT.getParent());
        Files.writeString(CONTRACT, json.strip() + "\n", StandardCharsets.UTF_8);
    }
}
