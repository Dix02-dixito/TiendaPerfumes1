package com.cibertec.app.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;
import java.util.Set;

public record FiltroDashboard(String periodo, LocalDate desde, LocalDate hasta, LocalDate hoy,
        String inactividad, String orden, int paginaVentas, int paginaSinVentas) {

    public static FiltroDashboard crear(String periodo, String desde, String hasta, String inactividad,
            String orden, int paginaVentas, int paginaSinVentas, LocalDate hoy) {
        if (!Set.of("semana", "mes", "total", "fechas").contains(periodo)
                || !Set.of("periodo", "30", "60", "90", "nunca").contains(inactividad)
                || !Set.of("mas", "menos").contains(orden) || paginaVentas < 1 || paginaSinVentas < 1) {
            throw new IllegalArgumentException("Selecciona filtros y páginas válidos.");
        }
        LocalDate inicio = switch (periodo) {
            case "semana" -> hoy.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case "mes" -> hoy.withDayOfMonth(1);
            case "total" -> LocalDate.of(1000, 1, 1);
            default -> fecha(desde);
        };
        LocalDate fin = periodo.equals("fechas") ? fecha(hasta) : hoy;
        if (inicio.isBefore(LocalDate.of(1000, 1, 1)) || inicio.isAfter(fin) || fin.isAfter(hoy)) {
            throw new IllegalArgumentException("La fecha inicial no puede superar la final ni seleccionarse fechas futuras.");
        }
        return new FiltroDashboard(periodo, inicio, fin, hoy, inactividad, orden, paginaVentas, paginaSinVentas);
    }

    private static LocalDate fecha(String valor) {
        try { return LocalDate.parse(valor); }
        catch (RuntimeException ex) { throw new IllegalArgumentException("Completa ambas fechas con valores válidos."); }
    }

    public LocalDateTime inicio() { return desde.atStartOfDay(); }
    public LocalDateTime finExclusivo() { return hasta.plusDays(1).atStartOfDay(); }
    public LocalDateTime manana() { return hoy.plusDays(1).atStartOfDay(); }
    public LocalDateTime corteInactividad() {
        return inactividad.matches("30|60|90")
                ? hoy.minusDays(Integer.parseInt(inactividad) - 1L).atStartOfDay() : inicio();
    }
    public String getEtiqueta() {
        return switch (periodo) {
            case "semana" -> "Esta semana";
            case "mes" -> "Este mes";
            case "total" -> "Todo el historial";
            default -> "Fechas elegidas";
        };
    }
    public String getEtiquetaInactividad() {
        return switch (inactividad) {
            case "periodo" -> "Sin ventas en el período seleccionado";
            case "nunca" -> "Sin ninguna venta manual registrada";
            default -> "Sin ventas en los últimos " + inactividad + " días, incluido hoy";
        };
    }
}
