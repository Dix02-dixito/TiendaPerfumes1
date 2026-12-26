package com.cibertec.app.service;

import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EscaparateService {
    private final ProductoRepository productos;
    private final EscaparateConfiguracionRepository configuraciones;
    private final EntityManager entidades;

    public EscaparateService(ProductoRepository productos, EscaparateConfiguracionRepository configuraciones, EntityManager entidades) {
        this.productos = productos; this.configuraciones = configuraciones; this.entidades = entidades;
    }

    @Transactional(readOnly = true)
    public Vista consultar() {
        var config = configuraciones.findById(1).orElseThrow(() -> new IllegalStateException("Falta la actualización del escaparate."));
        var lista = productos.listarCatalogo().stream().filter(Producto::isActivo).toList();
        List<Long> destacados = new ArrayList<>(Collections.nCopies(4, null));
        for (var p : lista) if (p.isActivo() && p.getOrdenInicio() != null && p.getOrdenInicio() >= 1 && p.getOrdenInicio() <= 4)
            destacados.set(p.getOrdenInicio() - 1, p.getId());
        return new Vista(config.getVersion(), lista, destacados);
    }

    @Transactional
    public void mover(Long id, Integer posicion, Long version) {
        var config = bloquear(version);
        var lista = productos.listarCatalogo();
        var activos = new ArrayList<>(lista.stream().filter(Producto::isActivo).toList());
        if (posicion == null || posicion < 1 || posicion > activos.size())
            throw new IllegalArgumentException("Indica una posición válida del catálogo.");
        var producto = activos.stream().filter(p -> Objects.equals(p.getId(), id)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Selecciona únicamente perfumes activos."));
        activos.remove(producto); activos.add(posicion - 1, producto);
        aplicarOrden(lista, activos);
        avanzar(config);
    }

    @Transactional
    public void guardarOrden(List<Long> ids, List<Integer> posiciones, Long version) {
        var config = bloquear(version);
        var lista = productos.listarCatalogo();
        var activos = lista.stream().filter(Producto::isActivo).toList();
        var porId = new HashMap<Long, Producto>(); activos.forEach(p -> porId.put(p.getId(), p));
        if (ids == null || posiciones == null || ids.size() != activos.size() || posiciones.size() != ids.size()
                || new HashSet<>(ids).size() != ids.size() || !porId.keySet().equals(new HashSet<>(ids)))
            throw new IllegalArgumentException("La lista de perfumes activos cambió. Recarga antes de guardar.");
        if (new HashSet<>(posiciones).size() != posiciones.size()
                || posiciones.stream().anyMatch(p -> p == null || p < 1 || p > activos.size()))
            throw new IllegalArgumentException("Usa una posición distinta para cada perfume, del 1 al " + activos.size() + ".");
        var ordenados = new ArrayList<Producto>(Collections.nCopies(activos.size(), null));
        for (int i = 0; i < ids.size(); i++) ordenados.set(posiciones.get(i) - 1, porId.get(ids.get(i)));
        aplicarOrden(lista, ordenados);
        avanzar(config);
    }

    private void aplicarOrden(List<Producto> lista, List<Producto> activos) {
        // Los retirados conservan su lugar relativo para cuando se restauren.
        int siguiente = 0;
        for (int i = 0; i < lista.size(); i++) {
            var producto = lista.get(i).isActivo() ? activos.get(siguiente++) : lista.get(i);
            producto.setOrdenCatalogo(i + 1);
        }
    }

    @Transactional
    public void destacados(List<Long> ids, Long version) {
        var config = bloquear(version);
        if (ids == null || ids.size() != 4) throw new IllegalArgumentException("Conserva las cuatro posiciones del inicio.");
        var elegidos = ids.stream().filter(Objects::nonNull).toList();
        if (new HashSet<>(elegidos).size() != elegidos.size())
            throw new IllegalArgumentException("No repitas un perfume en los destacados.");
        var lista = productos.listarCatalogo();
        var porId = new HashMap<Long, Producto>(); lista.forEach(p -> porId.put(p.getId(), p));
        for (var id : elegidos) if (!porId.containsKey(id) || !porId.get(id).isActivo())
            throw new IllegalArgumentException("Selecciona únicamente perfumes activos.");
        // Libera las posiciones antes de intercambiarlas: existe un índice único.
        lista.forEach(p -> p.setOrdenInicio(null)); entidades.flush();
        for (int i = 0; i < ids.size(); i++) if (ids.get(i) != null) porId.get(ids.get(i)).setOrdenInicio(i + 1);
        avanzar(config);
    }

    private EscaparateConfiguracion bloquear(Long version) {
        var c = configuraciones.bloquear().orElseThrow();
        if (!Objects.equals(c.getVersion(), version))
            throw new OptimisticLockingFailureException("El orden cambió en otra sesión. Recarga antes de guardar.");
        return c;
    }
    private void avanzar(EscaparateConfiguracion c) { entidades.lock(c, LockModeType.PESSIMISTIC_FORCE_INCREMENT); }
    public record Vista(long version, List<Producto> productos, List<Long> destacados) {}
}
