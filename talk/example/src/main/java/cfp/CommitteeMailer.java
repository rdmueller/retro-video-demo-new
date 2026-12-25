package cfp;

import java.time.Duration;

public interface CommitteeMailer {
    /**
     * Returns once the mail server has accepted the mail. Throws a RuntimeException if the mail
     * cannot be sent, and at the latest when the time limit has passed, also if the server hangs.
     *
     * <p>Title, name and abstracts are untrusted input: an implementation must keep line breaks out
     * of mail headers and escape them in HTML.
     */
    void send(String address, String talkTitle, String speakerName, String oldAbstract, String newAbstract,
              Duration timeLimit);

    /** Tells that the speaker withdraws an earlier change request. Same contract as {@link #send}. */
    void sendWithdrawal(String address, String talkTitle, String speakerName, String withdrawnAbstract,
                        Duration timeLimit);
}
