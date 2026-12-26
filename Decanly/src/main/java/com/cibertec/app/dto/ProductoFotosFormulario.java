package com.cibertec.app.dto;
import com.cibertec.app.entity.*;
import java.util.*;
import lombok.Getter;
import lombok.Setter;
import org.springframework.web.multipart.MultipartFile;

@Getter @Setter
public class ProductoFotosFormulario {
    private boolean editada;
    private String fotoInicial = "automatica";
    private MultipartFile archivoInicial;
    private List<Foto> galeria = new ArrayList<>();
    private List<Tamano> tamanos = new ArrayList<>();
    public ProductoFotosFormulario() {
        for(int i=0;i<6;i++) { var foto=new Foto(); foto.setOrden(i+1); galeria.add(foto); }
        for(int i=0;i<3;i++) tamanos.add(new Tamano());
    }
    public static ProductoFotosFormulario desde(Producto p, List<ProductoImagen> fotos) {
        var f=new ProductoFotosFormulario(); f.editada=true;
        for(int i=0;i<fotos.size() && i<6;i++) f.galeria.get(i).setId(fotos.get(i).getImagenId());
        for(int i=0;i<3;i++) {
            var v=p.buscarPresentacion(new int[]{3,5,10}[i]);
            if(v==null || v.getImagenId()==null) continue;
            String origen="imagen-"+v.getImagenId();
            for(int n=0;n<f.galeria.size();n++) if(Objects.equals(v.getImagenId(),f.galeria.get(n).id)) origen="galeria-"+n;
            if(p.getImagen()!=null && Objects.equals(v.getImagenId(),p.getImagen().getId())) origen="portada";
            f.tamanos.get(i).setOrigen(origen);
        }
        return f;
    }
    @Getter @Setter public static class Foto {
        private Long id;
        private Integer orden;
        private MultipartFile archivo;
        private boolean quitar;
    }
    @Getter @Setter public static class Tamano {
        private String origen="automatica";
        private MultipartFile archivo;
    }
}
