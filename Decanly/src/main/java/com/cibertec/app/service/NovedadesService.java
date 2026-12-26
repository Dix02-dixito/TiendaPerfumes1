package com.cibertec.app.service;

import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class NovedadesService {
    private final NovedadInicioRepository novedades;
    private final ProductoRepository productos;
    private final EscaparateConfiguracionRepository configuracion;
    private final ImagenBannerService imagenes;
    private final BannerPanelRepository limpieza;
    private final EntityManager entidades;

    public NovedadesService(NovedadInicioRepository novedades, ProductoRepository productos,
            EscaparateConfiguracionRepository configuracion, ImagenBannerService imagenes,
            BannerPanelRepository limpieza, EntityManager entidades) {
        this.novedades = novedades;
        this.productos = productos;
        this.configuracion = configuracion;
        this.imagenes = imagenes;
        this.limpieza = limpieza;
        this.entidades = entidades;
    }

    public List<NovedadInicio> publicadas() {
        var posiciones = novedades.posiciones();
        var manuales = posiciones.stream()
                .filter(n -> n.getProducto() != null && n.getProducto().isActivo()).toList();
        if (!manuales.isEmpty()) return manuales;

        var ids = productos.idsPrincipales(Limit.of(4));
        if (ids.isEmpty()) return List.of();
        Map<Long, Producto> principales = new HashMap<>();
        productos.findByIdIn(ids).forEach(p -> principales.put(p.getId(), p));
        Map<Integer, NovedadInicio> ajustes = new HashMap<>();
        for (var n : posiciones) {
            if (n.getProducto() == null) ajustes.put(n.getPosicion(), n);
        }
        List<NovedadInicio> resultado = new ArrayList<>();
        for (int i = 0; i < ids.size(); i++) {
            var n = new NovedadInicio();
            n.setPosicion(i + 1);
            n.setProducto(principales.get(ids.get(i)));
            var ajuste = ajustes.get(n.getPosicion());
            if (ajuste != null) {
                n.setFavorito(ajuste.isFavorito());
                n.setImagenId(ajuste.getImagenId());
                n.setTextoPortada(ajuste.getTextoPortada());
            }
            resultado.add(n);
        }
        return resultado;
    }

    public record Edicion(long version, List<Long> seleccion, int favorito, Long imagenId, String textoPortada) {}

    public Edicion consultar() {
        var config = configuracion.findById(1).orElseThrow();
        List<Long> seleccion = new ArrayList<>(Collections.nCopies(4, null));
        int favorito = 0;
        Long imagen = null;
        String texto = null;
        for (var n : novedades.findAll()) {
            if (n.getProducto() != null) seleccion.set(n.getPosicion() - 1, n.getProducto().getId());
            if (n.isFavorito()) favorito = n.getPosicion();
            if (n.getPosicion() == 1) {
                imagen = n.getImagenId();
                texto = n.getTextoPortada();
            }
        }
        return new Edicion(config.getVersion(), seleccion, favorito, imagen, texto);
    }

    @Transactional
    public void guardar(List<Long> seleccion, int favorito, MultipartFile portada, boolean quitar, String textoPortada, long version) {
        var config = configuracion.bloquear().orElseThrow();
        if (!Objects.equals(config.getVersion(), version))
            throw new OptimisticLockingFailureException("El escaparate cambió. Recarga la página antes de guardar.");
        if (seleccion.size() != 4 || favorito < 0 || favorito > 4)
            throw new IllegalArgumentException("Revisa las cuatro posiciones de la sección.");
        var ids = seleccion.stream().filter(Objects::nonNull).toList();
        if (new HashSet<>(ids).size() != ids.size())
            throw new IllegalArgumentException("Elige perfumes distintos para las cuatro tarjetas.");
        boolean automatico = ids.isEmpty();
        if (!automatico && favorito > 0 && seleccion.get(favorito - 1) == null)
            throw new IllegalArgumentException("Elige un perfume para la etiqueta de favorito.");
        Map<Long, Producto> activos = new HashMap<>();
        for (var p : productos.findAllById(ids)) if (p.isActivo()) activos.put(p.getId(), p);
        if (activos.size() != ids.size())
            throw new IllegalArgumentException("Selecciona perfumes activos del catálogo.");

        boolean subir = portada != null && !portada.isEmpty();
        boolean hayPortada = automatico || seleccion.get(0) != null;
        String texto = textoPortada == null ? "" : textoPortada.strip();
        if (texto.codePointCount(0, texto.length()) > 180)
            throw new IllegalArgumentException("El texto de portada admite hasta 180 caracteres.");
        if (subir && (!hayPortada || quitar))
            throw new IllegalArgumentException("Elige el perfume de portada y una sola acción para su foto.");
        Map<Integer, NovedadInicio> filas = new HashMap<>();
        novedades.findAll().forEach(n -> filas.put(n.getPosicion(), n));
        var principal = filas.get(1);
        Long anterior = principal == null ? null : principal.getImagenId();
        Long anteriorProducto = principal == null || principal.getProducto() == null ? null : principal.getProducto().getId();
        Long imagen = anterior;
        if (subir) imagen = imagenes.guardar(portada).getId();
        else if (!hayPortada || quitar || !Objects.equals(anteriorProducto, seleccion.get(0))) imagen = null;

        // Libera la clave única antes de intercambiar dos posiciones.
        filas.values().forEach(n -> n.setProducto(null));
        novedades.flush();
        for (int i = 0; i < seleccion.size(); i++) {
            int posicion = i + 1;
            var n = filas.getOrDefault(posicion, new NovedadInicio());
            n.setPosicion(posicion);
            n.setProducto(activos.get(seleccion.get(i)));
            n.setFavorito(posicion == favorito);
            n.setImagenId(posicion == 1 ? imagen : null);
            n.setTextoPortada(posicion == 1 && hayPortada && !texto.isEmpty() ? texto : null);
            novedades.save(n);
        }
        novedades.flush();
        if (anterior != null && !Objects.equals(anterior, imagen)) limpieza.eliminarImagenSinUso(anterior);
        entidades.lock(config, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }
}
