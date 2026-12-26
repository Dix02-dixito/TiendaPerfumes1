package com.cibertec.app.controller;

import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.cibertec.app.dto.CatalogoApi.*;
import com.cibertec.app.dto.ResumenCarrito;
import com.cibertec.app.entity.CarritoItem;
import com.cibertec.app.entity.Pack;
import com.cibertec.app.service.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TiendaController {
    private final CatalogoService catalogo;
    private final BannerService banners;
    private final NovedadesService novedades;

    @GetMapping("/configuracion")
    public Map<String, Object> configuracion() {
        return Map.of("moneda", "PEN", "tamanos", List.of(3, 5, 10), "envioGratisDesde", ResumenCarrito.META,
                "descuentoPack", catalogo.descuentoPack());
    }

    @GetMapping("/marcas")
    public List<MarcaDto> marcas() {
        return catalogo.marcas().stream().map(MarcaDto::de).toList();
    }

    public record Novedad(Integer posicion, Long imagenId, String textoPortada, boolean favorito, Perfume producto) {}

    @GetMapping("/inicio")
    public Map<String, Object> inicio() {
        var banner = banners.consultar();
        var packs = catalogo.packs();
        int descuento = catalogo.descuentoPack();
        int maximo = packs.stream().flatMap(p -> p.variantes(descuento).stream())
                .filter(v -> v.stock() > 0).mapToInt(Pack.Variante::porcentajeAhorro).max().orElse(0);
        var publicadas = novedades.publicadas().stream().map(n -> new Novedad(n.getPosicion(), n.getImagenId(),
                n.getTextoPortada(), n.isFavorito(), Perfume.de(n.getProducto()))).toList();
        return Map.of("banner", banner.publicado() ? banner.visibles() : List.of(),
                "destacados", catalogo.destacados().stream().map(Perfume::de).toList(),
                "novedades", publicadas, "packs", packs.stream().limit(4).map(p -> Promocion.de(p, descuento)).toList(),
                "descuentoMaximo", maximo);
    }

    private PageRequest pagina(int numero) {
        if (numero < 1 || ((long) numero - 1) * 12 > Integer.MAX_VALUE)
            throw new IllegalArgumentException("Número de página inválido.");
        return PageRequest.of(numero - 1, 12);
    }

    @GetMapping("/productos")
    public Pagina<Perfume> productos(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String marca, @RequestParam(defaultValue = "") String ocasion,
            @RequestParam(defaultValue = "") String estilo, @RequestParam(defaultValue = "Todo") String seccion,
            @RequestParam(defaultValue = "featured") String orden, @RequestParam(defaultValue = "1") int pagina) {
        if (!List.of("Todo", "Hombre", "Mujer").contains(seccion))
            throw new IllegalArgumentException("Sección inválida.");
        return Pagina.de(catalogo.listarSeccion(q, marca, ocasion, estilo, orden, seccion, pagina(pagina)).map(Perfume::de));
    }

    @GetMapping("/productos/{id}")
    public Map<String, Object> detalle(@PathVariable Long id,
            @SessionAttribute(value = "carrito", required = false) List<CarritoItem> seleccion) {
        var p = catalogo.buscar(id);
        if (p == null || !p.isActivo()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var excluidos = Sugerencias.enCarrito(seleccion == null ? List.of() : seleccion);
        excluidos.add(id);
        var sugerencias = Sugerencias.perfumes(catalogo.listar("", "", "", "", "featured", true),
                List.of(p), excluidos, 4);
        return Map.of("producto", Perfume.de(p), "fotos", FotosProductoService.vista(p, catalogo.galeria(id)),
                "sugerencias", sugerencias.stream().map(Perfume::de).toList());
    }

    @GetMapping("/packs")
    public Pagina<Promocion> packs(@RequestParam(defaultValue = "1") int pagina) {
        int descuento = catalogo.descuentoPack();
        return Pagina.de(catalogo.packs(pagina(pagina)).map(p -> Promocion.de(p, descuento)));
    }

    public record DetallePack(Promocion pack, Integer ml, Map<Long, FotosProductoService.Vista> fotos,
            List<Promocion> sugerencias) {}

    @GetMapping("/packs/{id}")
    public DetallePack promocion(@PathVariable Long id, @RequestParam(required = false) Integer ml,
            @SessionAttribute(value = "carrito", required = false) List<CarritoItem> seleccion) {
        var pack = catalogo.buscarPack(id);
        if (pack == null || !Boolean.TRUE.equals(pack.getActivo())) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Integer elegido = ml == null ? pack.getMlPredeterminado() : ml;
        if (!pack.admite(elegido)) throw new IllegalArgumentException("Tamaño no disponible.");
        var fotos = new LinkedHashMap<Long, FotosProductoService.Vista>();
        for (var detalle : pack.getDetalles()) {
            var p = detalle.getProducto();
            fotos.put(p.getId(), FotosProductoService.vista(p, catalogo.galeria(p.getId())));
        }
        int descuento = catalogo.descuentoPack();
        var sugerencias = Sugerencias.promociones(pack, catalogo.packs(),
                seleccion == null ? List.of() : seleccion, descuento);
        return new DetallePack(Promocion.de(pack, descuento), elegido, fotos,
                sugerencias.stream().map(p -> Promocion.de(p, descuento)).toList());
    }
}
