package com.cibertec.app.service;

import com.cibertec.app.entity.Producto;
import com.cibertec.app.entity.Marca;
import com.cibertec.app.entity.Pack;
import com.cibertec.app.entity.ProductoImagen;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface CatalogoService {
	List<Producto> destacados();
	Page<Producto> listarSeccion(String q, String marca, String ocasion, String estilo, String orden, String seccion, Pageable pagina);
	List<Producto> listar(String q, String marca, String ocasion, String estilo, String orden, boolean soloActivos);

	Producto buscar(Long id);
	java.util.Map<Long, Long> portadas(java.util.Collection<Long> ids);

	Producto nuevo();

	List<Marca> marcas();

	List<Pack> packs();
	Page<Pack> packs(Pageable pagina);

	Pack buscarPack(Long id);

	int descuentoPack();

	List<ProductoImagen> galeria(Long id);
}
