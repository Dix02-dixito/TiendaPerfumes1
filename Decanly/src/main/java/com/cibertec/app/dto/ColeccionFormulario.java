package com.cibertec.app.dto;
import com.cibertec.app.entity.ColeccionInicio;
import lombok.Getter;
import lombok.Setter;
import org.springframework.web.multipart.MultipartFile;

@Getter @Setter
public class ColeccionFormulario {
    private Long version;
    private String etiqueta, titulo, tituloMovil, descripcion, textoEnlace, alternativa;
    private Long productoId;
    private MultipartFile imagen, imagenMovil;
    private boolean quitarMovil;
    public static ColeccionFormulario desde(ColeccionInicio c) {
        var f = new ColeccionFormulario();
        f.version=c.getVersion(); f.etiqueta=c.getEtiqueta(); f.titulo=c.getTitulo(); f.tituloMovil=c.getTituloMovil();
        f.descripcion=c.getDescripcion(); f.textoEnlace=c.getTextoEnlace(); f.alternativa=c.getAlternativa(); f.productoId=c.getProductoId();
        return f;
    }
}
