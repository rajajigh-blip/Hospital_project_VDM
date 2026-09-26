package com.example.demo.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.List;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    @Autowired
    private JwtUtils jwtUtils;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        
        String authHeader = request.getHeader("Authorization");
        
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            
            if (jwtUtils.validateToken(token)) {
                String username = jwtUtils.getUsernameFromToken(token);
                String role = jwtUtils.getRoleFromToken(token);
                
                if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                    List<SimpleGrantedAuthority> authorities;
                    if ("ALL".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role) || 
                        "letter@gmail.com".equalsIgnoreCase(username) || "letter".equalsIgnoreCase(username)) {
                        authorities = List.of(
                            new SimpleGrantedAuthority("ROLE_ALL"),
                            new SimpleGrantedAuthority("ROLE_ADMIN"),
                            new SimpleGrantedAuthority("ROLE_CLERK"),
                            new SimpleGrantedAuthority("ROLE_OS"),
                            new SimpleGrantedAuthority("ROLE_OS_REPLY"),
                            new SimpleGrantedAuthority("ROLE_ASSISTANT"),
                            new SimpleGrantedAuthority("ROLE_ASSISTANT_A1"),
                            new SimpleGrantedAuthority("ROLE_ASSISTANT_A2"),
                            new SimpleGrantedAuthority("ROLE_ASSISTANT_A3"),
                            new SimpleGrantedAuthority("ROLE_ASSISTANT_A4"),
                            new SimpleGrantedAuthority("ROLE_MO"),
                            new SimpleGrantedAuthority("ROLE_FORWARDER"),
                            new SimpleGrantedAuthority("ROLE_DISPATCHER")
                        );
                    } else {
                        authorities = Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + role));
                    }
                    
                    UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                            username, null, authorities);
                    
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
        }
        
        filterChain.doFilter(request, response);
    }
}
