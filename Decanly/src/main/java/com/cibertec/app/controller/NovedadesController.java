package com.cibertec.app.controller;

import java.util.Arrays;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.cibertec.app.service.BannerService;
import com.cibertec.app.service.NovedadesService;

@RestController
@RequestMapping("/api/admin/novedades")
@RequiredArgsConstructor
public class NovedadesController {
    private final NovedadesService novedades;
    private final BannerService banners;

    @GetMapping
    public Map<String, Object> consultar() {
        return Map.of("edicion", novedades.consultar(), "productos", banners.opciones());
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@RequestParam(required = false) Long primero, @RequestParam(required = false) Long segundo,
            @RequestParam(required = false) Long tercero, @RequestParam(required = false) Long cuarto,
            @RequestParam(defaultValue = "0") int favorito, @RequestParam(required = false) MultipartFile portada,
            @RequestParam(defaultValue = "false") boolean quitar, @RequestParam(defaultValue = "") String textoPortada,
            @RequestParam long version) {
        novedades.guardar(Arrays.asList(primero, segundo, tercero, cuarto), favorito, portada, quitar, textoPortada, version);
    }
}
