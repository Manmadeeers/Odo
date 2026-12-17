# Odo VPS deployment

The production stack runs PostgreSQL/PostGIS, Valhalla, the NestJS API, and
the React/Nginx image on one Docker Compose host. Only Nginx publishes host
ports. PostgreSQL, Valhalla, and the API are reachable only through the
Compose network.

## Server layout

- Application directory: `/opt/odo`
- Secrets: `/opt/odo/.env.production` (never commit this file)
- Certificates: `/etc/letsencrypt`
- ACME HTTP challenge directory: `/var/www/certbot`
- Persistent application data: Docker named volumes

## Prepare the deployment directory

```bash
sudo install -d -o manmad -g manmad -m 0750 /opt/odo
```

Copy `compose.production.yaml`, `.env.production.example`, and the `deploy`
directory into `/opt/odo`. Then create the real environment file:

```bash
cd /opt/odo
cp .env.production.example .env.production
chmod 600 .env.production
```

Replace every placeholder. Generate independent database and JWT secrets with
`openssl rand -hex 32` and `openssl rand -hex 64` respectively.

## Issue a trusted certificate for the public IP

IP certificates require a current Certbot version and use Let's Encrypt's
short-lived certificate profile. Install the current Certbot snap:

```bash
sudo snap install certbot --classic
sudo ln -s /snap/bin/certbot /usr/local/bin/certbot
sudo install -d -m 0755 /var/www/certbot
```

Before Nginx is started, issue the first certificate using standalone mode.
Replace the example address and email:

```bash
sudo certbot certonly \
  --standalone \
  --non-interactive \
  --agree-tos \
  --email you@example.com \
  --required-profile shortlived \
  --cert-name odo-ip \
  --ip-address 203.0.113.10
```

Install the deploy hook so Nginx reloads a renewed certificate:

```bash
sudo install -m 0755 \
  /opt/odo/deploy/reload-nginx-after-cert-renewal.sh \
  /etc/letsencrypt/renewal-hooks/deploy/reload-odo-nginx
```

The first certificate uses standalone validation because Nginx is not running
yet. After the first successful deployment, switch its renewal configuration
to the shared webroot so future renewals do not need to stop Nginx:

```bash
sudo certbot reconfigure \
  --cert-name odo-ip \
  --webroot \
  --webroot-path /var/www/certbot
```

Verify Certbot's renewal timer and test the saved renewal configuration:

```bash
systemctl list-timers | grep certbot
sudo certbot renew --dry-run
```

## Deploy

Authenticate to GHCR first if the images are private. Then run:

```bash
cd /opt/odo
./deploy/deploy.sh
```

The first Valhalla tile build can take several minutes. The deploy script waits
up to 30 minutes for the stack to become healthy.

Check the public endpoints:

```bash
curl -fsS https://203.0.113.10/api/health
curl -I https://203.0.113.10/
```

### Request limiting

Nginx applies per-client edge protection before requests reach the API:

- API requests: 10 requests/second with a burst allowance of 20.
- Sensitive authentication requests: 30 requests/minute with a burst allowance
  of 10 shared across login, registration, password reset, and password change.
- Concurrent API requests: 20 per client address.

Requests rejected by Nginx receive `429 Too Many Requests`, a JSON response, and
`Retry-After: 60`. The NestJS throttler remains the authoritative lower-rate
layer for individual routes. Nginx is directly internet-facing in this stack
and deliberately replaces incoming forwarding headers with the TCP peer
address. If a trusted CDN or load balancer is added later, configure explicit
`set_real_ip_from` ranges before changing this behavior.

To add sample captured territories after the territory migration has been
deployed, follow [SEED_TERRITORIES.md](SEED_TERRITORIES.md).

## Operations

```bash
sudo docker compose --env-file .env.production -f compose.production.yaml ps
sudo docker compose --env-file .env.production -f compose.production.yaml logs --tail=200
```

Docker-published ports can bypass UFW. Do not add host port mappings for the
database, Valhalla, or API services.

## GitHub Actions deployment

`release.yml` builds immutable API and web images when a pull request is merged
into `main`. Commits that only change files under `Mobile/` skip this release,
because the mobile application is not part of the VPS stack. Deployment remains
disabled until the repository variable `VPS_DEPLOY_ENABLED` is set to `true`.

Configure these repository secrets before enabling it:

- `VPS_HOST`: the VPS public address
- `VPS_USER`: a dedicated deployment user
- `VPS_SSH_PRIVATE_KEY`: that user's private deployment key
- `VPS_KNOWN_HOSTS`: the trusted `known_hosts` line captured from the VPS

Optionally set `VPS_SSH_PORT`; it defaults to `22`. The deployment user must
own `/opt/odo`, be able to run Docker non-interactively, and the VPS must be
authenticated to GHCR if the packages are private. Do not reuse a personal
administrator key as the GitHub Actions deployment key.
