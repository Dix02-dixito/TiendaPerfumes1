package com.cibertec.app.dto;

import java.util.List;

public record BannerVista(int cantidad, boolean publicado, long version, List<Panel> paneles) {
    public List<Panel> visibles() { return paneles.stream().limit(cantidad).toList(); }

    public record Panel(Integer id, int orden, Long imagenId, Long imagenMovilId,
            Long productoId, Boolean productoActivo, String productoNombre,
            String descripcion, String etiqueta, String titulo, String textoEnlace) {
        public boolean tieneTexto() {
            return !etiqueta.isBlank() || !titulo.isBlank() || !textoEnlace.isBlank();
        }
        public boolean enlaceProducto() { return productoId != null && Boolean.TRUE.equals(productoActivo); }
    }
    public record ProductoOpcion(Long id, String nombre, boolean activo) {}
}
