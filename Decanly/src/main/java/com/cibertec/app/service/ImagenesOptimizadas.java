package com.cibertec.app.service;

import java.io.IOException;
import java.util.Optional;
import java.util.Properties;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/** Copias sin pérdida del catálogo original; una foto nueva conserva su ruta habitual. */
@Component
public class ImagenesOptimizadas {
    private final Properties versiones = new Properties();

    public ImagenesOptimizadas() throws IOException {
        Resource indice = new ClassPathResource("imagenes-optimizadas/versiones.properties");
        if (indice.exists()) {
            try (var entrada = indice.getInputStream()) {
                versiones.load(entrada);
            }
        }
    }

    public Optional<Version> buscar(String sha256) {
        if (sha256 == null || !sha256.matches("[a-f0-9]{64}")) {
            return Optional.empty();
        }
        String version = versiones.getProperty(sha256);
        if (version == null || !version.matches("[a-f0-9]{64}")) {
            return Optional.empty();
        }
        Resource archivo = new ClassPathResource("imagenes-optimizadas/" + sha256 + ".svg");
        return archivo.exists() ? Optional.of(new Version(archivo, version)) : Optional.empty();
    }

    public record Version(Resource archivo, String sha256) { }
}
