package com.cibertec.app.controller;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.WebUtils;
import com.cibertec.app.dto.PedidoFormulario;
import com.cibertec.app.entity.Pedido;
import com.cibertec.app.repository.PedidoRepository;
import com.cibertec.app.repository.PuntoEntregaRepository;
import com.cibertec.app.service.CatalogoService;
import com.cibertec.app.service.PedidoService;
import com.cibertec.app.validation.PedidoValidador;

@RestController
@RequestMapping("/api/admin/pedidos")
@RequiredArgsConstructor
public class PedidoController {
    private final PedidoService pedidos;
    private final PedidoRepository repositorio;
    private final CatalogoService catalogo;
    private final PuntoEntregaRepository puntos;

    public record Linea(String nombre, Integer ml, Integer cantidad, BigDecimal precio, BigDecimal subtotal) {}
    public record Venta(Long id, String nombreCliente, String telefono, String direccion, LocalDateTime fechaPedido,
            String estado, BigDecimal subtotal, BigDecimal descuento, BigDecimal total, boolean registroManual,
            LocalDateTime fechaRegistro, List<Linea> detalles) {
        static Venta de(Pedido p) {
            var lineas = p.getDetalles().stream().map(d -> new Linea(d.getNombrePerfume(), d.getMl(),
                    d.getCantidad(), d.getPrecio(), d.getSubtotal())).toList();
            return new Venta(p.getId(), p.getNombreCliente(), p.getTelefono(), p.getDireccion(), p.getFechaPedido(),
                    p.getEstadoPedido(), p.getSubtotalPedido(), p.getDescuentoPedido(), p.getTotalPedido(),
                    p.isRegistroManual(), p.getFechaRegistro(), lineas);
        }
    }

    @GetMapping
    public List<Venta> listado(@RequestParam(required = false) Long id, @RequestParam(defaultValue = "") String q) {
        return repositorio.buscar(id, q.trim()).stream().map(Venta::de).toList();
    }

    @GetMapping("/{id}")
    public Venta detalle(@PathVariable Long id) {
        var pedido = pedidos.buscar(id);
        if (pedido == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return Venta.de(pedido);
    }

    public record OpcionProducto(Long id, String nombre, List<OpcionPresentacion> presentaciones) {}
    public record OpcionPresentacion(Integer ml, BigDecimal precio, Integer stock) {}

    @GetMapping("/nuevo")
    public Map<String, Object> nuevo(HttpSession session) {
        var token = UUID.randomUUID().toString();
        synchronized (WebUtils.getSessionMutex(session)) {
            Set<String> tokens = tokens(session);
            if (tokens.size() >= 20) tokens.remove(tokens.iterator().next());
            tokens.add(token);
        }
        var opciones = catalogo.listar("", "", "", "", "", true).stream()
                .map(p -> new OpcionProducto(p.getId(), p.getNombre(), p.getPresentaciones().stream()
                        .map(v -> new OpcionPresentacion(v.getMl(), v.getPrecio(), v.getStock())).toList())).toList();
        return Map.of("token", token, "fechaPedido", LocalDate.now(PedidoValidador.ZONA_VENTA),
                "productos", opciones, "puntos", puntos.findByActivoTrueOrderByOrdenAscIdAsc());
    }

    @PostMapping
    public Map<String, Long> registrar(@RequestBody PedidoFormulario formulario, HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            if (!tokens(session).contains(formulario.getToken()))
                throw new IllegalArgumentException("El formulario venció. Abre un nuevo pedido.");
            // Un reintento del mismo formulario devuelve la venta ya registrada.
            var existente = repositorio.findByTokenRegistro(formulario.getToken());
            if (existente.isPresent()) return Map.of("id", existente.get().getId());
            if (formulario.getPuntoId() != null) {
                var punto = puntos.findByIdAndActivoTrue(formulario.getPuntoId())
                        .orElseThrow(() -> new IllegalArgumentException("El punto de contra entrega ya no está disponible."));
                formulario.setPuntoConfirmado("Contra entrega · " + punto.descripcion());
            }
            return Map.of("id", pedidos.registrarManual(formulario));
        }
    }

    @SuppressWarnings("unchecked")
    private Set<String> tokens(HttpSession session) {
        Set<String> tokens = (Set<String>) session.getAttribute("formulariosPedido");
        if (tokens == null) {
            tokens = new LinkedHashSet<>();
            session.setAttribute("formulariosPedido", tokens);
        }
        return tokens;
    }
}
