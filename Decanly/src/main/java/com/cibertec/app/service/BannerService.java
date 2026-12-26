package com.cibertec.app.service;

import com.cibertec.app.dto.*;
import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import jakarta.persistence.EntityManager;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class BannerService {
    private final BannerConfiguracionRepository configuraciones;
    private final BannerPanelRepository paneles;
    private final ProductoRepository productos;
    private final ImagenBannerService imagenes;
    private final EntityManager entidades;

    public BannerService(BannerConfiguracionRepository configuraciones, BannerPanelRepository paneles,
            ProductoRepository productos, ImagenBannerService imagenes, EntityManager entidades) {
        this.configuraciones = configuraciones; this.paneles = paneles; this.productos = productos;
        this.imagenes = imagenes; this.entidades = entidades;
    }

    @Transactional(readOnly = true)
    public BannerVista consultar() {
        var c = configuraciones.findById(1).orElseThrow(() -> new IllegalStateException("Falta la migración del banner."));
        return new BannerVista(c.getCantidad(), c.isPublicado(), c.getVersion(), paneles.vistas());
    }

    @Transactional(readOnly = true)
    public List<BannerVista.ProductoOpcion> opciones() { return paneles.opciones(); }

    @Transactional
    public void guardar(BannerFormulario form) {
        if (form.getCantidad() == null || form.getCantidad() < 1 || form.getCantidad() > 3)
            throw new IllegalArgumentException("Elige 1, 2 o 3 imágenes.");
        if (form.getPaneles() == null || form.getPaneles().size() != 3 || form.getPaneles().contains(null))
            throw new IllegalArgumentException("El formulario debe conservar las tres posiciones del banner.");
        Set<Integer> ids = new HashSet<>(), ordenes = new HashSet<>();
        for (var p : form.getPaneles()) { ids.add(p.getId()); ordenes.add(p.getOrden()); }
        if (!ids.equals(Set.of(1,2,3)) || !ordenes.equals(Set.of(1,2,3)))
            throw new IllegalArgumentException("Asigna las posiciones 1, 2 y 3 sin repetirlas.");
        var config = configuraciones.bloquear().orElseThrow();
        if (!Objects.equals(config.getVersion(), form.getVersion()))
            throw new OptimisticLockingFailureException("El banner cambió en otra sesión. Recarga la página antes de guardar.");
        var actuales = paneles.findAll().stream().collect(Collectors.toMap(BannerPanel::getId, p -> p));
        Set<Long> anteriores = new HashSet<>();
        for (var dato : form.getPaneles()) {
            BannerPanel p = actuales.get(dato.getId());
            if (p == null) throw new IllegalStateException("Faltan posiciones del banner.");
            boolean visible = dato.getOrden() <= form.getCantidad();
            String descripcion = texto(dato.getDescripcion(),160,"descripción");
            String etiqueta = texto(dato.getEtiqueta(),60,"frase breve");
            String titulo = texto(dato.getTitulo(),100,"título");
            String enlace = texto(dato.getTextoEnlace(),40,"texto del enlace");
            Producto producto = dato.getProductoId() == null ? null : productos.findById(dato.getProductoId())
                    .orElseThrow(() -> new IllegalArgumentException("El perfume seleccionado ya no existe."));
            if (visible && (producto == null || !producto.isActivo()))
                throw new IllegalArgumentException("Selecciona un perfume activo para la posición " + dato.getOrden() + ".");
            if (visible && descripcion.isBlank())
                throw new IllegalArgumentException("Añade una descripción de la imagen en la posición " + dato.getOrden() + ".");
            if (visible && p.getImagen() == null && !nueva(dato.getImagen()))
                throw new IllegalArgumentException("Sube la imagen principal de la posición " + dato.getOrden() + ".");
            if (nueva(dato.getImagenMovil()) && dato.isQuitarMovil())
                throw new IllegalArgumentException("Elige reemplazar o quitar la imagen de celular, no ambas opciones.");
            if (nueva(dato.getImagen())) {
                anterior(anteriores,p.getImagen()); p.setImagen(imagenes.guardar(dato.getImagen()));
            }
            if (nueva(dato.getImagenMovil())) {
                anterior(anteriores,p.getImagenMovil()); p.setImagenMovil(imagenes.guardar(dato.getImagenMovil()));
            } else if (dato.isQuitarMovil()) {
                anterior(anteriores,p.getImagenMovil()); p.setImagenMovil(null);
            }
            p.setOrden(dato.getOrden()); p.setProducto(producto); p.setDescripcion(descripcion);
            p.setEtiqueta(etiqueta); p.setTitulo(titulo); p.setTextoEnlace(enlace);
        }
        config.setCantidad(form.getCantidad()); config.setPublicado(true);
        // La versión también avanza cuando solo cambian imágenes o textos de los paneles.
        entidades.lock(config, jakarta.persistence.LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        entidades.flush();
        for (Long id : anteriores) paneles.eliminarImagenSinUso(id);
    }

    private void anterior(Set<Long> ids, Imagen imagen) { if (imagen != null) ids.add(imagen.getId()); }
    private boolean nueva(MultipartFile f) { return f != null && !f.isEmpty(); }
    private String texto(String s, int maximo, String campo) {
        String valor = s == null ? "" : s.strip();
        if (valor.length() > maximo) throw new IllegalArgumentException("El campo " + campo + " permite hasta " + maximo + " caracteres.");
        return valor;
    }
}
