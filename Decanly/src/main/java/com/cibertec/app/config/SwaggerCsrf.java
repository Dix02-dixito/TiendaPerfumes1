package com.cibertec.app.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import jakarta.servlet.http.HttpServletRequest;
import org.springdoc.core.properties.SwaggerUiConfigProperties;
import org.springdoc.core.properties.SwaggerUiOAuthProperties;
import org.springdoc.core.providers.ObjectMapperProvider;
import org.springdoc.webmvc.ui.SwaggerIndexPageTransformer;
import org.springdoc.webmvc.ui.SwaggerWelcomeCommon;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.resource.ResourceTransformerChain;
import org.springframework.web.servlet.resource.TransformedResource;

@Component
@ConditionalOnProperty(name = {"springdoc.api-docs.enabled", "springdoc.swagger-ui.enabled"},
        havingValue = "true", matchIfMissing = true)
class SwaggerCsrf extends SwaggerIndexPageTransformer {
    SwaggerCsrf(SwaggerUiConfigProperties ui, SwaggerUiOAuthProperties oauth,
            SwaggerWelcomeCommon welcome, ObjectMapperProvider mapper) {
        super(ui, oauth, welcome, mapper);
    }

    @Override
    public Resource transform(HttpServletRequest request, Resource resource,
            ResourceTransformerChain chain) throws IOException {
        Resource result = super.transform(request, resource, chain);
        if (!"swagger-initializer.js".equals(resource.getFilename())) {
            return result;
        }

        // La sesión puede cambiar después del login o logout. Pide un token en cada escritura.
        String script = result.getContentAsString(StandardCharsets.UTF_8).replace("SwaggerUIBundle({", """
                SwaggerUIBundle({
                  requestInterceptor: async (req) => {
                    const url = new URL(req.url, location.href);
                    const api = new URL('../api/', location.href);
                    if (url.origin === api.origin && url.pathname.startsWith(api.pathname)
                        && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
                      const response = await fetch(new URL('csrf', api), {cache: 'no-store'});
                      if (!response.ok) throw new Error('No se pudo obtener el token CSRF');
                      const {headerName, token} = await response.json();
                      req.headers[headerName] = token;
                    }
                    return req;
                  },
                """);
        return new TransformedResource(resource, script.getBytes(StandardCharsets.UTF_8));
    }
}
