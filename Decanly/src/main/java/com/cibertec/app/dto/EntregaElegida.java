package com.cibertec.app.dto;

import com.cibertec.app.repository.PuntoEntregaRepository;

public record EntregaElegida(String modalidad, String nombre, String telefono, String destino, String dni) {
    public static EntregaElegida desde(EntregaFormulario f, PuntoEntregaRepository puntos) {
        if (f.getModalidad() == null) throw new IllegalArgumentException("Elige cómo recibir tu pedido.");
        return switch (f.getModalidad()) {
            case LIMA -> {
                String celular = texto(f.getTelefono(), 9, 16, "un número de celular válido");
                if (!celular.matches("\\+?[0-9]{9,15}")) throw new IllegalArgumentException("Revisa el número de celular.");
                yield new EntregaElegida("Delivery en Lima", texto(f.getNombreCliente(), 2, 120, "tu nombre"),
                        celular, texto(f.getDireccion(), 5, 250, "tu dirección"), null);
            }
            case SHALOM -> {
                String dni = texto(f.getDni(), 8, 8, "tu DNI de ocho dígitos");
                if (!dni.matches("[0-9]{8}")) throw new IllegalArgumentException("El DNI debe tener ocho dígitos.");
                yield new EntregaElegida("Delivery Shalom", texto(f.getNombreCliente(), 2, 120, "tu nombre completo"),
                        null, texto(f.getAgencia(), 2, 160, "la sede y ciudad de la agencia Shalom"), dni);
            }
            case CONTRA_ENTREGA -> {
                if (f.getPuntoId() == null) throw new IllegalArgumentException("Elige un punto de contra entrega.");
                var punto = puntos.findByIdAndActivoTrue(f.getPuntoId())
                        .orElseThrow(() -> new IllegalArgumentException("Este punto ya no está disponible. Elige otro."));
                yield new EntregaElegida("Contra entrega", null, null, punto.descripcion(), null);
            }
        };
    }

    private static String texto(String valor, int min, int max, String campo) {
        String limpio = valor == null ? "" : valor.strip();
        if (limpio.length() < min || limpio.length() > max || limpio.chars().anyMatch(Character::isISOControl))
            throw new IllegalArgumentException("Ingresa " + campo + ".");
        return limpio;
    }
}
