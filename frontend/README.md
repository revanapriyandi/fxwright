# Web interface

React, TypeScript, Tailwind, shadcn/ui, Motion, Recharts and TradingView Lightweight Charts.

```shell
npm install
npm run dev      # with `fxwright web --no-browser` running
npm run lint && npm test
npm run build    # writes src/fxwright/web/static, which is committed, so users need no Node.js
```

| Folder        | Holds                                       | May import                         |
| ------------- | ------------------------------------------- | ---------------------------------- |
| `lib/`        | formats, texts, small helpers               | nothing above it                   |
| `api/`        | types, requests, queries                    | `lib`                              |
| `components/` | reusable pieces; `ui/` comes from shadcn/ui | `lib`, `api`                       |
| `features/`   | one folder per page                         | all of the above, never each other |
| `app/`        | shell, navigation, routes                   | everything                         |

ESLint enforces these layers and the size limits: split a file instead of raising a limit. English
is the source language; `lib/i18n/id` holds Indonesian, and a test finds missing texts.
