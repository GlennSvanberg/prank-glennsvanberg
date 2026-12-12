# Sound sources

Every effect under `public/sounds/` is a trimmed, peak-normalized MP3. The recordings are CC0 or public domain. `notify.mp3` is original synthesis, not a recording. None of them are taken from Windows, Teams, or other commercial products. Speech synthesis ("Nej nej nej", and Hejaklacken's spoken lines) is unchanged and is not a file.

Leading silence was trimmed on the recordings. Peaks sit around −1 to −3 dBFS (−4.5 dBFS for the melt loop) with a limiter so nothing clips. Files are 44.1 kHz. Recordings are 128–192 kbps. `notify.mp3` is LAME V2 and peaks at about −1 dBFS.

## Effects

| File          | What it is                            | Source                                                                                                                                                                                                               | License       |
| ------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `scream.mp3`  | Jumpscare yell with a short horn stab | [Demonic Woman Scream](<https://commons.wikimedia.org/wiki/File:Nick121087_-_Demonic_Woman_Scream_(cc0)_(freesound).mp3>) by Nick121087, mixed with [Car Horn](https://commons.wikimedia.org/wiki/File:Car_Horn.wav) | CC0           |
| `notify.mp3`  | Warm two-note Teams chat ping         | Original synthesis, `scripts/make-notify.mjs`: A4 (440 Hz) then C#5 (554.37 Hz) at 0.155 s, soft wooden bar, about 0.56 s. No metallic partials.                                                                     | CC0           |
| `crack.mp3`   | Glass crack                           | Layered hits from [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds)                                                                                                                                     | CC0           |
| `shatter.mp3` | Glass shatter                         | Layered hits from [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds)                                                                                                                                     | CC0           |
| `bsod.mp3`    | Falling fail sting on the blue screen | Reversed phrase of [Classic fanfare lick](https://opengameart.org/content/classic-fanfare-lick) by fvcalderan                                                                                                        | CC0           |
| `melt.mp3`    | Looping hiss for the melt effect      | [Water vaporizing on hot stones](https://commons.wikimedia.org/wiki/File:Water_vaporizing_on_hot_stones.ogg)                                                                                                         | Public domain |

## Soundboard (`board/`)

| File                                     | Source                                                                                                           | License       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------- |
| `fart-1.mp3`, `fart-2.mp3`, `fart-3.mp3` | Separate bursts from [Farting sound effects](https://commons.wikimedia.org/wiki/File:Farting_sound_effects.webm) | CC0           |
| `burp.mp3`                               | [Burp](https://commons.wikimedia.org/wiki/File:Burp.ogg)                                                         | Public domain |
| `yawn.mp3`                               | [Yawning 1](https://commons.wikimedia.org/wiki/File:Yawning_1.ogg)                                               | Public domain |
| `laugh.mp3`                              | [Bursting out laughing](https://commons.wikimedia.org/wiki/File:Bursting_out_laughing.ogg)                       | Public domain |
| `applause.mp3`                           | [Applause](https://commons.wikimedia.org/wiki/File:277021_sandermotions_applause-2.wav) by sandermotions         | CC0           |
| `cat.mp3`                                | [Siamese meow](https://commons.wikimedia.org/wiki/File:Meow_of_a_Siamese_cat_-_freemaster2.wav) by freemaster2   | CC0           |
| `phone.mp3`                              | Ring from [Telephone](https://commons.wikimedia.org/wiki/File:Telephone.ogg)                                     | Public domain |
| `ding.mp3`                               | [Bell ring](https://commons.wikimedia.org/wiki/File:Bell-ring.flac)                                              | CC0           |
| `usb-in.mp3`, `usb-out.mp3`              | [Bicycle bell](https://commons.wikimedia.org/wiki/File:Bicycle-bell-3.wav), one note pitched up a major third    | CC0           |
| `teams.mp3`                              | [Old doorbell](https://commons.wikimedia.org/wiki/File:Doorbell-old-tring.ogg) by Dub                            | Public domain |

"Nej nej nej" is spoken with `SpeechSynthesis` and has no file.

## Hejaklacken

| File                             | Source                                                                                                                    | License       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `applause-1.mp3`                 | [Applause](https://commons.wikimedia.org/wiki/File:277021_sandermotions_applause-2.wav) by sandermotions                  | CC0           |
| `applause-2.mp3`                 | [Applause i](https://commons.wikimedia.org/wiki/File:Applause_i.ogg) by thore (PDSounds)                                  | Public domain |
| `applause-3.mp3`                 | [Fireworks end of act applause](https://commons.wikimedia.org/wiki/File:Fireworks_end_of_act_applause.ogg)                | Public domain |
| `cheer-1.mp3`                    | [Clapping hurray](<https://commons.wikimedia.org/wiki/File:Clapping_hurray_(cropped).oga>) by starlite                    | Public domain |
| `cheer-2.mp3`                    | [Hurray](https://commons.wikimedia.org/wiki/File:Hurray.ogg)                                                              | Public domain |
| `whistle-1.mp3`                  | [Wolf whistle](https://commons.wikimedia.org/wiki/File:Wolf_whistle.ogg)                                                  | Public domain |
| `whistle-2.mp3`                  | [Soft whistle](https://commons.wikimedia.org/wiki/File:Soft_whistle.ogg)                                                  | Public domain |
| `bell-1.mp3`                     | [Bicycle bell](https://commons.wikimedia.org/wiki/File:Bicycle-bell-3.wav)                                                | CC0           |
| `bell-2.mp3`                     | [Bell ring](https://commons.wikimedia.org/wiki/File:Bell-ring.flac)                                                       | CC0           |
| `aww-1.mp3`                      | [Ohhh ahhh](https://commons.wikimedia.org/wiki/File:Ohhh_ahhh.ogg)                                                        | Public domain |
| `aww-2.mp3`                      | [Ahhh](<https://commons.wikimedia.org/wiki/File:UncleSigmund_-_ahhh_(cc0)_(freesound).mp3>) by UncleSigmund               | CC0           |
| `yawn-1.mp3`                     | [Yawning 1](https://commons.wikimedia.org/wiki/File:Yawning_1.ogg)                                                        | Public domain |
| `yawn-2.mp3`                     | [Yawning 2](https://commons.wikimedia.org/wiki/File:Yawning_2.ogg)                                                        | Public domain |
| `laugh-1.mp3`                    | [Girl laughing](https://commons.wikimedia.org/wiki/File:Short_clip_of_girl_laughing.wav)                                  | CC0           |
| `laugh-2.mp3`                    | [Clown laugh](<https://commons.wikimedia.org/wiki/File:Scotcampbell_-_clown_laugh_(cc0)_(freesound).mp3>) by scotcampbell | CC0           |
| `fanfare-1.mp3`, `fanfare-2.mp3` | Two phrases of [Classic fanfare lick](https://opengameart.org/content/classic-fanfare-lick) by fvcalderan                 | CC0           |
| `knock-1.mp3`, `knock-2.mp3`     | [Knocking on wood or door](https://commons.wikimedia.org/wiki/File:Knocking_on_wood_or_door.ogg)                          | Public domain |
