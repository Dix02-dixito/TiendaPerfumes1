package com.cibertec.app.controller;

import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.*;
import com.cibertec.app.dto.BannerFormulario;
import com.cibertec.app.service.BannerService;

@RestController
@RequestMapping("/api/admin/banner")
@RequiredArgsConstructor
public class BannerController {
    private final BannerService banners;

    @InitBinder("bannerForm")
    void formulario(WebDataBinder binder) {
        binder.setAutoGrowCollectionLimit(3);
        binder.setAllowedFields("cantidad", "version", "paneles[*].id", "paneles[*].orden",
                "paneles[*].productoId", "paneles[*].descripcion", "paneles[*].etiqueta", "paneles[*].titulo",
                "paneles[*].textoEnlace", "paneles[*].imagen", "paneles[*].imagenMovil", "paneles[*].quitarMovil");
    }

    @GetMapping
    public Map<String, Object> consultar() {
        return Map.of("banner", banners.consultar(), "productos", banners.opciones());
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@ModelAttribute("bannerForm") BannerFormulario form) {
        banners.guardar(form);
    }
}
