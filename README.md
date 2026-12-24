# ⚡ Speed Test — تست سرعت اینترنت

A bilingual (Persian / English) internet speed test that runs entirely in the browser — no build step, no dependencies.

**Live demo:** https://hell-developer.github.io/speed-test/

![Screenshot](assets/screenshot.png)

## Features

- 📶 **Ping** measurement (median of 5 probes)
- ⬇️ **Download** speed with live sampling while streaming
- ⬆️ **Upload** speed
- 🎛️ Big animated gauge (log scale, readable on slow and fast links)
- 📈 Live chart of download / upload throughput
- 🕘 Test history saved in `localStorage`
- 🌍 Shows the Cloudflare edge location serving the test
- 🇮🇷🇬🇧 Persian (RTL) / English toggle
- 📱 Responsive dark design

Measurements use Cloudflare's public speed endpoints
(`speed.cloudflare.com/__down` and `__up`), which are CORS-enabled.
If the test server is unreachable (for example behind a restrictive
network), the app says so honestly instead of showing fake numbers.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Author

**Hell Developer** — Telegram: [@postkandi_vpn](https://t.me/postkandi_vpn)

## License

[MIT](LICENSE)
