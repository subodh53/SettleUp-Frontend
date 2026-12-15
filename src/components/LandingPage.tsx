export function LandingPage() {
  return (
    <main>
      <section className="mt-8 overflow-hidden rounded-3xl bg-ink p-8 text-paper shadow-xl sm:p-12">
        <h1 className="max-w-xl text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
          Shared costs, settled without the spreadsheet.
        </h1>
        <p className="animate-reveal mt-4 max-w-prose text-paper/70">
          SettleUp records who paid and what each person consumed, then works out
          exact cents — who is owed, who owes, and one balance to settle.
        </p>

        <div
          aria-hidden="true"
          className="mt-8 max-w-sm rounded-2xl bg-paper/10 p-5 ring-1 ring-paper/20"
        >
          <p className="text-sm text-paper/60">Example balance</p>
          <p className="mt-2 flex items-baseline justify-between gap-4">
            <span className="text-paper/80">Ana</span>
            <span className="font-ledger text-2xl text-paper tabular-nums">+$24.00 owed to you</span>
          </p>
          <p className="mt-1 flex items-baseline justify-between gap-4">
            <span className="text-paper/80">Ben</span>
            <span className="font-ledger text-lg text-paper/70 tabular-nums">-$24.00 you owe</span>
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="/register"
            className="inline-flex rounded-full bg-settled px-5 py-2.5 font-semibold text-white transition hover:bg-paper hover:text-ink"
          >
            Create an account
          </a>
          <a
            href="/login"
            className="inline-flex rounded-full px-5 py-2.5 font-semibold ring-1 ring-paper/30 transition hover:bg-paper/10"
          >
            Log in
          </a>
        </div>
      </section>

      <section className="py-10">
        <h2 className="text-2xl font-semibold tracking-tight">How SettleUp works</h2>
        <ol className="mt-2 divide-y divide-rule">
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">1</span>
            <div>
              <h3 className="font-semibold">Record who paid</h3>
              <p className="mt-1 max-w-prose text-muted">
                Add a shared expense and who covered it. Shares are worked out in
                exact cents, with no rounding surprises.
              </p>
            </div>
          </li>
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">2</span>
            <div>
              <h3 className="font-semibold">See who owes whom</h3>
              <p className="mt-1 max-w-prose text-muted">
                Each group shows a single net balance per person. Positive means you
                are owed; negative means you owe.
              </p>
            </div>
          </li>
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">3</span>
            <div>
              <h3 className="font-semibold">Settle your balance</h3>
              <p className="mt-1 max-w-prose text-muted">
                Settle only your own balance when you are ready. The expenses behind
                it lock, so the record stays settled.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </main>
  );
}
