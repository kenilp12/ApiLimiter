package com.apiratelimiter.gateway.config;

import io.netty.channel.ChannelOption;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;
import reactor.netty.resources.ConnectionProvider;

import java.time.Duration;

@Configuration
public class GatewayConfig {

    @Value("${ratelimiter.backend-url:http://localhost:8080}")
    private String backendUrl;

    @Value("${ratelimiter.backend.connect-timeout-ms:10000}")
    private int connectTimeoutMs;

    @Value("${ratelimiter.backend.response-timeout-ms:15000}")
    private long responseTimeoutMs;

    @Bean
    public WebClient backendWebClient() {
        ConnectionProvider provider = ConnectionProvider.builder("backend-pool")
            .maxConnections(100)
            .pendingAcquireMaxCount(500)
            .pendingAcquireTimeout(Duration.ofSeconds(15))
            .maxIdleTime(Duration.ofSeconds(20))
            .maxLifeTime(Duration.ofSeconds(60))
            .evictInBackground(Duration.ofSeconds(30))
            .build();

        HttpClient httpClient = HttpClient.create(provider)
            .option(ChannelOption.CONNECT_TIMEOUT_MILLIS, connectTimeoutMs)
            .responseTimeout(Duration.ofMillis(responseTimeoutMs));

        return WebClient.builder()
            .baseUrl(backendUrl)
            .clientConnector(new ReactorClientHttpConnector(httpClient))
            .build();
    }
}
