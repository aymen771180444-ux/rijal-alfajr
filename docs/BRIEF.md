# Product brief — Rijal Al-Fajr (plan v1.4)

## Problem
A grassroots campaign ("Rijal Al-Fajr") that started with six kids in Algeria spread across many countries: children attend Fajr
in the mosque and imams track them on paper. Paper is slow, cards get lost, and kids want to see their progress.

## Success
The number of children who register their attendance. Charity project, no legal entity, ~USD 35/month budget, built mostly by one person.

## Users
| Role | App | What they do |
|---|---|---|
| Child (with guardian) | Family app | Registers, scans the mosque code, sees streak, badges, leaderboards, challenges |
| Guardian (father, mother or any guardian) | Family app (same screen, settings tucked away) | Manages up to several children on one phone, reminder settings, delete data |
| Imam / mosque manager | Mosque app | Registers the mosque, shows rotating code, sees attendance, scans kid cards, adds a forgotten kid manually, runs challenges |
| Assistant (up to 4 per mosque) | Mosque app | Same as imam where the imam allows it |
| Admin (owner) | Admin web panel (later) | Approves mosques within 1 day; gets an email per request |
| Sponsor | none in-app | Gives a prize to the imam directly; optional name on the challenge |

## How attendance works
1. **Child scans the mosque** (main way): mosque phone shows a QR that changes every 30 s. The child's phone scans it, vibrates (Android) and celebrates.
2. **Mosque scans the child** (reverse way): each child has a small paper pocket card with a static QR and first name only. The imam scans cards with his phone.
3. **Manual**: imam searches by first name + father's name + age + country (+ streak) and marks the child present.
Siblings on one phone: one scan, then "who came today?" with checkboxes.

## v0.1 demo scope (this week)
Family app: create child, pocket card, scan, streak with pending state, celebration.
Mosque app: register mosque (country, then province/state dropdowns, then name + city text, type: jami/masjid/musalla, map pin), set Fajr time,
rotating code with countdown outside window, today's attendance list, scan kid cards, manual add.
Not in v0.1: challenges, leaderboards, badges, admin panel, notifications. They come in later versions (see the plan's phases).

## Later (already decided, not now)
Challenges of any length (e.g. 40/70 days) with optional prize image, start/end dates, late join until day 3, attendance at other mosques
counts up to 30% of the challenge, winners shown 3–5 days; leaderboards by mosque/country/world filtered by age (tie → younger child first);
repeatable badges; fire icon for streak; excuse days 3 per 40 requested by guardian and approved by supervisor;
reminder 30 min before Fajr (guardian can change/turn off); mosques map; contributor portal; avatar that grows; other prayers; AI helper.

## Design
iOS-style, system font, calm night-blue to dawn-gold palette. A 4-year-old must understand his screen from pictures before words.
Big buttons, one main action per screen, dopamine on success (confetti, vibration where supported), gentle comfort when a streak breaks
("you can beat your record").
