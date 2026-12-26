package com.cibertec.app.repository;

import com.cibertec.app.entity.NovedadInicio;
import java.util.List;
import org.springframework.data.jpa.repository.*;

public interface NovedadInicioRepository extends JpaRepository<NovedadInicio, Integer> {
    @EntityGraph(attributePaths = {"producto", "producto.marca", "producto.presentaciones"})
    @Query("select n from NovedadInicio n order by n.posicion")
    List<NovedadInicio> posiciones();
}
