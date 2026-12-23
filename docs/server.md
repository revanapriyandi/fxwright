# On a server

`deploy/docker` runs FXWright and MetaTrader 5 on a Linux server without a screen, with Wine.

```shell
cd deploy/docker
docker compose up -d --build
```

The interface listens on the server itself only. Open it from your computer through SSH, and keep
that window open:

```shell
ssh -L 8790:127.0.0.1:8787 you@server      # then http://127.0.0.1:8790
```

## Signing in without a screen

- **MetaTrader 5:** the setup shows the screen of the terminal in a window. Click and type in it as
  if you sat in front of it.
- **Codex** shows a code to enter on OpenAI's page. **Claude** gives a link and takes the code that
  comes back. **OpenRouter** returns to the interface by itself.

The last step of the setup checks account, AI, markets and news, and can be repeated at any time.

## With a domain

Either a tunnel points to `127.0.0.1:8787`, or the server answers itself:

```shell
cd deploy/docker/https
FXWRIGHT_DOMAIN=trading.example.com docker compose up -d
```

This is made for a domain behind Cloudflare: an A record to the server with the proxy switched on, and
SSL mode *Full*. Open port 443 for [Cloudflare's addresses](https://www.cloudflare.com/ips) only.

FXWright refuses every other address until
`FXWRIGHT_WEB_PASSWORD` is set, with at least 12 characters: *Settings > Access*. Whoever has that
password controls the trading account, so use HTTPS.

Forgot it? Remove the line `FXWRIGHT_WEB_PASSWORD=` from `.env` in the volume `fxwright_state`, restart
the container, and set a new one through SSH.

## Updates

Account, sign-ins, journal and models live in two volumes, `fxwright_wine` and `fxwright_state`, and
survive an update. A bot that was running starts again by itself.

One bot per account: two of them take each other's positions for their own.
