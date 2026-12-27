# Production deployment

CasePrompt runs on the VPS with Docker Compose, at <https://caseprompt.gillesmaes.dev>, behind the VPS's shared Caddy (OPS-032).

```
Internet ──> shared Caddy (HTTPS, the only proxy: SEC-001)
               ├─ /api/*  ──> caseprompt-api:3000 ──> caseprompt-postgres (internal network: OPS-035)
               └─ others  ──> caseprompt-front:8080 (static files)
```

A merge into `main` runs the `ci` workflow. When it passes, `.github/workflows/deploy.yml` builds and pushes the images, runs the release script (migrations, then case files: OPS-033, OPS-036) in a one-off container, and replaces the running containers only if that worked.

| In this folder | On the VPS |
| --- | --- |
| `docker-compose.yml` | `/srv/caseprompt/docker-compose.yml` |
| `caseprompt.caddy` | the `sites/` folder of the shared Caddy |
| `.env.example` | `/srv/caseprompt/.env`, filled in by hand |

> **These files are copied by hand. The workflow never copies them: copy them again whenever they change** (see [Copy the files](#2-copy-the-files)).

## One-time setup

Do all of this **before the first merge**, which starts the first deployment.

### 1. GitHub secrets

In Settings → Secrets and variables → Actions of the repository:

- `VPS_HOST`: the VPS's domain name.
- `VPS_SSH_KEY`: the whole private key whose public key is in `/home/deploy/.ssh/authorized_keys`.
- `VPS_FINGERPRINT`: the output of this command on the VPS, `SHA256:` included:

  ```bash
  ssh-keygen -lf /etc/ssh/ssh_host_ecdsa_key.pub | cut -d ' ' -f2
  ```

The SSH user is always `deploy`. It must be able to run `docker` without `sudo`.

### 2. Copy the files

On the VPS. `REF` is the branch to copy from: `main`, or the branch of a Pull Request that is not merged yet.

```bash
REF=main
sudo install -d -o deploy -g deploy /srv/caseprompt
sudo -u deploy curl -fsSL -o /srv/caseprompt/docker-compose.yml "https://raw.githubusercontent.com/buzzy002/CasePrompt/$REF/deploy/docker-compose.yml"
```

Find the folder of the VPS that is mounted on Caddy's `/etc/caddy`:

```bash
docker inspect proxy-caddy-1 --format '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{"\n"}}{{end}}'
```

Copy the site file into its `sites/` folder (replace `/path/to`), then check and reload Caddy. The first requests may answer 502 until the first deployment.

```bash
sudo curl -fsSL -o /path/to/sites/caseprompt.caddy "https://raw.githubusercontent.com/buzzy002/CasePrompt/$REF/deploy/caseprompt.caddy"
docker exec proxy-caddy-1 caddy validate --config /etc/caddy/Caddyfile
docker exec proxy-caddy-1 caddy reload --config /etc/caddy/Caddyfile
```

Caddy warns that `header_up X-Forwarded-For` is unnecessary. This is expected: the line keeps SEC-001 true whatever the shared configuration says.

After a change of `docker-compose.yml`, copy it before merging: the next deployment uses it.

### 3. Create `.env`

```bash
sudo -u deploy curl -fsSL -o /srv/caseprompt/.env "https://raw.githubusercontent.com/buzzy002/CasePrompt/$REF/deploy/.env.example"
sudo chmod 600 /srv/caseprompt/.env
sudo -u deploy nano /srv/caseprompt/.env
```

Generate `JWT_SECRET` and `POSTGRES_PASSWORD` with two separate runs of `openssl rand -hex 32`. `FRONT_URL` is `https://caseprompt.gillesmaes.dev`. Then check the file; no output means it is valid:

```bash
sudo -u deploy sh -c 'cd /srv/caseprompt && docker compose config --quiet'
```

PostgreSQL reads `POSTGRES_PASSWORD` only when it creates the database. Changing it later also needs an `ALTER ROLE` in PostgreSQL.

### 4. Access to the images

The first push creates the two GHCR packages, which may be private. The first deployment then fails at `docker compose pull`. Either make both packages public (package → Package settings → Change visibility), or log `deploy` in once with a classic token that has only `read:packages`:

```bash
sudo -u deploy -H docker login ghcr.io -u buzzy002
```

Then re-run the failed job in the Actions tab.

## After a deployment

```bash
curl -i https://caseprompt.gillesmaes.dev/api/health   # 200 {"status":"ok"} (OPS-034)
curl -I http://caseprompt.gillesmaes.dev/              # a redirect to https:// (SEC-002)
```

## Administrators

Create the account on the site first, then on the VPS (API-030):

```bash
docker exec caseprompt-api npm run make-admin -- <email>
docker exec caseprompt-api npm run make-admin -- <email> --demote
```

## When a deployment fails

The commands below run on the VPS, as `deploy`, in `/srv/caseprompt`.

**The release script failed.** The previous version keeps running. Read the log of the `deploy` job. Until it is fixed, do not run `docker compose up -d` without `IMAGE_TAG`: `latest` is the version that failed.

**A migration failed.** The previous version keeps running, but it cannot start again: at each start, `prisma migrate deploy` refuses to go on after a failed migration (P3009). Repair it before anything restarts the container or the VPS. Check what the migration left in the database, undo it if needed, then mark the migration as rolled back, with the tag of the running version:

```bash
docker inspect caseprompt-api --format '{{.Config.Image}}'
IMAGE_TAG=<running tag> docker compose run --rm caseprompt-api npx prisma migrate resolve --rolled-back <migration name>
```

**Go back to an earlier version.** Re-run the `deploy` workflow run of that commit, or:

```bash
export IMAGE_TAG=<commit SHA>
docker compose pull && docker compose up -d --wait
```

The database is not rolled back: migrations stay compatible with the previous version only (OPS-033).

## Data

PostgreSQL's data is in `/srv/caseprompt/data/postgres`. Do not copy that folder while the database runs. For a backup:

```bash
docker exec caseprompt-postgres pg_dump -U caseprompt caseprompt > caseprompt.sql
```
