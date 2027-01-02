# Scheduler

The scheduler answers one question: given the state of a card and the answer of the user, when is
the card due again? It implements the SM-2 algorithm. The public names of the package
`engram.scheduler` are `Grade`, `CardState`, `IntervalRule`, `new_card`, `schedule` and
`interval_rule`.

## Types

`Grade` is the answer of the user. Its value is the SM-2 quality `q`, so a formula can use a grade
directly.

| Grade | `q` | Meaning |
|:------|:---:|:--------|
| `AGAIN` | 1 | The user did not remember the card |
| `HARD` | 3 | The user remembered it with serious difficulty |
| `GOOD` | 4 | The user remembered it after a short hesitation |
| `EASY` | 5 | The user remembered it without effort |

`CardState` is the state of one card. It is a frozen dataclass, so it cannot change after it is
created.

| Field | Meaning |
|:------|:--------|
| `ease_factor` | How easy the card is. A larger value makes the intervals grow faster |
| `interval_days` | The number of whole days between the last review and the due date |
| `repetitions` | The number of successful reviews in a row |
| `due` | The moment when the card must be reviewed; always timezone-aware |

`new_card(now)` creates the state of a card that was never reviewed: the ease factor 2.5, no
repetitions, an interval of zero days, and `due` equal to `now`.

## The `schedule` function

`schedule(state, grade, now)` returns the new `CardState` after a review.

```mermaid
flowchart TD
    start["schedule(state, grade, now)"] --> again{"grade is AGAIN?"}
    again -- yes --> lapse["repetitions = 0<br/>interval = 1 day<br/>ease factor unchanged"]
    again -- no --> ease["update the ease factor<br/>never below 1.3"]
    ease --> reps["repetitions + 1"]
    reps --> which{"repetitions"}
    which -- "1" --> first["interval = 1 day"]
    which -- "2" --> second["interval = 6 days"]
    which -- "3 or more" --> grow["interval = previous interval<br/>x ease factor, halves round up"]
    lapse --> due["due = now + interval"]
    first --> due
    second --> due
    grow --> due
    due --> result["return a new CardState"]
```

The ease factor changes by `0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)`:

| Grade | Change of the ease factor |
|:------|:-------------------------:|
| `EASY` | +0.10 |
| `GOOD` | 0 |
| `HARD` | -0.14 |

The new ease factor is rounded to 2 decimals and is never below 1.3. The interval uses the ease
factor after the update, so a grade acts at once. A new card answered with `GOOD`, `GOOD` and
`EASY` gets these results:

| Answer | Ease factor | Repetitions | Interval |
|:-------|:-----------:|:-----------:|:---------|
| `GOOD` | 2.5 | 1 | 1 day |
| `GOOD` | 2.5 | 2 | 6 days |
| `EASY` | 2.6 | 3 | 16 days (6 x 2.6 = 15.6) |

## The rule behind an interval

`interval_rule(repetitions)` names the branch that a review took, from the repetitions that it
left. It gives `lapse` for 0, `first_pass` for 1, `second_pass` for 2 and `multiplied` for 3 or
more. `IntervalRule` has one more value, `new`, for a card that has no review. The function stands
next to `schedule`, because it follows the same conditions and must change with them.

## Properties

- **Pure.** The function does not read the clock, the database or the network. The caller passes
  `now`, so equal arguments give equal results.
- **Immutable.** The function never changes the state it receives. It returns a new one.
- **Timezone-aware.** A naive `datetime` is rejected with a `ValueError` when the state is created.
- **Independent.** The package imports only the standard library.
