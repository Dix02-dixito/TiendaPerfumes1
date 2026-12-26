package com.cibertec.app.dto;

import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.springframework.web.multipart.MultipartFile;

@Getter @Setter
public class BannerFormulario {
    private Integer cantidad = 3;
    private Long version;
    private List<Panel> paneles = new ArrayList<>();

    public static BannerFormulario desde(BannerVista vista) {
        var form = new BannerFormulario();
        form.setCantidad(vista.cantidad()); form.setVersion(vista.version());
        for (var actual : vista.paneles()) {
            var p = new Panel();
            p.setId(actual.id()); p.setOrden(actual.orden()); p.setProductoId(actual.productoId());
            p.setDescripcion(actual.descripcion()); p.setEtiqueta(actual.etiqueta());
            p.setTitulo(actual.titulo()); p.setTextoEnlace(actual.textoEnlace());
            form.paneles.add(p);
        }
        return form;
    }

    @Getter @Setter
    public static class Panel {
        private Integer id;
        private Integer orden;
        private Long productoId;
        private String descripcion = "";
        private String etiqueta = "";
        private String titulo = "";
        private String textoEnlace = "";
        private MultipartFile imagen;
        private MultipartFile imagenMovil;
        private boolean quitarMovil;
    }
}
