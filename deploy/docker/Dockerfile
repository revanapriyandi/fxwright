# FXWright and MetaTrader 5 on a Linux server. Both are Windows programs here and run under Wine,
# because the official MetaTrader5 package talks only to a terminal in the same Windows.
FROM ubuntu:24.04

ARG WINE_BRANCH=staging
ARG PYTHON=3.12
ARG SOURCE=git+https://github.com/revanapriyandi/fxwright@main

ENV DEBIAN_FRONTEND=noninteractive
RUN dpkg --add-architecture i386 \
 && apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git gpg imagemagick tini xvfb x11-utils \
 && install -d -m 755 /etc/apt/keyrings \
 && curl -fsSL https://dl.winehq.org/wine-builds/winehq.key | gpg --dearmor -o /etc/apt/keyrings/winehq-archive.key \
 && curl -fsSL -o /etc/apt/sources.list.d/winehq.sources https://dl.winehq.org/wine-builds/ubuntu/dists/noble/winehq-noble.sources \
 && apt-get update \
 && apt-get install -y --install-recommends winehq-$WINE_BRANCH \
 && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

RUN useradd --create-home --uid 10001 fxwright && install -d -o fxwright /wine /app /app/state /python
USER fxwright
# Without mscoree and mshtml, Wine does not stop to ask whether it may install Mono and Gecko.
ENV WINEPREFIX=/wine WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml=;winemenubuilder.exe=d" \
    DISPLAY=:99 HOME=/home/fxwright FXWRIGHT_NO_BROWSER=1

# Windows Python with its packages. uv unpacks both without running Windows. It belongs to FXWright
# alone, so the mark that forbids pip (PEP 668) goes: the interface installs optional packages.
RUN uv python install --install-dir /tmp/py --no-bin cpython-$PYTHON-windows-x86_64-none \
 && cp -r /tmp/py/cpython-*/. /python/ && rm -rf /tmp/py /python/Lib/EXTERNALLY-MANAGED
RUN uv pip install --no-cache --python-platform x86_64-pc-windows-msvc --python-version $PYTHON \
      --target /python/Lib/site-packages "fxwright[mt5,llm] @ $SOURCE"

COPY --chown=fxwright install-terminal.sh start.sh /app/
RUN bash /app/install-terminal.sh

# Codex, for owners who use their ChatGPT plan. They sign in with a code on another device.
ARG CODEX=rust-v0.180.0
ARG CODEX_SHA256=8ca51234e167abcb26fcb94dddfef4d5a6f643d5c532aef8e395b72031f6a91e
RUN curl -fsSL -o /tmp/codex.tgz \
      https://github.com/openai/codex/releases/download/$CODEX/codex-x86_64-pc-windows-msvc.exe.tar.gz \
 && echo "$CODEX_SHA256  /tmp/codex.tgz" | sha256sum -c \
 && tar -xzf /tmp/codex.tgz -C /tmp && rm /tmp/codex.tgz \
 && mv /tmp/codex-x86_64-pc-windows-msvc.exe /wine/drive_c/windows/codex.exe

VOLUME /wine /app/state
WORKDIR /app/state
ENTRYPOINT ["tini", "-g", "--", "bash", "/app/start.sh"]
