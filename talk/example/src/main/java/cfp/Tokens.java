package cfp;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** BR-12: maps a bearer token to its speaker. Only SHA-256 hashes of the tokens are kept (ADR 3). */
public class Tokens {
    private static final String SCHEME = "Bearer ";
    private static final Pattern SHA_256 = Pattern.compile("[0-9a-fA-F]{64}");

    private final Map<String, byte[]> hashBySpeaker;

    public Tokens(Map<String, String> hashBySpeaker) {
        this.hashBySpeaker = hashBySpeaker.entrySet().stream()
                .collect(Collectors.toUnmodifiableMap(Map.Entry::getKey, e -> parse(e.getKey(), e.getValue())));
        refuseSharedHashes(this.hashBySpeaker);
    }

    /** A token must name one speaker (BR-13). */
    private static void refuseSharedHashes(Map<String, byte[]> hashBySpeaker) {
        var speakerByHash = new HashMap<String, String>();
        hashBySpeaker.forEach((speaker, hash) -> {
            String other = speakerByHash.put(HexFormat.of().formatHex(hash), speaker);
            if (other != null) {
                throw new IllegalArgumentException(
                        other + " and " + speaker + " have the same token hash");
            }
        });
    }

    private static byte[] parse(String speaker, String hash) {
        if (!SHA_256.matcher(hash).matches()) {                              // BR-13
            throw new IllegalArgumentException("The token hash of " + speaker + " is not SHA-256 in hex");
        }
        return HexFormat.of().parseHex(hash);
    }

    public Optional<String> speakerFor(String authorization) {
        // HTTP scheme names are not case-sensitive.
        if (authorization == null || !authorization.regionMatches(true, 0, SCHEME, 0, SCHEME.length())) {
            return Optional.empty();
        }
        byte[] hash = sha256(authorization.substring(SCHEME.length()));
        return hashBySpeaker.entrySet().stream()
                .filter(e -> MessageDigest.isEqual(hash, e.getValue()))
                .map(Map.Entry::getKey)
                .findFirst();
    }

    private static byte[] sha256(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new AssertionError("Every Java has SHA-256", e);
        }
    }
}
