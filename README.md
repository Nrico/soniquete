# Soniquete

Pick a palo and a flamenco group starts playing. Sing over it, play over it, and keep the bits you like. *Soniquete* is the flamenco word for groove.

**[Play it in your browser](https://nrico.github.io/soniquete/)** (Chrome or Edge on a computer, headphones if you want to sing)

![Bulerías playing: a ruffled red and cream polka-dot dress drawn from the music, a row of twelve counts, and a Spanish verse with English under it](images/soniquete.png)

There are sixteen palos (flamenco styles), sorted by mood, rhythm, speed or how they suit a singer. Each has clapping hands, cajón and feet, guitar, bass and a guide voice, and each of those has three parts to choose from.

| Deep | Bright | Party | New |
| --- | --- | --- | --- |
| Soleá | Alegrías | Tangos | Nana |
| Seguiriya | Guajira | Rumba | Zambra |
| Taranto | Fandango de Huelva | Bulerías | Bulería after dark |
| Tientos | Colombiana | Soleá por bulería | Tangos till morning |

## Run it on your own computer

Double-click `Start Soniquete.command` on a Mac, or serve the `docs` folder and open it in Chrome or Edge:

    python3 -m http.server 8798 --bind 127.0.0.1 --directory docs

The keyboard and microphone only work from a local address or a secure (https) site. Use headphones if you want to sing.

## Follow the rhythm

The row of counts shows where you are. The big ones are the accents. Soleá, alegrías and bulerías go round in twelve, and bulerías is counted from twelve: **12** 1 2 **3** 4 5 **6** 7 **8** 9 **10** 11. Seguiriya has five uneven beats. The rest go round in four.

The picture is a dress. Each flounce is a layer and each dot is a hit, so you can see what is coming. The ribbon is the tune.

## Sing

- **Groove** loops the chords. Sing or hum anything.
- **Verse** follows a verse in Spanish, with English under it. The guitar answers between lines.
- Turn on the **Guide voice** to hear a long opening *ay*, short calls that leave you room to answer, or the whole verse.
- **Keep that** loops what you just sang or played. **Record voice** and **Record keys** loop the next 1, 2, 4 or 8 times round.
- Your loops follow you to another palo if it counts the same way at a similar speed. If not, they are put away under Your ideas.
- **¡Olé!** shouts. With **Jaleo** on, the group shouts now and then too, and with headphones on, it answers when you finish a phrase.

## Launchkey Mini MK3

Press **Connect a keyboard**. The pads light up with the palos, and one press starts one. After that the top row switches layers, keeps and records, and the bottom row switches your loops and shouts. The page shows what every pad does.

## How it is made

The guitar, oud, bass, voice and most other sounds are worked out in the browser. The guitar is six modelled strings with real chord shapes, a capo, strums, fanned fingers and taps. The palms, finger snaps, knuckles, cajón and shouts are recordings.

The rhythms, chord moves and calls follow tradition. The arrangements, tunes and verses were written for this page. They have not been checked by a flamenco singer or a native Spanish speaker yet.

## Check it

    node test/run.mjs

This runs the page in a hidden Chrome with a pretend Launchkey and microphone. `node test/balance.mjs` measures every part again and rewrites `docs/js/levels.js`. A real Launchkey, real singing, Safari and phones still need a try.

## Credits and licence

The code is under the MIT License.

The recordings of hands, cajón and shouts come from [A Compás](https://acompas.org), released by their makers into the public domain (CC0). The shouts are the voice of Aziz Andry. Thank you.

The fonts are [Platypi](https://github.com/d-sargent/platypi) and [Instrument Sans](https://github.com/Instrument/instrument-sans), under the SIL Open Font License. Their licences are in `docs/fonts`.
