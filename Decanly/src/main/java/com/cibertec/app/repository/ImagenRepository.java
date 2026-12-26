package com.cibertec.app.repository;

import com.cibertec.app.entity.Imagen;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ImagenRepository extends JpaRepository<Imagen, Long> {
	// Consultar la versión no necesita descargar el BLOB desde MySQL.
	@Query("select i.tipoMime as tipoMime, i.sha256 as sha256 from Imagen i where i.id = :id")
	Optional<Metadatos> buscarMetadatos(@Param("id") Long id);

	interface Metadatos {
		String getTipoMime();
		String getSha256();
	}
}
