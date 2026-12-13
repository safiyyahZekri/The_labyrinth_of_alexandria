package com.alexu.cse223.labyrinth.config;

import java.io.IOException;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * Serves the built Angular client from the jar's {@code static/} folder, so one server runs the
 * whole game on port 8080.
 *
 * <p>The client's pages ({@code /mazes}, {@code /game/{id}}) are routes inside Angular, not
 * files. Opening one directly or reloading it would therefore find no file; this config answers
 * such a path with {@code index.html}, and Angular then shows the right page. Paths under
 * {@code /api/} never get this fallback: an unknown endpoint still gets the JSON 404 from
 * {@link com.alexu.cse223.labyrinth.api.ApiExceptionHandler}. When the client has not been built
 * (development, tests), there is no {@code index.html} and nothing changes.
 */
@Configuration
public class ClientPagesConfig implements WebMvcConfigurer {

    /**
     * Creates the configuration. Spring creates it at start-up and then calls
     * {@link #addResourceHandlers(ResourceHandlerRegistry)} once.
     */
    public ClientPagesConfig() {
        // nothing to set up
    }

    private static final String LOCATION = "classpath:/static/";

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations(LOCATION)
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String path, Resource location) throws IOException {
                        Resource file = location.createRelative(path);
                        if (file.exists() && file.isReadable()) {
                            return file;
                        }
                        if (path.startsWith("api/") || path.equals("api")) {
                            return null;
                        }
                        Resource index = new ClassPathResource("static/index.html");
                        return index.exists() ? index : null;
                    }
                });
    }
}
