Launcher

Run the local development launcher which starts the backend proxy and the Vite dev server and opens your default browser:

PowerShell / Windows:

```powershell
npm run launch
```

macOS / Linux:

```bash
npm run launch
```

Notes:

- The launcher waits for the Vite dev server on port 5173 by default and then opens http://localhost:5173 in your default browser.
- If you prefer, run the two servers separately:

```powershell
npm run start:server ; npm run dev
```
