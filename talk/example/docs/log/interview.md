# Interview: from two sentences to a spec

25 December 2026. One session, Claude Opus 5.6. Quoted: the client. Not quoted: the model, unabridged.
The part of the client was played by Claude as well.

> Feature request: A speaker changes the abstract of a submitted talk. Before the submission deadline the change is saved at once. After the deadline the change is stored as a change request and the program committee is notified by mail.
>
> Interview me until you can write the spec. Do not write any file yet.

---

The repo has only a build file: no talk, deadline or mail code and no existing spec. The feature therefore starts from zero, and nothing in the code constrains your answers.

This first round has one question each on **when** a change is possible, **which side** of the deadline it falls on, and **what happens** afterwards.

**1. Eligibility: in which states of a talk may the abstract still be changed?**
Think of a talk that was already rejected, or withdrawn by the speaker, or accepted and printed in the programme. What should a change to each of these mean?
*My suggestion:* allow changes while the talk is submitted or accepted, and refuse them once it is rejected or withdrawn.

**2. Boundary: what exactly is "the deadline"?**
A speaker opens the form at 23:58 and clicks save at 00:01. The deadline was 24:00 in the conference's time zone, but it is still afternoon where the speaker is. Which moment counts, and whose clock?
*My suggestion:* one deadline per conference, stored as an instant with a time zone. The time the server receives the save decides, and a save exactly at the deadline still counts as before it.

**3. Outcome: where does this feature end after the deadline?**
Once the change request is stored and the mail is sent, someone will want to say yes or no. Is that decision part of this feature? If it is, who on the committee may decide, and what does the speaker learn?
*My suggestion:* include approve and reject, because otherwise a stored request can never take effect. Any single committee member decides, the original abstract stays valid until approval, and the speaker is told the result by mail.

You can reply "1 ok, 2 ok, 3 …" and only write out where you disagree. The next round depends on your answer to 3, and will probably cover several open requests for the same talk, failed mail delivery and rules for the abstract itself.

---

> 1 ok. 2 ok: the server's clock decides, and a save exactly at the deadline still counts. 3: no. Approving and rejecting is a later feature. This one ends when the request is stored and the committee has its mail. Only the speaker who submitted the talk may change it.

---

Settled so far:

- Only the speaker who submitted the talk may change its abstract, and only while the talk is submitted or accepted.
- There is one deadline per conference, the server's clock decides, and a save exactly at the deadline counts as before it.
- After the deadline, the original abstract stays valid. The feature ends with the request stored and the committee mailed; approve and reject are out of scope.

The second round follows a late change along its path: **the text** coming in, **the request** being stored, **the mail** going out.

**1. Text: which new abstracts do you refuse?**
What should happen if the speaker saves an empty abstract, one of 20,000 characters, or exactly the text that is already there?
*My suggestion:* refuse blank text and anything over 2,000 characters, with the same limits before and after the deadline. Unchanged text is accepted but does nothing: no request, no mail.

**2. Request: what does a second late change do to the first?**
A speaker sends a change on Monday and corrects a typo in it on Tuesday. Nobody can decide on requests yet, so the first is still open. Should the committee later find one request or two?
*My suggestion:* at most one open request per talk. The newer one replaces the older as the open request, the older is kept and marked as superseded, and the committee gets a new mail.

**3. Mail: who gets it, and what if it cannot be sent?**
If the mail server is down when the speaker clicks save, should the speaker see an error and lose the change, or should the request survive without the committee knowing yet? And does "the committee" mean one shared address or every member?
*My suggestion:* one configured committee address per conference. The request is stored first and survives a mail failure. The unsent mail is recorded and retried, and the speaker sees that the request was received. The mail contains the talk title, the speaker, and the old and new abstract.

If you accept all three, I have enough to write the spec. I would then summarise the rules for your go-ahead before I create `docs/spec.adoc`.

---

> 1 ok. 2: keep it simple. Every late change is a request of its own, stored with its time. 3: one committee address. The request must survive a mail failure; mark it as not notified. Retrying is a later feature.
>
> Go ahead: write docs/spec.adoc and the one ADR this feature needs, about what happens first after the deadline, storing or mailing. Only what we decided, nothing invented. The spec must fit on two printed pages.

---

I've written the spec and the ADR, but I couldn't check the page count. I have no way to render AsciiDoc here, so please check a print preview. I shortened the spec to about 100 lines to fit two pages.

- **Spec (`docs/spec.adoc`):** one use case, ten business rules (BR-1 to BR-10) and eight acceptance scenarios. Each scenario names the rule it proves, and every rule has at least one.
- **ADR (`docs/adr/0001-store-before-mail.adoc`):** store first, then mail. Store first wins the Pugh matrix by +1 against mail first. Its one disadvantage is that a request can exist without the committee knowing.

Please check two points:

1. **Crash gap:** you decided that a failed mail marks the request as not notified. If the system crashes after storing but before mailing, no mail goes out and the mark is never set. The ADR lists this as a consequence. To close the gap, we could store every request as "not notified" and clear the mark once the mail is sent. I recommend this, but it changes BR-7 and BR-9, so it's your decision.
2. **"Unchanged" after the deadline:** I compare the new text with the valid abstract, not with earlier change requests. If a speaker sends the same late change twice, that makes two requests and two mails. This follows from "every late change is a request of its own".

**Should I close the crash gap as described, or leave it as documented?** After that, the spec is ready for test-driven implementation. Nothing is committed yet.

---

> Close the crash gap as you described: every request is stored as not notified, and the mark is cleared once the mail is sent. Update spec and ADR.

---

The crash gap is closed: a crash can no longer leave an unmailed request without its mark. Spec and ADR both say so now.

**Spec (`docs/spec.adoc`)**
- **BR-7:** a late change is stored already marked as not notified.
- **BR-9:** if the mail fails, the request and its mark stay.
- **BR-11 (new):** once the mail is sent, the mark is cleared. I added it at the end so the existing rule numbers stay the same.
- **Use case and scenarios:** the late-change steps follow the new order. A new scenario covers a crash before the mail, and the mail scenario now also checks that the mark is cleared.

**ADR (`docs/adr/0001-store-before-mail.adoc`)**
- The decision and consequences now describe the mark. The Pugh matrix is unchanged, because the choice between storing first and mailing first is the same.
- **Remaining case:** if the system crashes after mailing but before clearing the mark, the request looks not notified although the committee has its mail. The later retry feature could then send that mail twice.

The spec grew by five lines, and I still can't render it here, so please check the two-page limit in a print preview. Nothing is committed yet.

If you're happy with both documents, the next step is implementation, test first, starting with BR-1.
