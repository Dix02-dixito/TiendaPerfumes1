package com.cibertec.app.controller;

import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.cibertec.app.entity.PuntoEntrega;
import com.cibertec.app.repository.PuntoEntregaRepository;

@RestController
@RequestMapping("/api/admin/puntos-entrega")
@RequiredArgsConstructor
public class PuntosEntregaController {
    private final PuntoEntregaRepository puntos;
    public record Datos(Long version, String nombre, String referencia, int orden, boolean activo) {}

    @GetMapping
    public List<PuntoEntrega> listado() {
        return puntos.findAllByOrderByOrdenAscIdAsc();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long id, @RequestParam Long version) {
        if (puntos.eliminarVersion(id, version) != 1)
            throw new OptimisticLockingFailureException("El punto cambió.");
    }

    @PostMapping({"", "/{id}"})
    public PuntoEntrega guardar(@PathVariable(required = false) Long id, @RequestBody Datos datos) {
        var punto = id == null ? new PuntoEntrega() : puntos.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!Objects.equals(datos.version(), punto.getVersion()))
            throw new OptimisticLockingFailureException("Versión antigua");
        String nombre = Objects.toString(datos.nombre(), "").strip();
        String referencia = Objects.toString(datos.referencia(), "").strip();
        if (nombre.isEmpty() || nombre.length() > 80 || referencia.length() > 140 || datos.orden() < 1)
            throw new IllegalArgumentException("Revisa el nombre, la referencia y el orden del punto.");
        punto.setNombre(nombre);
        punto.setReferencia(referencia);
        punto.setOrden(datos.orden());
        punto.setActivo(datos.activo());
        return puntos.saveAndFlush(punto);
    }
}
