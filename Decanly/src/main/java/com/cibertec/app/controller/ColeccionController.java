package com.cibertec.app.controller;

import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.*;
import com.cibertec.app.dto.ColeccionFormulario;
import com.cibertec.app.service.BannerService;
import com.cibertec.app.service.ColeccionService;

@RestController
@RequestMapping("/api/admin/coleccion")
@RequiredArgsConstructor
public class ColeccionController {
    private final ColeccionService coleccion;
    private final BannerService banners;

    @InitBinder("coleccionForm") void campos(WebDataBinder b) {
        b.setAllowedFields("version","etiqueta","titulo","tituloMovil","descripcion","textoEnlace","alternativa","productoId","imagen","imagenMovil","quitarMovil");
    }

    @GetMapping
    public Map<String, Object> consultar() {
        return Map.of("coleccion", coleccion.consultar(), "productos", banners.opciones());
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@ModelAttribute("coleccionForm") ColeccionFormulario form) {
        coleccion.guardar(form);
    }
}
