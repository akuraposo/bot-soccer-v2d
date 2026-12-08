[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/akuraposo/bot-soccer-v2d/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/akuraposo/bot-soccer-v2d/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Road to Glory — Sepak Bola Karier 5v5

Game sepak bola 5v5 dengan **mode karier**: kamu adalah **Raka Pratama**, striker muda
fiktif Nusantara Stars, yang menjalani turnamen Piala Cakrawala — perempat final,
semifinal, lalu final. Menang berarti lanjut ke babak berikutnya **dan** mendapat
3 skill point untuk upgrade kecepatan, tembakan, atau stamina Raka di antara
pertandingan. Kalah berarti turnamen berakhir (bisa coba lagi ronde itu).
Ada layar cerita singkat sebelum tiap pertandingan, layar upgrade antar ronde,
dan layar juara + trofi di akhir.

Tiap pertandingan berdurasi 2:00 menit dengan scoreboard, jam, dan layar
full-time. Seri di waktu normal → golden goal 30 detik: gol berikutnya menang.

## Cara main

- **WASD / Panah** — gerakkan pemain yang dikontrol (otomatis pemain terdekat bola)
- **SPACE (tahan lalu lepas)** — tembak ke gawang lawan
- **X** — umpan ke rekan setim
- **SHIFT** — sprint (menguras stamina)
- **Klik mouse** — umpan ke titik yang diklik (klik kanan: tembak)
- **P** — jeda
- **1 / 2 / 3** — di layar upgrade: kecepatan / tembakan / stamina

Fitur: passing, pressing, shooting, stamina, kiper yang bereaksi, penonton yang
melompat saat gol, banner GOOOL!, dan suara sintetis (peluit, tendangan, sorakan).

## Mainkan

Buka `game/index.html` lewat server statis apa pun, atau jalankan:

```sh
node serve.ts
# lalu buka http://localhost:8080
```

Game berjalan penuh offline di desktop browser — tanpa network request.
Progres karier disimpan di memori sesi; rekor ronde terjauh disimpan lokal
di browser (opsional, game tetap jalan penuh tanpanya).

## Struktur

- `game/index.html` — halaman game
- `game/src/config.js` — semua angka tuning, tim, dan warna
- `game/src/random.js` — RNG bers Seed (screenshot deterministik)
- `game/src/input.js` — keyboard + mouse
- `game/src/sound.js` — suara sintetis WebAudio
- `game/src/career.js` — mode karier: ronde, skill point, upgrade
- `game/src/match.js` — simulasi pertandingan 5v5, AI, fisika bola
- `game/src/render.js` — semua gambar: lapangan, pemain, HUD, layar karier
- `game/src/shots.js` — adegan staged untuk screenshot (`?shot=start|play|goal|career|end`)
- `game/src/main.js` — boot + loop + mesin layar

## Lisensi

MIT — lihat `LICENSE`.
