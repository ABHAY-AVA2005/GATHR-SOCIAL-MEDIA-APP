# GATHR client

The client uses Next.js App Router, React, and TypeScript. Existing UI components are being migrated to TypeScript incrementally.

## Development

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:3000`. The API address defaults to `http://127.0.0.1:5000`; override it in `.env.local` with `NEXT_PUBLIC_SERVER_URL`.

## Production and checks

```sh
npm run typecheck
npm run build
npm start
```
