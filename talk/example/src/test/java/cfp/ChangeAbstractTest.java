package cfp;

import static cfp.Outcome.*;
import static cfp.TalkState.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ChangeAbstractTest {
    private static final ZonedDateTime DEADLINE =
            ZonedDateTime.of(2027, 1, 31, 23, 59, 0, 0, ZoneId.of("Europe/Berlin"));
    private static final Instant ON_TIME = DEADLINE.toInstant().minusSeconds(60);
    private static final Instant LATE = DEADLINE.toInstant().plusNanos(1);
    private static final Speaker ADA = new Speaker("ada", "Ada");

    @Mock Talks talks;
    @Mock ChangeRequests requests;
    @Mock CommitteeMailer mailer;
    @Mock Clock clock;

    ChangeAbstract useCase;

    @BeforeEach
    void setUp() {
        useCase = new ChangeAbstract(talks, requests, mailer,
                new Conference(DEADLINE, "pc@example.org"), clock);
    }

    private void givenTalk(TalkState state) {
        when(talks.find("t1")).thenReturn(Optional.of(new Talk("t1", ADA, "Title", "Old", state)));
    }

    private void givenReceivedAt(Instant instant) {
        when(clock.instant()).thenReturn(instant);
    }

    private void givenTalkStillChangeable() {
        when(talks.saveAbstractIfChangeable(eq("t1"), any(), any())).thenReturn(true);
    }

    private void givenRequestStoredAs(long requestId) {
        when(requests.addNotNotified(any()))
                .thenReturn(new ChangeRequests.Stored(requestId, Optional.empty()));
    }

    private void givenMailFails(Throwable failure) {
        doThrow(failure).when(mailer).send(any(), any(), any(), any(), any(), any());
    }

    private Outcome adaChangesTo(String text) {
        return useCase.change("t1", "ada", text);
    }

    private void assertNothingChanged() {
        verify(talks, never()).saveAbstractIfChangeable(any(), any(), any());
        verifyNoInteractions(requests, mailer);
    }

    @Test
    @DisplayName("BR-1 another speaker is refused")
    void otherSpeaker() {
        givenTalk(SUBMITTED);
        assertEquals(REFUSED_NOT_THE_SPEAKER, useCase.change("t1", "bob", "New"));
        assertNothingChanged();
    }

    @Test
    @DisplayName("BR-1 an unknown talk is an error and nothing changes")
    void unknownTalk() {
        when(talks.find("t1")).thenReturn(Optional.empty());
        assertThrows(IllegalArgumentException.class, () -> adaChangesTo("New"));
        assertNothingChanged();
    }

    @ParameterizedTest
    @EnumSource(names = {"SUBMITTED", "ACCEPTED"})
    @DisplayName("BR-2 submitted and accepted talks can be changed")
    void changeableStates(TalkState state) {
        givenTalk(state);
        givenReceivedAt(ON_TIME);
        givenTalkStillChangeable();
        assertEquals(SAVED, adaChangesTo("New"));
        verify(talks).saveAbstractIfChangeable("t1", "New", ON_TIME);
    }

    @ParameterizedTest
    @EnumSource(names = {"REJECTED", "WITHDRAWN"})
    @DisplayName("BR-2 rejected and withdrawn talks are refused")
    void unchangeableStates(TalkState state) {
        givenTalk(state);
        assertEquals(REFUSED_TALK_STATE, adaChangesTo("New"));
        assertNothingChanged();
    }

    @Test
    @DisplayName("BR-2 refused if the talk stops being changeable before an on-time save")
    void stateChangesBeforeSave() {
        givenTalk(SUBMITTED);
        givenReceivedAt(ON_TIME);
        when(talks.saveAbstractIfChangeable("t1", "New", ON_TIME)).thenReturn(false);
        assertEquals(REFUSED_TALK_STATE, adaChangesTo("New"));
    }

    @Test
    @DisplayName("BR-2 refused if the talk stops being changeable before a request is stored")
    void stateChangesBeforeRequest() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        when(requests.addNotNotified(any())).thenReturn(new ChangeRequests.TalkNotChangeable());
        assertEquals(REFUSED_TALK_STATE, adaChangesTo("New"));
        verifyNoInteractions(mailer);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   ", " \n\t "})
    @DisplayName("BR-3 blank text is refused")
    void blankText(String text) {
        givenTalk(SUBMITTED);
        assertEquals(REFUSED_TEXT, adaChangesTo(text));
        assertNothingChanged();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "\u00A0", "\u2007", "\u202F",      // non-breaking spaces
            "\u200B", "\u2060", "\uFEFF",      // zero width
            "\u0000", "\u0085",                // controls
            "\u3164", "\u2800", "\uFE0F",      // fillers and a lone variation selector
            " \u200B \u00A0 "})
    @DisplayName("BR-3 text of invisible characters only is refused")
    void invisibleText(String text) {
        givenTalk(SUBMITTED);
        assertEquals(REFUSED_TEXT, adaChangesTo(text));
        assertNothingChanged();
    }

    @Test
    @DisplayName("BR-3 invisible characters next to visible ones are kept")
    void invisibleWithinText() {
        givenTalk(SUBMITTED);
        givenReceivedAt(ON_TIME);
        givenTalkStillChangeable();
        String text = "\u00A0New\u200B";
        assertEquals(SAVED, adaChangesTo(text));
        verify(talks).saveAbstractIfChangeable("t1", text, ON_TIME);
    }

    @ParameterizedTest
    @ValueSource(strings = {"a", "😀"})
    @DisplayName("BR-3 2,000 code points are saved in full")
    void longestText(String character) {
        givenTalk(SUBMITTED);
        givenReceivedAt(ON_TIME);
        givenTalkStillChangeable();
        assertEquals(SAVED, adaChangesTo(character.repeat(2000)));
        verify(talks).saveAbstractIfChangeable("t1", character.repeat(2000), ON_TIME);
    }

    @ParameterizedTest
    @ValueSource(strings = {"a", "😀"})
    @DisplayName("BR-3 2,001 code points are refused")
    void tooLongText(String character) {
        givenTalk(SUBMITTED);
        assertEquals(REFUSED_TEXT, adaChangesTo(character.repeat(2001)));
        assertNothingChanged();
    }

    @Test
    @DisplayName("BR-4 unchanged text does nothing")
    void unchangedText() {
        givenTalk(SUBMITTED);
        givenReceivedAt(ON_TIME);
        assertEquals(UNCHANGED, adaChangesTo("Old"));
        assertNothingChanged();
    }

    @Test
    @DisplayName("BR-4 late unchanged text without a change request does nothing")
    void lateUnchangedTextWithoutRequest() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        when(requests.addNotNotified(any())).thenReturn(new ChangeRequests.NothingToChange());
        assertEquals(UNCHANGED, adaChangesTo("Old"));
        verifyNoInteractions(mailer);
    }

    @Test
    @DisplayName("BR-7, BR-8 taking back a late change is mailed as a withdrawal of the earlier request")
    void takeBackLateChange() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        when(requests.addNotNotified(any())).thenReturn(new ChangeRequests.Stored(8L, Optional.of("New")));
        assertEquals(REQUEST_RECEIVED, adaChangesTo("Old"));
        verify(requests).addNotNotified(new ChangeRequest("t1", "Old", LATE));
        verify(mailer).sendWithdrawal("pc@example.org", "Title", "Ada", "New", Duration.ofSeconds(10));
        verifyNoMoreInteractions(mailer);
        verify(requests).clearNotNotified(8L);
    }

    @Test
    @DisplayName("BR-4, BR-10 repeating the latest request is received, with no second mail")
    void sameAsLatestRequest() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        when(requests.addNotNotified(any())).thenReturn(new ChangeRequests.SameAsLatest());
        assertEquals(REQUEST_RECEIVED, adaChangesTo("New"));
        verifyNoInteractions(mailer);
        verify(requests, never()).clearNotNotified(anyLong());
    }

    @Test
    @DisplayName("BR-5, BR-6 a change exactly at the deadline is saved")
    void exactlyAtDeadline() {
        givenTalk(SUBMITTED);
        givenReceivedAt(DEADLINE.toInstant());
        givenTalkStillChangeable();
        assertEquals(SAVED, adaChangesTo("New"));
        verify(talks).saveAbstractIfChangeable("t1", "New", DEADLINE.toInstant());
        verifyNoInteractions(requests, mailer);
    }

    @Test
    @DisplayName("BR-5, BR-7 each different late change is a request of its own")
    void lateChanges() {
        givenTalk(SUBMITTED);
        when(clock.instant()).thenReturn(LATE, LATE.plusSeconds(5));
        givenRequestStoredAs(1L);
        adaChangesTo("New");
        adaChangesTo("Newer");
        verify(requests).addNotNotified(new ChangeRequest("t1", "New", LATE));
        verify(requests).addNotNotified(new ChangeRequest("t1", "Newer", LATE.plusSeconds(5)));
        verify(talks, never()).saveAbstractIfChangeable(any(), any(), any());
    }

    @Test
    @DisplayName("BR-7 a crash before the mail leaves the mark")
    void crashBeforeMail() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        givenRequestStoredAs(7L);
        givenMailFails(new Error("crash"));
        assertThrows(Error.class, () -> adaChangesTo("New"));
        verify(requests).addNotNotified(new ChangeRequest("t1", "New", LATE));
        verify(requests, never()).clearNotNotified(anyLong());
    }

    @Test
    @DisplayName("BR-8, BR-10, BR-11 stores, mails the committee with a time limit, then clears the mark")
    void committeeIsMailed() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        givenRequestStoredAs(7L);
        assertEquals(REQUEST_RECEIVED, adaChangesTo("New"));
        InOrder order = inOrder(requests, mailer);
        order.verify(requests).addNotNotified(new ChangeRequest("t1", "New", LATE));
        order.verify(mailer).send("pc@example.org", "Title", "Ada", "Old", "New", Duration.ofSeconds(10));
        order.verify(requests).clearNotNotified(7L);
    }

    @Test
    @DisplayName("BR-9, BR-10 the request survives a mail failure")
    void mailFails() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        givenRequestStoredAs(7L);
        givenMailFails(new RuntimeException("down"));
        assertEquals(REQUEST_RECEIVED, adaChangesTo("New"));
        verify(requests).addNotNotified(any());
        verify(requests, never()).clearNotNotified(anyLong());
    }

    @Test
    @DisplayName("BR-10 the speaker is told even if clearing the mark fails")
    void clearingFails() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        givenRequestStoredAs(7L);
        doThrow(new RuntimeException("db")).when(requests).clearNotNotified(anyLong());
        assertEquals(REQUEST_RECEIVED, adaChangesTo("New"));
    }

    @Test
    @DisplayName("BR-7 if storing fails, no mail is sent (ADR 1)")
    void storingFails() {
        givenTalk(SUBMITTED);
        givenReceivedAt(LATE);
        when(requests.addNotNotified(any())).thenThrow(new IllegalStateException("db"));
        assertThrows(IllegalStateException.class, () -> adaChangesTo("New"));
        verifyNoInteractions(mailer);
    }
}
