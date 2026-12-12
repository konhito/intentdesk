# Local PostgreSQL

Run these commands from next-app. Keep your database terminal open.

```powershell
npm.cmd --prefix local-db ci
node local-db/launch.mjs
```

The launcher creates local-db/.env and local-db/data on first run. Both are ignored by Git. Keep them together and do not share the secret file. PostgreSQL listens only on 127.0.0.1 port 55439. Stop with Ctrl+C.

In another terminal from next-app, apply migrations and launch Next.

```powershell
node --env-file=local-db/.env node_modules/prisma/build/index.js migrate deploy
node --env-file=local-db/.env node_modules/next/dist/bin/next dev --webpack -H 127.0.0.1 -p 3000
```

The scan engine runs inside Next (lib/engine). Use http://127.0.0.1:3000 consistently for browser sessions.

To process due scheduled monitors in development, run this command once a minute or use an external scheduler that posts to /api/cron with an Authorization Bearer header containing CRON_SECRET.

```powershell
node --env-file=local-db/.env -e "fetch(process.env.APP_URL+'/api/cron',{method:'POST',headers:{Authorization:'Bearer '+process.env.CRON_SECRET}}).then(r=>console.log(r.status))"
```

Use a dedicated least-privilege PostgreSQL user in production. The embedded cluster is for local development only. The encryption key for saved delivery credentials derives from AUTH_SECRET, so preserve it when restarting.


For a continuous local scheduler, leave this running in a separate terminal instead of invoking the individual request above. Each tick may deliver alerts to the configured accounts.

```powershell
node --env-file=local-db/.env local-db/cron.mjs
```
