package com.apiratelimiter.gateway.service;

import com.apiratelimiter.gateway.exception.BackendUnavailableException;
import com.apiratelimiter.gateway.model.ApiKeyPolicyInfo;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class KeyResolutionService {

    private static final Logger log = LoggerFactory.getLogger(KeyResolutionService.class);
    private static final long CACHE_TTL_MS = 5000L; // 5 seconds fresh cache TTL for fast policy/revocation updates
    private static final long STALE_GRACE_MS = 60_000L; // Brief stale-cache grace only for previously verified active keys during transient outages
    private static final String REDIS_INVALIDATION_TOPIC = "rl:cache:invalidation";

    private final WebClient backendWebClient;
    private final ReactiveStringRedisTemplate redisTemplate;
    private final long lookupTimeoutMs;

    private record CachedPolicy(ApiKeyPolicyInfo info, long expiresAtMs, long staleUntilMs) {}
    private final ConcurrentHashMap<String, CachedPolicy> localMemoryCache = new ConcurrentHashMap<>();

    @Autowired
    public KeyResolutionService(
        WebClient backendWebClient,
        @Autowired(required = false) ReactiveStringRedisTemplate redisTemplate,
        @Value("${ratelimiter.backend.lookup-timeout-ms:15000}") long lookupTimeoutMs
    ) {
        this.backendWebClient = backendWebClient;
        this.redisTemplate = redisTemplate;
        this.lookupTimeoutMs = lookupTimeoutMs;
    }

    public KeyResolutionService(WebClient backendWebClient) {
        this(backendWebClient, null, 15000L);
    }

    @PostConstruct
    public void initInvalidationListener() {
        if (redisTemplate != null) {
            try {
                redisTemplate.listenToChannel(REDIS_INVALIDATION_TOPIC)
                    .subscribe(
                        msg -> {
                            String payload = msg.getMessage();
                            log.info("Received rate limiter cache invalidation event: {}", payload);
                            if ("ALL".equalsIgnoreCase(payload)) {
                                localMemoryCache.clear();
                            } else {
                                localMemoryCache.remove(payload);
                            }
                        },
                        err -> log.debug("Redis cache invalidation subscription notice: {}", err.getMessage())
                    );
            } catch (Exception ex) {
                log.warn("Redis pub/sub invalidation channel could not be initialized (Redis unavailable): {}. Falling back to 5s TTL cache.", ex.getMessage());
            }
        }
    }

    public Mono<ApiKeyPolicyInfo> resolveKey(String keyHash) {
        long now = System.currentTimeMillis();
        CachedPolicy cached = localMemoryCache.get(keyHash);
        if (cached != null && now < cached.expiresAtMs()) {
            return Mono.just(cached.info());
        }

        // Query backend service with cold-start-aware timeout
        return backendWebClient.get()
            .uri(uriBuilder -> uriBuilder
                .path("/api/internal/keys/resolve")
                .queryParam("keyHash", keyHash)
                .build())
            .retrieve()
            .bodyToMono(ApiKeyPolicyInfo.class)
            .timeout(Duration.ofMillis(lookupTimeoutMs))
            .doOnNext(info -> {
                long ts = System.currentTimeMillis();
                if (info != null && info.valid()) {
                    localMemoryCache.put(keyHash, new CachedPolicy(info, ts + CACHE_TTL_MS, ts + STALE_GRACE_MS));
                } else {
                    localMemoryCache.remove(keyHash);
                }
            })
            .onErrorResume(e -> {
                // Only fall back to stale cache if it was previously verified active AND error is transient (never on explicit 4xx)
                boolean isClientError = e instanceof WebClientResponseException wce && wce.getStatusCode().is4xxClientError();
                if (!isClientError && cached != null && cached.info().valid() && System.currentTimeMillis() < cached.staleUntilMs()) {
                    log.warn("Backend temporarily unavailable while refreshing key hash {} ({}). Serving brief cached active policy.", keyHash, e.getMessage());
                    return Mono.just(cached.info());
                }

                log.error("Backend unreachable or timed out while resolving API key hash {}: {}", keyHash, e.getMessage());
                return Mono.error(new BackendUnavailableException(
                    "Management backend is temporarily unavailable or starting up. Please retry in a few seconds.", e
                ));
            });
    }

    public void invalidate(String keyHash) {
        if (keyHash == null || "ALL".equalsIgnoreCase(keyHash)) {
            localMemoryCache.clear();
        } else {
            localMemoryCache.remove(keyHash);
        }
    }

    public void clearCache() {
        localMemoryCache.clear();
    }
}
