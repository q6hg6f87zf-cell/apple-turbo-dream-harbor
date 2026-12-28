/** What practice Tyrone hands over when he's asked for a document. Real enough to save, open and look at. */
export const SAMPLES = {
  pdf: `Here's one for the glovebox, partner.
::doc pdf Winter Road Checklist::
Driving in the mountains between October and May asks a bit more of you and your vehicle. Go through this the night before, **not** the morning of.

## The vehicle
- [ ] Winter tires on all four corners, at least 4 mm of tread
- [ ] Battery tested this season
- [ ] Washer fluid rated for -40
- [ ] Block heater cord works
- [ ] Fuel above half a tank

## In the back
| Item | How many | Why |
|---|---:|---|
| Wool blankets | 2 | They stay warm when they're wet |
| Candles and a tin | 4 | One will take the edge off a cold cab |
| Traction mats | 2 | Quicker than digging |
| Food that won't freeze solid | 1 bag | Nuts, jerky, chocolate |

## If you get stuck
1. Stay with the vehicle. It's easier to find than you are.
2. Clear the exhaust pipe before you run the engine.
3. Run it ten minutes in every hour, with a window open a finger's width.
4. Tell somebody where you are, and when you'll call next.

> Check the road report before you leave, and tell one person your route.

Current conditions: [511 Alberta](https://511.alberta.ca)
::end::
Print it, or change anything you like and I'll write it again.`,
  word: `Here you go. Change whatever doesn't sound like you.
::doc word Squad Night Invitation::
Hello everybody,

We're getting the squad together on **Saturday, January 9** at 8 in the evening, Alberta time, and it wouldn't be the same without you.

## What's happening
- A long LIVE with everybody in it
- A trivia round, with moon rocks for the winners
- Stories from the trips so far

## What to bring
1. Something warm to drink
2. One story nobody's heard
3. A friend, if they're the good kind

Let me know by Thursday if you're in, so we can save you a spot by the fire.

See you there,

Your name
::end::`,
  excel: `Numbers all wired up. Change any of them and the totals follow.
::doc excel Truck Trip Budget::
## Costs
| What | Planned | Spent | Left |
|---|---|---|---|
| Fuel | $320.00 | $285.40 | =B2-C2 |
| Food | $180.00 | $142.75 | =B3-C3 |
| Two nights | $260.00 | $260.00 | =B4-C4 |
| Just in case | $150.00 | $0.00 | =B5-C5 |
| Total | =SUM(B2:B5) | =SUM(C2:C5) | =SUM(D2:D5) |

## Days
| Date | From | To | Kilometres |
|---|---|---|---|
| 2027-01-08 | Jasper | Prince George | 376 |
| 2027-01-09 | Prince George | Smithers | 371 |
| 2027-01-11 | Smithers | Jasper | 747 |
| Total | | | =SUM(D2:D4) |
::end::`,
} as const;
