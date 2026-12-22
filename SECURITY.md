# Security

Report vulnerabilities privately through GitHub's "Report a vulnerability" button, not in a public
issue. Expect a first answer within a week.

What this project protects:

- **Credentials** come from the environment or `.env`, never from `config.yaml`, and are not logged.
- **Models** are stored as plain numbers and LightGBM text, never as pickles.
- **Third-party data** (calendar, FRED, RSS, articles) is fetched over HTTPS with a size limit.
  The AI reads it as text by strangers, and that text can influence its judgement. What protects
  the account is code: size, stop loss and limits, which no answer of an AI can lift. See
  [docs/ai.md](docs/ai.md).
- **The web interface** listens on this computer only, unless you set a password for other devices.
- **Plugins** listed in `config.yaml` are Python code and run with full rights. Install only those
  you have read.
