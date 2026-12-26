package com.cibertec.app.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.cibertec.app.dto.*;
import com.cibertec.app.entity.*;
import com.cibertec.app.repository.PuntoEntregaRepository;
import java.math.BigDecimal;
import java.util.*;
import java.util.random.RandomGenerator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CompraEntregaTest {
    @ParameterizedTest
    @CsvSource({"148.99,false,0.01,99", "149.00,true,0.00,100", "180.50,true,0.00,100"})
    void envioUsaElSubtotalDespuesDeDescuentos(String precio, boolean gratis, String falta, int porcentaje) {
        var item = new CarritoItem();
        item.setPrecioBase(new BigDecimal("200.00"));
        item.setPrecio(new BigDecimal(precio));
        item.setCantidad(1);
        var resumen = ResumenCarrito.de(List.of(item));
        assertEquals(gratis, resumen.gratis());
        assertEquals(0, new BigDecimal(falta).compareTo(resumen.falta()));
        assertEquals(porcentaje, resumen.porcentaje());
    }

    @Test void contraEntregaUsaLaReferenciaActualDelServidorYLaCopiaEnLaSolicitud() {
        var puntos = mock(PuntoEntregaRepository.class);
        var punto = new PuntoEntrega();
        punto.setNombre("Plaza Norte"); punto.setReferencia("Puerta 1");
        when(puntos.findByIdAndActivoTrue(4L)).thenReturn(Optional.of(punto), Optional.empty());
        var f = new EntregaFormulario(); f.setModalidad(EntregaFormulario.Modalidad.CONTRA_ENTREGA); f.setPuntoId(4L);
        f.setDireccion("Otro lugar"); f.setDni("12345678");
        var entrega = EntregaElegida.desde(f, puntos);
        punto.setReferencia("Puerta 2");
        assertEquals("Plaza Norte · Puerta 1", entrega.destino());
        assertNull(entrega.dni());
        assertThrows(IllegalArgumentException.class, () -> EntregaElegida.desde(f, puntos));
    }

    @Test void validaSoloLosCamposDeCadaModalidad() {
        var f = new EntregaFormulario(); var puntos = mock(PuntoEntregaRepository.class);
        f.setNombreCliente("Cliente Prueba"); f.setTelefono("texto"); f.setDireccion("Av. Perú 123");
        assertThrows(IllegalArgumentException.class, () -> EntregaElegida.desde(f, puntos));
        f.setTelefono("999888777"); assertEquals("999888777", EntregaElegida.desde(f, puntos).telefono());
        f.setModalidad(EntregaFormulario.Modalidad.SHALOM); f.setAgencia("Trujillo"); f.setDni("1234567x");
        assertThrows(IllegalArgumentException.class, () -> EntregaElegida.desde(f, puntos));
        f.setDni("01234567"); var shalom = EntregaElegida.desde(f, puntos);
        assertEquals("01234567", shalom.dni()); assertEquals("Trujillo", shalom.destino()); assertNull(shalom.telefono());
    }

    @Test void sugerenciasRespetanNotasPublicoCatalogoStockYExclusionesPorPerfume() {
        var origen = perfume(1L, "Limón · Cedro", Producto.Publico.Hombre);
        var incluido = perfume(2L, "Limón · Cedro", Producto.Publico.Hombre);
        var afin = perfume(3L, " LIMON, cedro", Producto.Publico.Hombre);
        var otro = perfume(4L, "limón · cedro", Producto.Publico.Mujer);
        var soloUna = perfume(5L, "cedro", Producto.Publico.Hombre);
        var agotado = perfume(6L, "limón · cedro", Producto.Publico.Hombre);
        agotado.getPresentaciones().get(0).setStock(0);
        var sinCoincidencia = perfume(7L, "limoncillo", Producto.Publico.Hombre);
        var catalogo = List.of(origen, incluido, soloUna, otro, afin, agotado, sinCoincidencia);
        assertEquals(List.of(afin, otro, soloUna), Sugerencias.perfumes(catalogo, List.of(origen), Set.of(1L,2L), 4));
        assertTrue(Sugerencias.perfumes(catalogo,List.of(),Set.of(),2).isEmpty());
    }

    private Producto perfume(Long id, String notas, Producto.Publico publico) {
        var p = new Producto(); p.setId(id); p.setNotas(notas); p.setPublico(publico);
        var v = new Presentacion(); v.setMl(3); v.setPrecio(BigDecimal.TEN); v.setStock(1); v.setProducto(p);
        p.getPresentaciones().add(v); return p;
    }

    @ParameterizedTest
    @CsvSource({"0,3", "1,5", "2,10"})
    void elCarritoSorteaSoloEntreLosTamanosDisponiblesDeCadaPerfume(int indice, int ml) {
        var origen = perfume(1L, "Cedro", Producto.Publico.Hombre);
        var recomendado = perfume(2L, "Cedro", Producto.Publico.Hombre);
        for (int tamano : List.of(5, 10, 15)) {
            var v = new Presentacion();
            v.setProducto(recomendado); v.setMl(tamano); v.setStock(1);
            recomendado.getPresentaciones().add(v);
        }
        var soloOtroTamano = perfume(3L, "Cedro", Producto.Publico.Hombre);
        soloOtroTamano.getPresentaciones().get(0).setMl(20);
        var azar = mock(RandomGenerator.class);
        when(azar.nextInt(3)).thenReturn(indice);
        var catalogo = List.of(origen, soloOtroTamano, recomendado);

        var opciones = Sugerencias.paraCarrito(catalogo, List.of(origen), Set.of(1L), azar);
        assertEquals(1, opciones.size());
        assertSame(recomendado.buscarPresentacion(ml), opciones.get(0));
        verify(azar).nextInt(3);

        recomendado.buscarPresentacion(3).setStock(0);
        recomendado.buscarPresentacion(10).setStock(0);
        var ultima = Sugerencias.paraCarrito(catalogo, List.of(origen), Set.of(1L), azar);
        assertSame(recomendado.buscarPresentacion(5), ultima.get(0));
        verify(azar).nextInt(1);
    }
}
