package com.cibertec.app.controller;

import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import com.cibertec.app.dto.CatalogoApi.ProductoAdmin;
import com.cibertec.app.service.EscaparateService;

@RestController
@RequestMapping("/api/admin/escaparate")
@RequiredArgsConstructor
public class EscaparateController {
    private final EscaparateService escaparate;

    public record Movimiento(Long productoId, Integer posicion, Long version) {}
    public record Orden(List<Long> productoIds, List<Integer> posiciones, Long version) {}
    public record Destacados(List<Long> productoIds, Long version) {}

    @GetMapping
    public Map<String, Object> consultar() {
        var vista = escaparate.consultar();
        return Map.of("version", vista.version(), "destacados", vista.destacados(),
                "productos", vista.productos().stream().map(ProductoAdmin::de).toList());
    }

    @PatchMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void mover(@RequestBody Movimiento m) {
        escaparate.mover(m.productoId(), m.posicion(), m.version());
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@RequestBody Orden orden) {
        escaparate.guardarOrden(orden.productoIds(), orden.posiciones(), orden.version());
    }

    @PutMapping("/destacados")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void destacados(@RequestBody Destacados d) {
        escaparate.destacados(d.productoIds(), d.version());
    }
}
