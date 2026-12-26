package com.cibertec.app.service;

import com.cibertec.app.entity.*;
import java.text.Normalizer;
import java.util.*;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;

/** El orden de entrada del catálogo desempata perfumes con la misma afinidad. */
public final class Sugerencias {
    private Sugerencias() {}

    private static final Set<Integer> TAMANOS_CARRITO = Set.of(3, 5, 10);

    private record Afinidad<T>(T item, int notas, int publico) {}
    private record Perfil(Set<String> notas, Set<Producto.Publico> publicos) {
        static Perfil de(List<Producto> perfumes) {
            Set<String> notas = new HashSet<>();
            Set<Producto.Publico> publicos = new HashSet<>();
            for (Producto p : perfumes) {
                if (p.getPublico() != null) publicos.add(p.getPublico());
                if (p.getNotas() == null) continue;
                String texto = Normalizer.normalize(p.getNotas(), Normalizer.Form.NFD)
                        .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
                for (String nota : texto.split("[·,;|•/\\n]+")) {
                    String limpia = nota.strip().replaceAll("\\s+", " ");
                    if (!limpia.isEmpty()) notas.add(limpia);
                }
            }
            return new Perfil(notas, publicos);
        }
        <T> Afinidad<T> puntuar(T item, Perfil otro) {
            int comunes = (int) otro.notas.stream().filter(notas::contains).count();
            int afin = Collections.disjoint(publicos, otro.publicos) ? 0 : 1;
            return new Afinidad<>(item, comunes, afin);
        }
    }

    private static <T> List<T> mejores(List<Afinidad<T>> opciones, int cantidad) {
        return opciones.stream().filter(a -> a.notas() > 0)
                .sorted(Comparator.comparingInt(Afinidad<T>::notas).thenComparingInt(Afinidad<T>::publico).reversed())
                .limit(cantidad).map(Afinidad::item).toList();
    }

    public static Set<Long> enCarrito(List<CarritoItem> carrito) {
        return carrito.stream().map(CarritoItem::getProductoId).collect(Collectors.toSet());
    }

    public static List<Producto> perfumes(List<Producto> catalogo, List<Producto> referencia, Set<Long> excluidos, int limite) {
        var perfil = Perfil.de(referencia);
        var opciones = new ArrayList<Afinidad<Producto>>();
        for (var p : catalogo) {
            if (p.isActivo() && p.isConStock() && !excluidos.contains(p.getId()))
                opciones.add(perfil.puntuar(p, Perfil.de(List.of(p))));
        }
        return mejores(opciones, limite);
    }

    public static List<Presentacion> paraCarrito(List<Producto> catalogo, List<Producto> referencia,
            Set<Long> excluidos, RandomGenerator azar) {
        var sugerencias = new ArrayList<Presentacion>();
        for (var perfume : perfumes(catalogo, referencia, excluidos, catalogo.size())) {
            var disponibles = perfume.getPresentaciones().stream()
                    .filter(v -> v.getStock() > 0 && v.getMl() != null && TAMANOS_CARRITO.contains(v.getMl())).toList();
            if (disponibles.isEmpty()) continue;
            sugerencias.add(disponibles.get(azar.nextInt(disponibles.size())));
            if (sugerencias.size() == 3) break;
        }
        return sugerencias;
    }

    private static List<Producto> componentes(Pack p) {
        return p.getDetalles().stream().map(PackDetalle::getProducto).toList();
    }

    public static List<Pack> promociones(Pack actual, List<Pack> packs, List<CarritoItem> carrito, int descuento) {
        var excluidos = enCarrito(carrito);
        var perfil = Perfil.de(componentes(actual));
        var opciones = new ArrayList<Afinidad<Pack>>();
        for (Pack pack : packs) {
            var perfumes = componentes(pack);
            if (!Objects.equals(actual.getIdPack(), pack.getIdPack()) && Boolean.TRUE.equals(pack.getActivo())
                    && perfumes.stream().noneMatch(p -> excluidos.contains(p.getId()))
                    && pack.varianteDesde(descuento) != null)
                opciones.add(perfil.puntuar(pack, Perfil.de(perfumes)));
        }
        return mejores(opciones, 4);
    }
}
