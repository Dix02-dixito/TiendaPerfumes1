package com.cibertec.app.service;
import com.cibertec.app.dto.ColeccionFormulario;
import com.cibertec.app.entity.ColeccionInicio;
import com.cibertec.app.repository.*;
import java.util.*;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ColeccionService {
    private final ColeccionInicioRepository colecciones;
    private final ProductoRepository productos;
    private final ImagenBannerService imagenes;
    private final BannerPanelRepository limpieza;
    public ColeccionService(ColeccionInicioRepository colecciones, ProductoRepository productos, ImagenBannerService imagenes, BannerPanelRepository limpieza) {
        this.colecciones=colecciones; this.productos=productos; this.imagenes=imagenes; this.limpieza=limpieza;
    }
    @Transactional(readOnly=true) public ColeccionInicio consultar() {
        return colecciones.findById(1).orElseGet(ColeccionInicio::new);
    }
    @Transactional(readOnly=true) public Long destino(ColeccionInicio c) {
        Long id=c.getProductoId();
        return id != null && productos.existsByIdAndActivoTrue(id) ? id : null;
    }
    @Transactional public void guardar(ColeccionFormulario f) {
        var c=colecciones.bloquear().orElseThrow(() -> new IllegalStateException("Falta la actualización de la colección."));
        if (!Objects.equals(c.getVersion(),f.getVersion())) throw new OptimisticLockingFailureException("La colección cambió. Recarga antes de guardar.");
        c.setEtiqueta(texto(f.getEtiqueta(),60,"frase superior",false));
        c.setTitulo(texto(f.getTitulo(),160,"título",true));
        c.setTituloMovil(texto(f.getTituloMovil(),160,"título de celular",false));
        c.setDescripcion(texto(f.getDescripcion(),400,"descripción",true));
        c.setTextoEnlace(texto(f.getTextoEnlace(),40,"texto del botón",true));
        c.setAlternativa(texto(f.getAlternativa(),160,"descripción de la imagen",true));
        if (f.getProductoId()!=null && !productos.existsByIdAndActivoTrue(f.getProductoId()))
            throw new IllegalArgumentException("Selecciona un perfume activo o el catálogo.");
        c.setProductoId(f.getProductoId());
        if (f.isQuitarMovil() && f.getImagenMovil()!=null && !f.getImagenMovil().isEmpty())
            throw new IllegalArgumentException("Elige reemplazar o quitar la imagen de celular.");
        Set<Long> anteriores=new HashSet<>();
        if (f.getImagen()!=null && !f.getImagen().isEmpty()) {
            anteriores.add(c.getImagenId()); c.setImagenId(imagenes.guardar(f.getImagen()).getId());
        }
        if (f.getImagenMovil()!=null && !f.getImagenMovil().isEmpty()) {
            anteriores.add(c.getImagenMovilId()); c.setImagenMovilId(imagenes.guardar(f.getImagenMovil()).getId());
        } else if (f.isQuitarMovil()) { anteriores.add(c.getImagenMovilId()); c.setImagenMovilId(null); }
        if(c.getImagenMovilId()!=null && c.getImagenId()==null)
            throw new IllegalArgumentException("Sube primero la imagen principal antes de añadir una versión móvil.");
        colecciones.flush();
        for (Long id:anteriores) if(id!=null) limpieza.eliminarImagenSinUso(id);
    }
    private String texto(String s,int max,String campo,boolean obligatorio) {
        s=s==null?"":s.strip();
        if(s.length()>max || (obligatorio && s.isBlank()))
            throw new IllegalArgumentException("Revisa " + campo + ": " + (obligatorio?"es obligatorio y ":"") + "permite hasta " + max + " caracteres.");
        return s;
    }
}
