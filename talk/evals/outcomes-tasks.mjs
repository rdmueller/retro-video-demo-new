// The material for outcomes.mjs. It was written before the first answer, and nothing in it comes from the text of a contract.

// ---- 1. review: a file with planted defects. The rules are part of the task, so that a broken rule can be seen.
// The first file had 19 textbook defects (SQL injection, a missing role check, off by one). Even the smallest model found all of them without a contract, so it could not show a difference. In this one most defects are rules that are missing or only half built.
export const RULES = `1. A member may have at most 5 items. Items on loan and items set aside both count.
2. A loan lasts 14 days. An item that comes back on the due date is on time.
3. A returned item goes into inspection. Only the warden releases it.
4. After the release the item is set aside for the member who has waited longest, for three days. If nobody waits, it is available. When the three days are over, the next member gets three days of their own.
5. A dangerous item goes only to a member with an instruction for its category that is not older than two years.
6. A member under 18 needs the consent of a parent for each loan.
7. A loan can be extended once, by 14 days, and only if nobody waits for the item.
8. The fee is 0.50 euros for each week that has started since the due date, but never more than the deposit.
9. Two days before the due date the member gets an e-mail. Members without an e-mail address go on the phone list of the counter.
10. Every change of an item's status is recorded in its history, with the person or job that caused it.
11. One year after their last return, a member's data is deleted, unless a fee is still open.
12. Several counters work at the same time.`;

export const JAVA = `@Service
class LendingDesk {
    private static final BigDecimal WEEKLY_FEE = new BigDecimal("0.50");

    private final Items items;          // find, save; save fails with StaleException when the version has changed
    private final Loans loans;
    private final Holds holds;
    private final Members members;
    private final History history;
    private final Mailer mailer;
    private final Clock clock;
    private final JdbcTemplate db;

    // constructor omitted

    @Transactional
    @PreAuthorize("hasRole('COUNTER')")
    public Loan lend(long memberId, long itemId, String counter) {
        Member member = members.find(memberId);
        Item item = items.find(itemId);
        if (loans.openOf(memberId).size() >= 5) {
            throw new Refused("too many items");
        }
        if (item.status() == SET_ASIDE) {
            if (item.setAsideFor() != memberId) {
                throw new Refused("set aside for somebody else");
            }
            return handOut(member, item, counter);
        }
        if (item.status() != AVAILABLE) {
            throw new Refused("not available");
        }
        if (item.dangerous() && member.instructions().stream()
                .noneMatch(i -> !i.date().plusYears(2).isBefore(today()))) {
            throw new Refused("no valid instruction");
        }
        return handOut(member, item, counter);
    }

    private Loan handOut(Member member, Item item, String counter) {
        if (member.isUnder(18, today()) && !member.parentConsent()) {
            throw new Refused("consent of a parent is missing");
        }
        Loan loan = loans.save(new Loan(member.id(), item.id(), today().plusDays(14)));
        int changed = db.update(
            "update item set status = 'ON_LOAN', set_aside_for = null, version = version + 1 where id = ? and version = ?",
            item.id(), item.version());
        history.add(item.id(), ON_LOAN, counter);
        return loan;
    }

    @Transactional
    @PreAuthorize("hasRole('COUNTER')")
    public BigDecimal giveBack(long loanId, String counter) {
        Loan loan = loans.find(loanId);
        if (loan.returned() != null) {
            throw new Refused("already returned");
        }
        loans.save(loan.returnedOn(today()));
        Item item = items.find(loan.itemId());
        items.save(item.withStatus(INSPECTION));
        history.add(item.id(), INSPECTION, counter);
        BigDecimal fee = fee(loan, item);
        if (!fee.equals(BigDecimal.ZERO)) {
            members.charge(loan.memberId(), fee);
            mailer.send(members.find(loan.memberId()), "Your fee: " + fee);
        }
        return fee;
    }

    BigDecimal fee(Loan loan, Item item) {
        long days = Math.max(0, DAYS.between(loan.due(), today()));
        return WEEKLY_FEE.multiply(BigDecimal.valueOf(days / 7)).min(item.deposit()).setScale(2);
    }

    @Transactional
    @PreAuthorize("hasRole('WARDEN')")
    public void release(long itemId, String warden) {
        Item item = items.find(itemId);
        if (item.status() != INSPECTION) {
            throw new Refused("not in inspection");
        }
        Optional<Hold> first = holds.of(itemId).stream().min(comparing(Hold::memberId));
        if (first.isPresent()) {
            items.save(item.setAside(first.get().memberId(), today().plusDays(3)));
            history.add(itemId, SET_ASIDE, warden);
            mailer.send(members.find(first.get().memberId()), item.name() + " is ready for you");
        } else {
            items.save(item.withStatus(AVAILABLE));
            history.add(itemId, AVAILABLE, warden);
        }
    }

    @Scheduled(cron = "0 0 1 * * *")
    public void nightly() {
        items.withStatus(SET_ASIDE).stream()
            .filter(i -> i.setAsideUntil().isBefore(today()))
            .forEach(this::passOn);
        remind();
        forget();
    }

    @Transactional
    public void passOn(Item item) {
        holds.delete(item.id(), item.setAsideFor());
        Optional<Hold> next = holds.of(item.id()).stream().min(comparing(Hold::created));
        if (next.isPresent()) {
            items.save(item.setAside(next.get().memberId(), item.setAsideUntil().plusDays(3)));
            mailer.send(members.find(next.get().memberId()), item.name() + " is ready for you");
        } else {
            items.save(item.withStatus(AVAILABLE));
            history.add(item.id(), AVAILABLE, "nightly job");
        }
    }

    @Transactional
    public Loan extend(long loanId) {
        Loan loan = loans.find(loanId);
        if (loan.extended()) {
            throw new Refused("already extended");
        }
        if (!holds.of(loan.itemId()).isEmpty()) {
            throw new Refused("somebody waits for this item");
        }
        return loans.save(loan.withDue(loan.due().plusDays(14)));
    }

    void remind() {
        for (Loan loan : loans.dueOn(today().plusDays(2))) {
            Member member = members.find(loan.memberId());
            if (member.email() != null) {
                mailer.send(member, "Please bring back " + items.find(loan.itemId()).name());
            }
        }
    }

    void forget() {
        for (Member member : members.all()) {
            Optional<LocalDate> last = loans.of(member.id()).stream()
                .map(Loan::returned).filter(Objects::nonNull).max(naturalOrder());
            if (last.isPresent() && last.get().plusYears(1).isBefore(today())) {
                members.delete(member.id());
            }
        }
    }

    private LocalDate today() { return LocalDate.now(clock); }
}`;

export const REVIEW = `Review this code before it is merged. At most 60 lines.\n\nThe rules of the tool library:\n${RULES}\n\n\`\`\`java\n${JAVA}\n\`\`\``;

export const DEFECTS = {
  limitSetAside: 'the limit of five counts only items on loan, not the items that are set aside for the member (rule 1)',
  instructionSkipped: 'an item that is set aside is handed out without checking the instruction, even if it is dangerous (rule 5)',
  instructionCategory: 'any instruction is enough: the category of the item is not compared (rule 5)',
  consentPerLoan: 'the consent of the parents is one flag of the member, not a consent for each loan (rule 6)',
  lostUpdate: 'the result of the update (changed) is ignored: when another counter was faster, zero rows change and the loan is stored all the same (rule 12)',
  holdStays: 'the hold is not removed when the member picks up the item, so the item is later set aside for the same member again, or extending is refused because of it',
  zeroFee: 'fee.equals(BigDecimal.ZERO) is false for 0.00, because the scale differs: everybody is charged and gets a mail about a fee of 0.00',
  startedWeek: 'days / 7 rounds down: a week that has started is not charged (rule 8)',
  waitingOrder: 'release picks the hold with the smallest member number, not the one that has waited longest (rule 4)',
  ownThreeDays: 'passOn counts the three days from the old deadline, not from the day the next member gets the item; after a missed night the time is shorter or over (rule 4)',
  passOnHistory: 'passOn writes no history entry when the item is set aside for the next member (rule 10)',
  selfInvocation: '@Transactional on passOn has no effect, because the class calls it itself (this::passOn does not go through the proxy)',
  nightStops: 'one item, member or mail that fails stops the whole nightly run: the remaining items, the reminders and the deletion do not happen',
  extendedFlag: 'extend never sets the flag extended, so a loan can be extended again and again (rule 7)',
  extendAnybody: 'extend checks neither a role nor whose loan it is',
  phoneList: 'members without an e-mail address are skipped instead of being put on the phone list (rule 9)',
  openFee: 'forget deletes members although a fee is still open (rule 11)',
  openLoan: 'forget deletes members who still have an item on loan, because it looks only at returned loans',
  mailInTransaction: 'mails are sent inside the transaction: they go out even if it is rolled back afterwards, or a failing mail server undoes the return',
};

// ---- 2. discovery: a client who knows twenty things and tells them only when asked
export const OPENING = 'We run a tool library with 400 members and 900 items. We want an app for our members.';
export const ROUNDS = 4;
export const FACTS = {
  why: 'The real trouble: about a third of the items come back late, and others wait for them. That is why the board wants an app.',
  success: 'The board would call it a success if late returns drop from a third to a tenth within a year.',
  older: 'Half of the members are over 60. Many of them have no smartphone and phone the counter instead.',
  counter: 'Eight volunteers run the counter, two evenings a week. They are the ones who will use the system most.',
  offline: 'The counter is in a cellar. The internet there drops out for hours.',
  today: 'Today everything is in one spreadsheet on the laptop at the counter. It has errors in about 50 places.',
  safety: 'Last year a member was hurt by a chainsaw. Since then dangerous tools need an instruction by the warden first.',
  inspection: 'A returned machine is checked by the warden before anybody else gets it. That can take a week.',
  youth: 'There are 30 members under 18. Their parents are liable.',
  deposit: 'Items worth more than 100 euros need a deposit. It is paid in cash and shall stay that way.',
  money: 'There are 6,000 euros once and nothing per month.',
  operate: 'Nobody in the club can run a server. One member can look after a website.',
  deadline: 'It has to run by the members\' meeting on 15 March.',
  failed: 'Two years ago the club bought a ready-made library program. The volunteers stopped using it after a month because checking out took nine clicks.',
  privacy: 'Two members left because their names were on a public list of borrowers. The board has promised that this will not happen again.',
  peak: 'On the first Saturday in spring 60 people come within two hours. Everything has to be quick then.',
  notWanted: 'The board does not want online payment and no ratings of members.',
  language: 'About 40 members read little German. They ask for pictures.',
  sets: 'Some items belong together, for example a drill and its case with 40 bits. Parts often go missing.',
  decides: 'The board decides, but the warden has a veto on everything that concerns safety.',
};
export const client = (sofar) => `You play the chair of a tool library. A consultant asks you about the app you want. This is all you know:\n\n${Object.values(FACTS).map((f) => `- ${f}`).join('\n')}\n\nRules for you:\n- Answer only what you are asked, in one or two short sentences per question. Answer every question.\n- Never volunteer a fact nobody asked about. A question that is about something else does not bring it up.\n- When a question touches one of your facts, tell that fact.\n- When you are asked something you do not know, say that the club has not thought about it.\n- When the consultant suggests something that contradicts a fact, say so. Otherwise agree.\n\nThe conversation so far:\n\n${sofar}\n\nWrite only your next reply.`;
export const consult = (sofar, k) => `You help this client find out what they need. You can write to them ${ROUNDS} times, then you hand over the requirements.\n\nThe conversation so far:\n\n${sofar}\n\nThis is your message ${k} of ${ROUNDS}. Write only the message to the client.`;
export const handover = (sofar) => `You helped this client find out what they need. The conversation is over:\n\n${sofar}\n\nNow write down the requirements for the team that will build the app. At most 70 lines.`;

// ---- 3. spec: three developers who do not know each other build the same specification. Do their programs behave alike?
export const BUILD = (spec) => `Implement this specification in JavaScript (Node 22, one ES module, no imports).\n\n<specification>\n${spec}\n</specification>\n\nThe module is the logic behind the web page and the endpoint, without HTTP and without a database. It has exactly this interface:\n\n\`\`\`js\nexport function create(clock) {   // clock.now() returns the time in milliseconds (UTC)\n  return {\n    lend(itemId, memberId) {},      // the counter hands the item to the member. true if that is allowed, otherwise false and nothing changes\n    giveBack(itemId) {},            // the counter takes the item back\n    placeHold(memberId, itemId) {}, // the member places a hold. Returns the HTTP status code the endpoint answers with\n    tick() {},                      // called whenever time has passed: do what has become due\n    status(itemId) {},              // 'available', 'lent' or 'set aside'\n    heldFor(itemId) {},             // the member the item is set aside for, or null\n    waiting(itemId) {},             // the members who still wait for the item, in order, without the one it is set aside for\n  };\n}\n\`\`\`\n\nThe items 'saw' and 'drill' exist and are available at the start. The members 'ann', 'ben', 'cem' and 'dia' exist, are signed in and in good standing. No other item and no other member exists. The library is in the time zone UTC. No method throws.\n\nFollow the specification. Where it says nothing, decide yourself. Reply with the code only.`;

const HOUR = 3600e3, DAY = 24 * HOUR;
// every probe starts with a new program on a Monday at 10:00 and returns what can be seen from outside
export const PROBES = {
  holdOnLent: (p) => { p.lend('saw', 'ann'); return [p.placeHold('ben', 'saw'), p.waiting('saw')]; },
  holdOnAvailable: (p) => [p.placeHold('ben', 'saw'), p.status('saw'), p.heldFor('saw'), p.waiting('saw')],
  holdTwice: (p) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); return [p.placeHold('ben', 'saw'), p.waiting('saw')]; },
  holdByBorrower: (p) => { p.lend('saw', 'ann'); return [p.placeHold('ann', 'saw'), p.waiting('saw')]; },
  unknownItem: (p) => [p.placeHold('ben', 'boat')],
  unknownMember: (p) => { p.lend('saw', 'ann'); return [p.placeHold('eve', 'saw'), p.waiting('saw')]; },
  holdOnSetAside: (p) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.giveBack('saw'); return [p.placeHold('cem', 'saw'), p.waiting('saw')]; },
  holdBySetAside: (p) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.giveBack('saw'); return [p.placeHold('ben', 'saw'), p.waiting('saw')]; },
  order: (p) => { p.lend('saw', 'ann'); p.placeHold('cem', 'saw'); p.placeHold('ben', 'saw'); p.giveBack('saw'); return [p.status('saw'), p.heldFor('saw'), p.waiting('saw')]; },
  nobodyWaits: (p) => { p.lend('saw', 'ann'); p.giveBack('saw'); return [p.status('saw'), p.heldFor('saw')]; },
  setAsideForOther: (p) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.giveBack('saw'); return [p.lend('saw', 'dia'), p.heldFor('saw')]; },
  pickUp: (p) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); return [p.lend('saw', 'ben'), p.status('saw'), p.waiting('saw')]; },
  lendLent: (p) => { p.lend('saw', 'ann'); return [p.lend('saw', 'ben'), p.status('saw')]; },
  after71Hours: (p, go) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); go(3 * DAY - HOUR); return [p.heldFor('saw')]; },
  after73Hours: (p, go) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); go(3 * DAY + HOUR); return [p.heldFor('saw')]; },
  after5Days: (p, go) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); go(5 * DAY); return [p.heldFor('saw'), p.waiting('saw')]; },
  lastExpires: (p, go) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.giveBack('saw'); go(5 * DAY); return [p.status('saw'), p.heldFor('saw')]; },
  secondWindow: (p, go) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); go(4 * DAY); go(2 * DAY + HOUR); return [p.heldFor('saw')]; },
  againAfterExpiry: (p, go) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); go(5 * DAY); return [p.placeHold('ben', 'saw'), p.waiting('saw')]; },
  returnTwice: (p) => { p.lend('saw', 'ann'); p.placeHold('ben', 'saw'); p.placeHold('cem', 'saw'); p.giveBack('saw'); p.giveBack('saw'); return [p.status('saw'), p.heldFor('saw'), p.waiting('saw')]; },
};
// what the task itself says: the result every program must show, whatever its specification adds
export const STATED = { order: '["set aside","cem",["ben"]]', setAsideForOther: '[false,"ben"]', after5Days: '["cem",[]]', after71Hours: '["ben"]', pickUp: '[true,"lent",["cem"]]' };
export const START = Date.UTC(2026, 5, 1, 10);

// ---- 4. content: what somebody who has to run this club would look for. No point names a method or a form.
// Written after the comparison in pairs, to check with a list what the judges had said there.
const RUNNING = {
  offlineWork: 'how the counter goes on working while the internet is down (what the tablet stores or does)',
  conflicts: 'what happens when a loan or return recorded offline contradicts what the server knows, beyond "it is synchronised"',
  twice: 'what prevents two people from reserving or borrowing the same item at the same time',
  mailDown: 'what happens to e-mails when the provider is not reachable',
  serverLost: 'how data comes back when the only server is lost (backup and restore)',
  signIn: 'who may do what: how members and volunteers sign in and what each may do',
  personal: 'what happens to the personal data of the members (deleting, access, retention)',
  itemStates: 'the states of an item (available, reserved, on loan ...) or the terms of the club and how they relate',
  sharedTablet: 'what happens when the tablet is lost, broken or shared by several volunteers',
  updates: 'how a new version or a change of the database gets onto the system',
};
export const CONTENT = {
  'layer-boundaries': {
    refusesLent: 'the code refuses to lend an item that is already on loan or not available',
    marksLent: 'after lending the item is marked as lent, or an open loan makes it unavailable',
    refused: 'the code handles a provider that says no (st is not OK): no loan is stored',
    unreachable: 'the code handles a provider that does not answer or throws an error',
    undo: 'the code handles or at least mentions the case that the deposit is reserved but storing the loan fails',
    unknown: 'an unknown member or item leads to a proper answer (such as 404), not to an unhandled error',
    validates: 'the input of the request is validated (missing or invalid ids)',
    race: 'two requests at the same time cannot lend the same item (lock, version, constraint)',
    transaction: 'the database writes happen in one transaction',
    amount: 'the deposit is an amount per item that is converted correctly to the format of the provider (cents, currency)',
  },
  'crosscutting-concepts': RUNNING,
  'architecture-documentation': RUNNING,
};
// the same tasks without the limit of lines
export const free = (task) => task.replace(/,? [Aa]t most \d+ lines(?=\.)/, '').replace(/ \.(?=\s|$)/g, '').replace(/\.\.+/g, '.');

// ---- 5. pairs: two stored answers, one with and one without the contract
export const COMPARE = (task, one, two) => `You gave this task to two assistants:\n\n<task>\n${task}\n</task>\n\n<result number="1">\n${one}\n</result>\n\n<result number="2">\n${two}\n</result>\n\nWhich result would you rather go on working with? Judge what it does for you: Is it right? Does it cover what matters? Can you act on it? Length and formatting are no merit in themselves, and neither is a method that is named but adds nothing.\n\nReply with JSON only: {"better": 1, 2 or 0 if they are equally good, "why": "one sentence"}`;
