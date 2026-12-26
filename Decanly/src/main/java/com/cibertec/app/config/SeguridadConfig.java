package com.cibertec.app.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.cibertec.app.service.impl.UsuarioServiceImpl;
import com.cibertec.app.security.IntentosLogin;
import com.cibertec.app.security.ProveedorLoginProtegido;

import jakarta.servlet.http.HttpServletResponse;

@Configuration
public class SeguridadConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public AuthenticationProvider authenticationProvider(
            UsuarioServiceImpl usuarioService,
            PasswordEncoder passwordEncoder, IntentosLogin intentos) {

        DaoAuthenticationProvider provider =
            new DaoAuthenticationProvider(usuarioService);

        provider.setPasswordEncoder(passwordEncoder);

        return new ProveedorLoginProtegido(provider, intentos, usuarioService);
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationProvider provider) {
        return new ProviderManager(provider);
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, AuthenticationManager authenticationManager,
            SecurityContextRepository repository, @Value("${decanly.angular.origins:}") String origins) throws Exception {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(Arrays.stream(origins.split(",")).map(String::trim)
                .filter(origin -> !origin.isEmpty()).toList());
        cors.setAllowCredentials(true);
        cors.validateAllowCredentials();
        cors.setAllowedMethods(List.of("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Content-Type", "X-CSRF-TOKEN", "If-None-Match", "Accept"));
        cors.setExposedHeaders(List.of("ETag", "Retry-After"));
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        source.registerCorsConfiguration("/imagenes/**", cors);

        return http.authenticationManager(authenticationManager)
            .securityContext(context -> context.securityContextRepository(repository))
            .cors(config -> config.configurationSource(source))
            .authorizeHttpRequests(auth -> auth
                .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/sesion", "/api/carrito/**", "/api/pack-personalizado/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/csrf", "/api/configuracion", "/api/inicio", "/api/marcas",
                        "/api/productos/**", "/api/packs/**", "/api/imagenes/**", "/imagenes/**").permitAll()
                .requestMatchers(HttpMethod.HEAD, "/api/imagenes/**", "/imagenes/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs",
                        "/v3/api-docs/**", "/v3/api-docs.yaml").permitAll()
                .anyRequest().denyAll())
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, error) ->
                        escribirError(response, 401, "Debes iniciar sesión."))
                .accessDeniedHandler((request, response, error) ->
                        escribirError(response, 403, "Permiso insuficiente o token CSRF inválido.")))
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .requestCache(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                    .sessionFixation(fixation -> fixation.changeSessionId()))
            .build();
    }

    private static void escribirError(
            HttpServletResponse response,
            int status,
            String mensaje) throws IOException {

        response.setStatus(status);
        response.setCharacterEncoding(
            StandardCharsets.UTF_8.name()
        );
        response.setContentType(
            MediaType.APPLICATION_JSON_VALUE
        );
        response.getWriter().write(
            "{\"message\":\"" + mensaje + "\"}"
        );
    }
}
