# Metis product rules (draft, edit before engine work)
- Capacity: free working-hours time (9:00-18:00 minus the 12:30-13:30 break and buffers), capped by the remaining daily focus target (6h).
- Capacity for any window (a day or a week) is also capped by the remaining weekly target (weekly target minus done minus scheduled).
- Targets: daily 6h, weekly 30h, monthly 130h. A day "fits" when planned <= target + 10 minutes.
- When Metis proposes a reduced size, it leaves at least 10 minutes free.
- Calibration factor: median of (actual / estimate) over completed tasks. Shown as "your tasks run about X% over". It adjusts every new estimate.
- Completion: completed blocks / planned blocks in the window.
- On-time start: a block started within 15 minutes of its planned start.
- Evidence level by sample size n: High n>=25, Medium 10-24, Low 6-9, Still learning n<6.
- Goal fit: neededPerWeek = remaining effort / weeks left. Capacity for goals is 20h a week (mock value). Goals are served in priority order. Verdict: Not realistic if needed > room; At risk if needed/room > 0.75; otherwise Realistic.
- Suggest-only: Metis proposes, the user confirms every change. Nothing touches the calendar before confirmation.
- In Manual mode Metis shows analysis only; it never proposes or applies schedule changes.
- The deterministic engine computes every number. The AI agent only explains and proposes.

