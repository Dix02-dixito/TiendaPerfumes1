package com.cibertec.app.controller;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.UnaryOperator;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.WebUtils;
import com.cibertec.app.dto.CatalogoApi.*;
import com.cibertec.app.dto.ResumenCarrito;
import com.cibertec.app.entity.CarritoItem;
import com.cibertec.app.service.*;

@RestController
@RequestMapping("/api/carrito")
@RequiredArgsConstructor
public class CarritoController {
    private final CarritoService carrito;
    private final CatalogoService catalogo;

    public record Producto(Long productoId, Integer ml, Integer cantidad) {}
    public record Promocion(Long packId, Integer ml, Integer cantidad) {}
    public record Cambio(String accion) {}
    public record Sugerencia(Perfume producto, Tamano presentacion) {}
    public record Resumen(List<CarritoItem> items, int cantidad, BigDecimal subtotal, BigDecimal ahorro,
            BigDecimal total, boolean gratis, BigDecimal falta, int porcentaje) {
        static Resumen de(List<CarritoItem> items) {
            var r = ResumenCarrito.de(items);
            return new Resumen(items, items.stream().mapToInt(CarritoItem::getCantidad).sum(),
                    r.total().add(r.ahorro()), r.ahorro(), r.total(), r.gratis(), r.falta(), r.porcentaje());
        }
    }
    public record Vista(Resumen carrito, List<Sugerencia> sugerencias) {}

    static List<CarritoItem> items(HttpSession session) {
        if (session.getAttribute("carrito") instanceof List<?> lista)
            return lista.stream().map(CarritoItem.class::cast).toList();
        return List.of();
    }

    @GetMapping
    public Vista consultar(HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            var items = items(session);
            if (items.isEmpty()) return new Vista(Resumen.de(items), List.of());
            var ids = Sugerencias.enCarrito(items);
            var portadas = catalogo.portadas(ids);
            for (var item : items) {
                Long imagen = portadas.get(item.getProductoId());
                if (imagen != null) item.setImagenId(imagen);
            }
            var activos = catalogo.listar("", "", "", "", "featured", true);
            var referencia = activos.stream().filter(p -> ids.contains(p.getId())).toList();
            var sugerencias = Sugerencias.paraCarrito(activos, referencia, ids, ThreadLocalRandom.current())
                    .stream().map(v -> new Sugerencia(Perfume.de(v.getProducto()), Tamano.de(v))).toList();
            return new Vista(Resumen.de(items), sugerencias);
        }
    }

    private Resumen modificar(HttpSession session, UnaryOperator<List<CarritoItem>> cambio) {
        synchronized (WebUtils.getSessionMutex(session)) {
            var resultado = cambio.apply(items(session));
            session.setAttribute("carrito", resultado);
            return Resumen.de(resultado);
        }
    }

    @PostMapping("/productos")
    public Resumen agregar(@RequestBody Producto p, HttpSession session) {
        return modificar(session, items -> carrito.agregarProducto(p.productoId(), p.ml(),
                p.cantidad() == null ? 1 : p.cantidad(), items));
    }

    @PostMapping("/promociones")
    public Resumen promocion(@RequestBody Promocion p, HttpSession session) {
        return modificar(session, items -> carrito.agregarPromocion(p.packId(), p.ml(),
                p.cantidad() == null ? 1 : p.cantidad(), items));
    }

    @PatchMapping("/lineas/{lineaId}")
    public Resumen editar(@PathVariable String lineaId, @RequestBody Cambio cambio, HttpSession session) {
        return modificar(session, items -> carrito.modificarLinea(lineaId, cambio.accion(), items));
    }

    @DeleteMapping
    public Resumen vaciar(HttpSession session) {
        return modificar(session, items -> List.of());
    }
}
