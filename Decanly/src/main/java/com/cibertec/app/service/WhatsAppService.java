package com.cibertec.app.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.cibertec.app.entity.Pedido;
import com.cibertec.app.dto.ResumenCarrito;

@Service
public class WhatsAppService {

    private final String numero;

    public WhatsAppService(
            @Value("${decanly.whatsapp.numero}") String numero) {

        if (!numero.matches("[1-9][0-9]{7,14}")) {
            throw new IllegalArgumentException(
                    "Configura el número de WhatsApp con código de país, "
                    + "sin espacios ni el símbolo +.");
        }

        this.numero = numero;
    }

    public String crearEnlace(Pedido pedido) {

        String productos = pedido.getDetalles().stream()
                .map(d -> "* " + (d.getPackSolicitud() == null ? "" : d.getPackSolicitud() + " · ")
                        + d.getNombrePerfume() + " — " + d.getMl() + " ml × " + d.getCantidad()
                        + (d.getPrecio() == null ? "" : " · S/ " + d.getSubtotal().setScale(2)))
                .collect(Collectors.joining("\n"));
        var mensaje = new StringBuilder("¡Hola! Quiero consultar esta selección de Decanly\n\n")
                .append(productos).append("\n\n");
        if (pedido.getDescuentoPedido() != null && pedido.getDescuentoPedido().signum() > 0) {
            mensaje.append("Subtotal antes de descuentos: S/ ").append(pedido.getSubtotalPedido().setScale(2))
                    .append("\nDescuentos aplicados: S/ ").append(pedido.getDescuentoPedido().setScale(2)).append("\n");
        }
        mensaje.append("Total de productos: S/ ").append(pedido.getTotalPedido().setScale(2))
                .append("\nEnvío: ").append(ResumenCarrito.envioGratis(pedido.getTotalPedido())
                        ? "Gratis" : "Costo por confirmar con el vendedor");
        var entrega = pedido.getEntrega();
        mensaje.append("\nModalidad: ").append(entrega == null ? "Delivery en Lima" : entrega.modalidad());
        if (pedido.getNombreCliente() != null) mensaje.append("\nNombre: ").append(pedido.getNombreCliente());
        if (pedido.getTelefono() != null) mensaje.append("\nCelular: ").append(pedido.getTelefono());
        if (entrega != null && entrega.dni() != null) mensaje.append("\nDNI: ").append(entrega.dni());
        mensaje.append("\nDestino: ").append(pedido.getDireccion())
                .append("\nAcepto los términos y condiciones. Quisiera confirmar disponibilidad.");
        return "https://wa.me/" + numero + "?text="
                + URLEncoder.encode(mensaje.toString(), StandardCharsets.UTF_8)
                        .replace("+", "%20");
    }
}