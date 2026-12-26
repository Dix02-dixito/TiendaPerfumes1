package com.cibertec.app.service;
import com.cibertec.app.dto.ProductoFotosFormulario;
import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FotosProductoService {
    private final ProductoImagenRepository galeria;
    private final ImagenService imagenes;
    private final BannerPanelRepository limpieza;
    private final jakarta.persistence.EntityManager entidades;
    public FotosProductoService(ProductoImagenRepository galeria, ImagenService imagenes, BannerPanelRepository limpieza, jakarta.persistence.EntityManager entidades) {
        this.galeria=galeria; this.imagenes=imagenes; this.limpieza=limpieza; this.entidades=entidades;
    }
    @Transactional
    public void guardar(Producto p, ProductoFotosFormulario f) {
        if(f==null || !f.isEditada()) return;
        if(f.getGaleria()==null || f.getGaleria().size()!=6 || f.getGaleria().contains(null)
                || f.getTamanos()==null || f.getTamanos().size()!=3 || f.getTamanos().contains(null))
            throw new IllegalArgumentException("El formulario debe conservar seis espacios de galería y tres tamaños.");
        var anteriores=galeria.findByProductoIdOrderByOrdenAsc(p.getId());
        Set<Long> idsAnteriores=new HashSet<>(); anteriores.forEach(g->idsAnteriores.add(g.getImagenId()));
        Set<Long> recibidos=new HashSet<>(); Set<Integer> ordenes=new HashSet<>();
        for(var foto:f.getGaleria()) {
            if(foto.getId()!=null && !recibidos.add(foto.getId())) throw new IllegalArgumentException("No repitas una imagen de la galería.");
            ordenes.add(foto.getOrden());
        }
        if(!recibidos.equals(idsAnteriores)) throw new IllegalArgumentException("Las fotografías cambiaron. Recarga el formulario.");
        if(!ordenes.equals(Set.of(1,2,3,4,5,6))) throw new IllegalArgumentException("Asigna posiciones del 1 al 6 sin repetir.");
        var indices=new ArrayList<Integer>(); for(int i=0;i<6;i++) indices.add(i);
        indices.sort(Comparator.comparing(i->f.getGaleria().get(i).getOrden()));
        String inicial=f.getFotoInicial();
        boolean subirInicial=f.getArchivoInicial()!=null && !f.getArchivoInicial().isEmpty();
        int indiceInicial=indices.get(0);
        if(inicial!=null && inicial.matches("galeria-[0-5]")) indiceInicial=Integer.parseInt(inicial.substring(8));
        else if(!"automatica".equals(inicial)) throw new IllegalArgumentException("Selecciona una foto inicial válida de este perfume.");
        var espacioInicial=f.getGaleria().get(indiceInicial);
        if(subirInicial && (espacioInicial.isQuitar() || (espacioInicial.getArchivo()!=null && !espacioInicial.getArchivo().isEmpty())))
            throw new IllegalArgumentException("Reemplaza la foto inicial desde un solo apartado y no la marques para quitar.");
        Set<Long> permitidas=new HashSet<>(idsAnteriores);
        permitidas.add(p.getImagen().getId());
        for(var v:p.getPresentaciones()) if(v.getImagenId()!=null) permitidas.add(v.getImagenId());
        Set<Long> limpiar=new HashSet<>(permitidas);
        List<Long> nuevas=new ArrayList<>();
        for(var foto:f.getGaleria()) {
            boolean subir=foto.getArchivo()!=null && !foto.getArchivo().isEmpty();
            if(foto.isQuitar() && subir) throw new IllegalArgumentException("Elige reemplazar o quitar una foto, no ambas opciones.");
            nuevas.add(foto.isQuitar()?null:subir?imagenes.guardar(foto.getArchivo()).getId():foto.getId());
        }
        if(!"automatica".equals(inicial) && !subirInicial && nuevas.get(indiceInicial)==null)
            throw new IllegalArgumentException("La foto inicial elegida está vacía o se va a quitar.");
        Long imagenInicial=subirInicial?imagenes.guardar(f.getArchivoInicial()).getId():null;
        if(subirInicial && nuevas.get(indiceInicial)==null) nuevas.set(indiceInicial,imagenInicial);
        for(int i=0;i<3;i++) {
            var dato=f.getTamanos().get(i);
            var v=p.buscarPresentacion(new int[]{3,5,10}[i]);
            String origen=dato.getOrigen();
            Long imagen=null;
            if(dato.getArchivo()!=null && !dato.getArchivo().isEmpty()) imagen=imagenes.guardar(dato.getArchivo()).getId();
            else if("portada".equals(origen)) imagen=p.getImagen().getId();
            else if(origen!=null && origen.matches("galeria-[0-5]")) {
                imagen=nuevas.get(Integer.parseInt(origen.substring(8)));
                if(imagen==null) throw new IllegalArgumentException("La fotografía elegida para "+v.getMl()+" ml está vacía o se va a quitar.");
            } else if(origen!=null && origen.matches("imagen-[0-9]+")) {
                try { imagen=Long.valueOf(origen.substring(7)); }
                catch(NumberFormatException ex) { throw new IllegalArgumentException("Fotografía inválida."); }
                if(!permitidas.contains(imagen) || (idsAnteriores.contains(imagen) && !nuevas.contains(imagen)))
                    throw new IllegalArgumentException("La fotografía del tamaño no pertenece al perfume o se va a quitar.");
            } else if(!"automatica".equals(origen)) throw new IllegalArgumentException("Selecciona una imagen válida para cada tamaño.");
            v.setImagenId(imagen);
        }
        // La inicial ocupa la primera relación de galería. Las fotos explícitas de tamaños se conservan.
        if(subirInicial) nuevas.set(indiceInicial,imagenInicial);
        if(subirInicial || !"automatica".equals(inicial)) {
            indices.remove(Integer.valueOf(indiceInicial)); indices.add(0,indiceInicial);
        }
        // Reconstituye las relaciones, sin duplicar ni modificar los archivos conservados.
        galeria.deleteAll(anteriores); galeria.flush();
        int orden=0;
        for(int i:indices) if(nuevas.get(i)!=null) {
            var foto=new ProductoImagen(); foto.setProductoId(p.getId()); foto.setImagenId(nuevas.get(i));
            foto.setOrden(orden++); foto.setDescripcion("Fotografía de "+p.getNombre()); galeria.save(foto);
        }
        entidades.flush();
        for(Long id:limpiar) limpieza.eliminarImagenSinUso(id);
    }

    public static Vista vista(Producto p,List<ProductoImagen> galeria) {
        Long base = galeria.isEmpty() ? (p.getImagen() == null ? null : p.getImagen().getId()) : galeria.get(0).getImagenId();
        var fotos=new LinkedHashMap<Long,Foto>();
        for(var g:galeria) fotos.putIfAbsent(g.getImagenId(),new Foto(g.getImagenId(),"Fotografía de "+p.getNombre()));
        if(base != null && fotos.isEmpty()) fotos.put(base,new Foto(base,"Fotografía de "+p.getNombre()));
        Map<Integer,Foto> tamanos=new LinkedHashMap<>();
        for(var v:p.getPresentaciones()) {
            Long id=v.getImagenId()==null?base:v.getImagenId();
            if (id == null) continue;
            var foto=new Foto(id,v.getImagenId()==null?"Fotografía de "+p.getNombre():"Presentación de "+v.getMl()+" ml");
            tamanos.put(v.getMl(),foto); fotos.putIfAbsent(id,foto);
        }
        return new Vista(fotos.get(base),new ArrayList<>(fotos.values()),tamanos);
    }
    public record Foto(Long id,String descripcion) {}
    public record Vista(Foto inicial,List<Foto> fotos,Map<Integer,Foto> tamanos) {}
}
