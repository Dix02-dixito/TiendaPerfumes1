package com.cibertec.app.controller;

import com.cibertec.app.entity.Imagen;

import com.cibertec.app.repository.ImagenRepository;
import com.cibertec.app.service.ImagenesOptimizadas;
import java.time.Duration;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.context.request.WebRequest;

@RestController
public class ImagenController {
	private final ImagenRepository imagenes;
	private final ImagenesOptimizadas optimizadas;

	public ImagenController(ImagenRepository imagenes, ImagenesOptimizadas optimizadas) {
		this.imagenes = imagenes;
		this.optimizadas = optimizadas;
	}

	@GetMapping({"/api/imagenes/{id}", "/imagenes/{id}"})
	public ResponseEntity<Resource> imagen(@PathVariable Long id, WebRequest request) {
		var metadatos = imagenes.buscarMetadatos(id).orElse(null);
		if (metadatos == null)
			return ResponseEntity.notFound().build();
		var version = "image/svg+xml".equals(metadatos.getTipoMime())
				? optimizadas.buscar(metadatos.getSha256()) : java.util.Optional.<ImagenesOptimizadas.Version>empty();
		String hash = version.map(ImagenesOptimizadas.Version::sha256).orElse(metadatos.getSha256());
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.parseMediaType(metadatos.getTipoMime()));
		headers.set("X-Content-Type-Options", "nosniff");
		headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
		headers.setCacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic());
		if (hash != null && hash.matches("[a-fA-F0-9]{64}")) {
			headers.setETag("\"" + hash + "\"");
			if (request.checkNotModified(headers.getETag()))
				return ResponseEntity.status(HttpStatus.NOT_MODIFIED).headers(headers).build();
		}
		if (version.isPresent())
			return ResponseEntity.ok().headers(headers).body(version.get().archivo());

		// Subidas nuevas y fotografías sin copia optimizada siguen sirviéndose desde MySQL.
		Imagen original = imagenes.findById(id).orElse(null);
		if (original == null)
			return ResponseEntity.notFound().build();
		return ResponseEntity.ok().headers(headers).body(new ByteArrayResource(original.getContenido()));
	}
}
