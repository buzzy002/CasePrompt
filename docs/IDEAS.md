# Ideas for improvement

Nothing here is required or promised.

An idea that changes the rules of the game, the API or the data needs a change to [SPEC.md](SPEC.md) first. Those are marked **spec**. Ideas marked *(from the spec)* come from its "Possible improvements" section.

**Effort** is a rough guess: S is small, M is medium, L is large.

## Where to start

1. **A second case.** There is only one, and it can only surprise a player once.
2. **A first-turn example.** A new player faces an empty field.
3. **Scene descriptions for screen readers.** Today, the clues in the image are out of reach for a blind player.

## The game

| Idea | Why | Effort |
| --- | --- | --- |
| More cases, including one where the player is the defence | The engine already supports both sides (`PROSECUTION`, `DEFENCE`) | M per case |
| An example of what to type on the first turn | Shows that the player can write freely | S |
| A mentor before the trial, who asks questions without giving the answer *(from the spec)* · **spec** | Helps players who do not know what to argue | L |
| A summary at the end: evidence found, and how many pieces were missed · **spec** | Gives a reason to play again | M |
| A difficulty level that changes the number of turns · **spec** | Suits beginners and experts | M |
| Personal notes next to the evidence file · **spec** | Lets players link clues, as a detective would | M |

## Accessibility and comfort

| Idea | Why | Effort |
| --- | --- | --- |
| Show the description of the scene as text *(from the spec)* · **spec** | Makes the scene usable with a screen reader | S |
| Announce each new narration to screen readers | The answer arrives without a page change | S |
| Show the narration word by word while the model writes · **spec** | Makes the wait feel shorter. Hard: the answer is checked as a whole before it is shown | L |
| Several languages *(from the spec)* · **spec** | Opens the game to players who do not read English | L |
| A page title for each screen | Easier to find among browser tabs and in the history | S |

## Accounts

| Idea | Why | Effort |
| --- | --- | --- |
| Reset a forgotten password · **spec** | Today, a player who forgets it loses the account. Needs an email service | M |
| Change the password from the account page · **spec** | Basic security | S |
| Download my data · **spec** | Completes account deletion for privacy | S |

## Administration and costs

| Idea | Why | Effort |
| --- | --- | --- |
| An alert when the cost of a day passes a limit · **spec** | Nobody watches the dashboard all the time | M |
| Charts on the costs page | Trends are easier to see than in a table | S |
| Fetch the dollar to euro rate automatically *(from the spec)* · **spec** | It is updated by hand today | S |
| Statistics per case: games finished, won and lost · **spec** | Shows which cases are too hard or too easy | M |

## Quality and operations

| Idea | Why | Effort |
| --- | --- | --- |
| Automated browser tests of a full game, with scripted AI answers | The main path is checked by hand today | M |
| Compare several models on the trap tests | Helps choose the best balance of quality and price | M |
| Automatic database backups, with a restore test | Protects players' games in production | M |
| An alert when the site is down | `GET /api/health` (B7) makes it easy to watch | S |
| A visual editor for case files | Lets someone write a case without editing JSON | L |
