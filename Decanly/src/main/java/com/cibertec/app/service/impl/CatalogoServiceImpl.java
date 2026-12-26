package com.cibertec.app.service.impl;

import com.cibertec.app.entity.*;
import com.cibertec.app.repository.*;
import com.cibertec.app.service.CatalogoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.text.Normalizer;

@Service
@Transactional(readOnly = true)
public class CatalogoServiceImpl implements CatalogoService {
	@Autowired
	private ProductoRepository productos;
	@Autowired
	private PaginaCatalogoRepository paginas;
	@Autowired
	private MarcaRepository marcas;
	@Autowired
	private PackRepository packs;
	@Autowired
	private ConfiguracionRepository configuracion;
	@Autowired
	private ProductoImagenRepository fotos;

    private static final Map<String, String> TEMPORADAS = Map.of("Verano", "Día", "Invierno", "Noche");
    private static final Map<String, List<String>> NOTAS = Map.of(
            "Dulce", List.of("vainilla", "caramelo", "miel", "haba tonka", "toffee"),
            "Amaderado", List.of("amaderado", "sandalo", "cedro", "vetiver", "pachuli"),
            "Floral", List.of("floral", "jazmin", "iris", "lavanda", "geranio", "rosa"),
            "Limpio", List.of("almizcle", "marino", "bergamota", "lima", "limon"));

    public Page<Producto> listarSeccion(String q, String marca, String ocasion, String estilo, String orden,
            String seccion, Pageable pagina) {
        String temporada = TEMPORADAS.get(estilo);
        if (temporada != null && !ocasion.isBlank() && !temporada.equals(ocasion)) return Page.empty(pagina);
        if (!estilo.isBlank() && temporada == null && !NOTAS.containsKey(estilo)) return Page.empty(pagina);
        var ids = paginas.buscar(normalizar(q), marca, temporada == null ? ocasion : temporada,
                NOTAS.getOrDefault(estilo, List.of()), orden, seccion, pagina);
        var porId = new HashMap<Long, Producto>();
        if (ids.hasContent()) {
            for (var p : productos.findByIdIn(ids.getContent())) porId.put(p.getId(), p);
        }
        return ids.map(porId::get);
    }

    public List<Producto> listar(String q, String marca, String ocasion, String estilo, String orden, boolean soloActivos) {
		String consulta = normalizar(q);
		List<Producto> resultado = new ArrayList<>();
		for (Producto p : productos.listarCatalogo()) {
            String texto = normalizar(p.getNombre() + " " + p.getMarca().getNombre() + " " + p.getNotas());
			if (soloActivos && !p.isActivo())
				continue;
			if (!texto.contains(consulta))
				continue;
			if (!marca.isBlank() && !p.getMarca().getNombre().equalsIgnoreCase(marca))
				continue;
			if (!ocasion.isBlank() && !p.getOcasion().equals(ocasion))
				continue;
			if (!coincideEstilo(p, estilo))
				continue;
			resultado.add(p);
		}
		if (orden.equals("name"))
			resultado.sort(Comparator.comparing(Producto::getNombre));
		if (orden.equals("price-up"))
			resultado.sort(Comparator.comparing(p -> p.buscarPresentacion(3).getPrecioFinal()));
		if (orden.equals("price-down"))
			resultado.sort((a, b) -> b.buscarPresentacion(3).getPrecioFinal()
					.compareTo(a.buscarPresentacion(3).getPrecioFinal()));
		return resultado;
	}

	private String normalizar(String texto) {
		return Normalizer.normalize(texto, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT)
				.trim();
	}

	private boolean coincideEstilo(Producto p, String estilo) {
		if (estilo.isBlank())
			return true;
        String temporada = TEMPORADAS.get(estilo);
        if (temporada != null) return temporada.equals(p.getOcasion());
        String notas = normalizar(Objects.toString(p.getNotas(), ""));
        return NOTAS.getOrDefault(estilo, List.of()).stream().anyMatch(notas::contains);
	}

	public Producto buscar(Long id) {
		return productos.findById(id).orElse(null);
	}

	public Map<Long, Long> portadas(Collection<Long> ids) {
		if (ids.isEmpty()) return Map.of();
		Map<Long, Long> resultado = new HashMap<>();
		for (var portada : productos.portadas(ids)) resultado.put(portada.getProductoId(), portada.getImagenId());
		return resultado;
	}

	public List<Producto> destacados() { return productos.destacados(); }

	public Pack buscarPack(Long id) {
		return packs.findById(id).orElse(null);
	}

	public List<Marca> marcas() {
		return marcas.findAllByOrderByNombreAsc();
	}

	public List<Pack> packs() {
		return packs.findByActivoTrueOrderByIdPackAsc();
	}
    public Page<Pack> packs(Pageable pagina) {
        return packs.findByActivoTrueOrderByIdPackAsc(pagina);
    }

	public List<ProductoImagen> galeria(Long id) {
		return fotos.findByProductoIdOrderByOrdenAsc(id);
	}

	public int descuentoPack() {
		Configuracion c = configuracion.findById(1).orElse(null);
		return c == null ? 0 : c.getDescuentoPack();
	}

	public Producto nuevo() {
		Producto p = new Producto();
		p.setMarca(new Marca());
		for (int ml : new int[] { 3, 5, 10 }) {
			Presentacion v = new Presentacion();
			v.setMl(ml);
			v.setProducto(p);
			p.getPresentaciones().add(v);
		}
		return p;
	}
}
