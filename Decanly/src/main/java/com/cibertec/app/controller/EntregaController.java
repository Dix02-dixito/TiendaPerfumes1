package com.cibertec.app.controller;

import java.math.BigDecimal;
import java.util.*;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.WebUtils;
import com.cibertec.app.dto.*;
import com.cibertec.app.entity.CarritoItem;
import com.cibertec.app.repository.PuntoEntregaRepository;
import com.cibertec.app.repository.PresentacionRepository;
import com.cibertec.app.service.PedidoService;
import com.cibertec.app.service.WhatsAppService;

@RestController
@RequestMapping("/api/carrito/entrega")
@RequiredArgsConstructor
public class EntregaController {
    private final PuntoEntregaRepository puntos;
    private final PresentacionRepository presentaciones;
    private final PedidoService pedidos;
    private final WhatsAppService whatsapp;

    public record Punto(Long id, String nombre, String referencia) {}
    public record Solicitud(EntregaFormulario datos, BigDecimal totalVisto) {}

    @GetMapping
    public Map<String, Object> elegir(HttpSession session) {
        var items = CarritoController.items(session);
        var activos = puntos.findByActivoTrueOrderByOrdenAscIdAsc().stream()
                .map(p -> new Punto(p.getId(), p.getNombre(), p.getReferencia())).toList();
        var ids = items.stream().map(CarritoItem::getProductoId).distinct().toList();
        Map<Long, Map<Integer, Long>> fotos = new HashMap<>();
        if (!ids.isEmpty()) {
            for (var foto : presentaciones.fotosDeProductos(ids))
                fotos.computeIfAbsent(foto.getProductoId(), id -> new HashMap<>()).put(foto.getMl(), foto.getImagenId());
        }
        return Map.of("puntos", activos, "fotosPorTamano", fotos, "carrito", CarritoController.Resumen.de(items));
    }

    @PostMapping
    public Map<String, String> confirmar(@RequestBody Solicitud solicitud, HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            var items = CarritoController.items(session);
            var datos = solicitud.datos();
            if (datos == null || items.isEmpty()) throw new IllegalArgumentException("Faltan datos de entrega o productos.");
            if (solicitud.totalVisto() == null || solicitud.totalVisto().compareTo(ResumenCarrito.de(items).total()) != 0)
                throw new IllegalArgumentException("Tu carrito cambió. Revisa el importe y confirma tu pedido.");
            var entrega = EntregaElegida.desde(datos, puntos);
            var pedido = pedidos.prepararSolicitud(entrega, datos.isAceptaTerminos(), items);
            return Map.of("url", whatsapp.crearEnlace(pedido));
        }
    }
}
