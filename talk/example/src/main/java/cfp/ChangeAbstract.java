package cfp;

import java.lang.System.Logger.Level;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.regex.Pattern;

/** Use case UC-1: change the abstract of a talk. */
public class ChangeAbstract {
    private static final int MAX_LENGTH = 2000;
    private static final Duration MAIL_TIME_LIMIT = Duration.ofSeconds(10);
    /** White space, controls, format characters, fillers and variation selectors (BR-3). */
    private static final Pattern BLANK = Pattern.compile("[\\p{IsWhite_Space}\\p{Cc}\\p{Cf}"
            + "\\x{034F}\\x{115F}\\x{1160}\\x{2800}\\x{3164}\\x{FFA0}"
            + "\\x{FE00}-\\x{FE0F}\\x{E0100}-\\x{E01EF}]*");
    private static final System.Logger LOG = System.getLogger(ChangeAbstract.class.getName());

    private final Talks talks;
    private final ChangeRequests requests;
    private final CommitteeMailer mailer;
    private final Conference conference;
    private final Clock clock;

    public ChangeAbstract(Talks talks, ChangeRequests requests, CommitteeMailer mailer,
                          Conference conference, Clock clock) {
        this.talks = talks;
        this.requests = requests;
        this.mailer = mailer;
        this.conference = conference;
        this.clock = clock;
    }

    /**
     * The talk must exist: UC-1 presupposes a submitted talk. The caller must have authenticated
     * the speaker and must answer an unknown talk like another speaker's talk.
     */
    public Outcome change(String talkId, String speakerId, String newAbstract) {
        Instant receivedAt = clock.instant();
        Talk talk = talks.find(talkId)
                .orElseThrow(() -> new UnknownTalkException(talkId));

        if (!talk.speaker().id().equals(speakerId)) {                        // BR-1
            return Outcome.REFUSED_NOT_THE_SPEAKER;
        }
        if (!talk.state().changeable()) {                                    // BR-2
            return Outcome.REFUSED_TALK_STATE;
        }
        if (newAbstract == null || BLANK.matcher(newAbstract).matches()      // BR-3
                || newAbstract.codePointCount(0, newAbstract.length()) > MAX_LENGTH) {
            return Outcome.REFUSED_TEXT;
        }
        if (!receivedAt.isAfter(conference.deadline().toInstant())) {        // BR-5
            if (newAbstract.equals(talk.abstractText())) {                   // BR-4
                return Outcome.UNCHANGED;
            }
            return talks.saveAbstractIfChangeable(talkId, newAbstract, receivedAt) // BR-6, BR-2
                    ? Outcome.SAVED
                    : Outcome.REFUSED_TALK_STATE;
        }
        return requestChange(talk, new ChangeRequest(talkId, newAbstract, receivedAt));
    }

    private Outcome requestChange(Talk talk, ChangeRequest request) {
        return switch (requests.addNotNotified(request)) {                   // BR-7
            case ChangeRequests.Stored stored -> {
                notifyCommittee(stored, talk, request.newAbstract());
                yield Outcome.REQUEST_RECEIVED;                              // BR-10
            }
            case ChangeRequests.SameAsLatest same -> Outcome.REQUEST_RECEIVED; // BR-4, BR-10
            case ChangeRequests.NothingToChange nothing -> Outcome.UNCHANGED;   // BR-4
            case ChangeRequests.TalkNotChangeable refused -> Outcome.REFUSED_TALK_STATE; // BR-2
        };
    }

    private void notifyCommittee(ChangeRequests.Stored stored, Talk talk, String newAbstract) {
        long requestId = stored.requestId();
        try {
            stored.withdrawn().ifPresentOrElse(                              // BR-8, BR-9
                    withdrawn -> mailer.sendWithdrawal(conference.committeeAddress(), talk.title(),
                            talk.speaker().name(), withdrawn, MAIL_TIME_LIMIT),
                    () -> mailer.send(conference.committeeAddress(), talk.title(), talk.speaker().name(),
                            talk.abstractText(), newAbstract, MAIL_TIME_LIMIT));
        } catch (RuntimeException e) {
            LOG.log(Level.WARNING, "Mail for change request " + requestId + " failed", e);
            return;                                                          // BR-9
        }
        try {
            requests.clearNotNotified(requestId);                            // BR-11
        } catch (RuntimeException e) {
            // The request is stored and the mail is out; the mark stays (ADR 1).
            LOG.log(Level.WARNING, "Could not clear the mark of change request " + requestId, e);
        }
    }
}
