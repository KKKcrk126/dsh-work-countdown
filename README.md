# dsh-work-countdown

A live clock-out countdown in the DSH left sidebar: **seconds to the next clock-out**, **time already worked** and **today's progress**, refreshed every second.

## Where it shows

- **Sidebar footer, above Settings.** One row: `Clock-out 03:24:11`, with `Worked 05:35:49 · Today 62.0%` underneath. Collapsed to the 56 px rail it becomes a clock icon whose tooltip carries the same numbers.
- **Clock-out countdown entry** in the sidebar, and the page it opens in the centre column: the same numbers large, a phase chip (before work / working / off for today), the planned `start – end` span and its length, a progress bar, and the two time inputs.
- **Back to chat** in the page header hands the centre column back to the conversation.

## How the day is counted

- Uses the **local calendar day** in your machine's time zone. Every day is the same; weekends and holidays are not skipped.
- Before the start time: worked 0, progress 0%, the countdown points at **today's clock-out**.
- During work: worked = now − start, the countdown points at today's clock-out, progress = worked ÷ planned span.
- After clock-out: worked = the full span, progress 100%, and the countdown points at **tomorrow's clock-out** under the label "Tomorrow's clock-out".
- Defaults: `09:00` to `18:00`, a 9-hour day.

## Changing the times

- Edit either field and press **Save**; both countdowns switch to the new times at once.
- Only `HH:MM` is accepted, and the end must be later than the start. Otherwise the page says why and the saved pair stays as it was.
- The pair is stored in this browser's `localStorage` under a key scoped to the package (`dsh-work-countdown:work-hours`). Nothing is written to Host files and no request is sent. Clearing the site's data removes it, and a missing or unusable value falls back to 09:00 / 18:00.

## Turning it off

Remove or disable the bundle in **Plugins**: the footer row, the sidebar entry and the page disappear together. The centre column is handed back to the chat only while this plugin still owns it.

## Limitations

- One fixed workday: it does not follow statutory holidays or shift rotations.
- Times live in this browser on this machine, so another browser or machine starts from the defaults.

## Install

```sh
dsh plugin --profile <profile> add dsh-work-countdown
```

or install the bundled tarball:

```sh
dsh plugin --profile <profile> add ./dsh-work-countdown-1.0.0.tgz
```

Requires DSH `^0.2.0` (declared as `engines.dsh`).

## License

MIT.
