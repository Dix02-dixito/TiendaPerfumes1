package com.cibertec.app.controller;

import java.util.List;
import java.util.function.UnaryOperator;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.WebUtils;
import com.cibertec.app.dto.*;
import com.cibertec.app.service.CarritoService;
import com.cibertec.app.service.PackPersonalizadoService;

@RestController
@RequestMapping("/api/pack-personalizado")
@RequiredArgsConstructor
public class PackPersonalizadoController {
    private final PackPersonalizadoService packs;
    private final CarritoService carrito;

    public record Seleccion(Long productoId, Integer ml) {}

    private List<SeleccionPack> seleccion(HttpSession session) {
        if (session.getAttribute("seleccionPack") instanceof List<?> items)
            return items.stream().map(SeleccionPack.class::cast).toList();
        return List.of();
    }

    @GetMapping
    public ResumenPack ver(HttpSession session) {
        return packs.resumir(seleccion(session));
    }

    private ResumenPack cambiar(HttpSession session, UnaryOperator<List<SeleccionPack>> cambio) {
        synchronized (WebUtils.getSessionMutex(session)) {
            var resultado = cambio.apply(seleccion(session));
            var resumen = packs.resumir(resultado);
            session.setAttribute("seleccionPack", List.copyOf(resultado));
            return resumen;
        }
    }

    @PostMapping
    public ResumenPack agregar(@RequestBody Seleccion p, HttpSession session) {
        return cambiar(session, lista -> packs.agregar(p.productoId(), p.ml(), lista));
    }

    @DeleteMapping("/{productoId}")
    public ResumenPack quitar(@PathVariable Long productoId, HttpSession session) {
        return cambiar(session, lista -> packs.quitar(productoId, lista));
    }

    @PostMapping("/carrito")
    public CarritoController.Resumen agregarAlCarrito(HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            var resultado = carrito.agregarPackPersonalizado(seleccion(session), CarritoController.items(session));
            session.setAttribute("carrito", resultado);
            session.removeAttribute("seleccionPack");
            return CarritoController.Resumen.de(resultado);
        }
    }
}
