package cfp;

import java.time.Instant;

public record ChangeRequest(String talkId, String newAbstract, Instant receivedAt) {}
