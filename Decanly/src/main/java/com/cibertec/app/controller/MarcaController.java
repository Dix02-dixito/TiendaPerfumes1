package com.cibertec.app.controller;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import com.cibertec.app.dto.CatalogoApi.MarcaDto;
import com.cibertec.app.service.MarcaService;

@RestController
@RequestMapping("/api/admin/marcas")
@RequiredArgsConstructor
public class MarcaController {
    private final MarcaService marcas;
    public record Datos(String nombre) {}

    @GetMapping
    public List<MarcaDto> listar() {
        return marcas.listar().stream().map(MarcaDto::de).toList();
    }

    @PostMapping({"", "/{id}"})
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@PathVariable(required = false) Long id, @RequestBody Datos datos) {
        marcas.guardar(id, datos.nombre());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long id) {
        marcas.eliminar(id);
    }
}
