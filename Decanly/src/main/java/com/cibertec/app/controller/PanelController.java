package com.cibertec.app.controller;

import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import com.cibertec.app.dto.CatalogoApi.*;
import com.cibertec.app.dto.ProductoFotosFormulario;
import com.cibertec.app.entity.Pack;
import com.cibertec.app.entity.Producto;
import com.cibertec.app.service.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class PanelController {
    private final ProductoService productos;
    private final PromocionService promociones;
    private final CatalogoService catalogo;

    @InitBinder("fotosForm")
    public void configurarFotos(WebDataBinder binder) {
        binder.setAutoGrowCollectionLimit(6);
        binder.setAllowedFields("editada", "fotoInicial", "archivoInicial", "galeria[*].id", "galeria[*].orden", "galeria[*].archivo", "galeria[*].quitar",
                "tamanos[0].origen", "tamanos[0].archivo", "tamanos[1].origen", "tamanos[1].archivo",
                "tamanos[2].origen", "tamanos[2].archivo");
    }

    @InitBinder("producto")
    public void configurarFormularioProducto(WebDataBinder binder) {

        binder.setAutoGrowCollectionLimit(3);

        binder.setAllowedFields("nombre", "marca.id", "publico", "ocasion", "notas", "descuento", "version",
                "presentaciones[0].precio", "presentaciones[0].stock", "presentaciones[1].precio",
                "presentaciones[1].stock", "presentaciones[2].precio", "presentaciones[2].stock");
    }

    @InitBinder("pack")
    public void configurarFormularioPromocion(WebDataBinder binder) {
        binder.setAllowedFields(
                "nombre", "descripcion", "etiqueta", "version", "descuento", "mlPredeterminado", "tamanos");
    }

    @GetMapping("/productos")
    public List<ProductoAdmin> listar(@RequestParam(defaultValue = "") String q) {
        return catalogo.listar(q, "", "", "", "featured", false).stream().map(ProductoAdmin::de).toList();
    }

    @GetMapping("/productos/{id}")
    public Map<String, Object> editar(@PathVariable Long id) {
        var p = catalogo.buscar(id);
        if (p == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return Map.of("datos", ProductoAdmin.de(p), "fotos", ProductoFotosFormulario.desde(p, catalogo.galeria(id)));
    }

    @PostMapping(value = {"/productos", "/productos/{id}"}, consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@PathVariable(required = false) Long id, @ModelAttribute("producto") Producto producto,
            @ModelAttribute("fotosForm") ProductoFotosFormulario fotos,
            @RequestParam(required = false) MultipartFile foto,
            @RequestParam(required = false) List<MultipartFile> fotosGaleria,
            @RequestParam(required = false) List<Long> eliminarImagenes) {
        if (id == null) productos.guardar(producto, foto, fotosGaleria, fotos);
        else productos.actualizar(id, producto, foto, fotosGaleria, eliminarImagenes, fotos);
    }

    public record Estado(Integer version, Boolean activo) {
        public Estado {
            if (version == null || activo == null) throw new IllegalArgumentException("Indica la versión y el estado.");
        }
    }

    @PatchMapping("/productos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarProducto(@PathVariable Long id, @RequestBody Estado estado) {
        productos.cambiarEstado(id, estado.version(), estado.activo());
    }

    @GetMapping("/packs")
    public List<PackAdmin> listarPacks() {
        int descuento = catalogo.descuentoPack();
        return promociones.listar().stream().map(p -> PackAdmin.de(p, descuento)).toList();
    }

    @GetMapping("/packs/{id}")
    public PackAdmin editarPack(@PathVariable Long id) {
        var pack = catalogo.buscarPack(id);
        if (pack == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return PackAdmin.de(pack, catalogo.descuentoPack());
    }

    @PostMapping(value = {"/packs", "/packs/{id}"}, consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardarPack(@PathVariable(required = false) Long id, @ModelAttribute("pack") Pack pack,
            @RequestParam List<Long> productoIds, @RequestParam List<Integer> ml,
            @RequestParam List<Integer> cantidades, @RequestParam(required = false) MultipartFile foto,
            @RequestParam(defaultValue = "false") boolean quitarFoto) {
        promociones.guardar(id, pack, productoIds, ml, cantidades, foto, quitarFoto);
    }

    @PatchMapping("/packs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarPack(@PathVariable Long id, @RequestBody Estado estado) {
        promociones.cambiarEstado(id, estado.version(), estado.activo());
    }
}
