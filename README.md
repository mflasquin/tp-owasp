# FakeBook — Mini réseau social vulnérable (TP OWASP)

> Application Node.js/Express volontairement vulnérable à des fins **pédagogiques**.
> Ne **jamais** déployer en production.

## Stack technique

| Composant | Version |
|-----------|---------|
| Node.js | 18 (Alpine) |
| Express | 4.17.1 |
| EJS | 3.1.6 |
| MySQL | 8.0 |
| mysql2 | 2.3.3 |
| express-session | 1.17.1 |
| axios | 0.21.1 ← CVE-2021-3749 |
| Bootstrap | 5.3 CDN |

## Lancement

```bash
git checkout nodejs
docker-compose up -d
```

- **App** : http://127.0.0.1:3000
- **phpMyAdmin** : http://127.0.0.1:8080

## Comptes de test

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| admin@example.com | admin123 | admin |
| alice@example.com | alice456 | user |
| bob@example.com | bob789 | user |

---

## Failles OWASP couvertes

### A01 — Broken Access Control
| Route | Faille |
|-------|--------|
| `GET /profile/:id` | **IDOR** : aucune vérification d'autorisation |
| `GET /admin?role=admin` | **Bypass admin** via paramètre URL |
| `GET /tools/file?name=../etc/passwd` | **Path Traversal** : lecture de `/var/www/ + name` |

### A02 — Cryptographic Failures
- Mots de passe stockés **en clair** en BDD
- Cookie de session avec `httpOnly: false` (accessible via JS)
- Secret de session faible : `secret123`

### A03 — Injection
| Route | Payload exemple |
|-------|----------------|
| `POST /login` | `' OR '1'='1` dans email ou password |
| `GET /search?q=` | `x' UNION SELECT 1,username,email,password,role,bio,avatar_url FROM users --` |
| `POST /register` | SQL injection dans username, bio |
| `GET /tools/ping?host=` | `8.8.8.8; whoami` (Command Injection) |
| `POST /post/:id/comment` | `<script>alert(document.cookie)</script>` (XSS Stored) |

### A04 — Insecure Design
- Pas de rate limiting sur les endpoints d'authentification
- Validation uniquement côté client (attribut `minlength` HTML)

### A05 — Security Misconfiguration
- Stack traces exposées en HTTP 500
- Pas de headers de sécurité (no Helmet)
- Erreurs SQL brutes retournées au client

### A06 — Vulnerable and Outdated Components
- `axios@0.21.1` : CVE-2021-3749 (ReDoS / SSRF)

### A07 — Identification and Authentication Failures
- `GET /logout` : session non détruite (`session.destroy()` non appelé)
- Pas de lockout après plusieurs tentatives échouées
- Secret de session faible

### A09 — Security Logging and Monitoring Failures
- Mots de passe loggés en console (`console.log`)

### A10 — Server-Side Request Forgery (SSRF)
- `GET /tools/fetch?url=http://169.254.169.254/latest/meta-data/` (metadata AWS)
- `GET /tools/fetch?url=http://localhost:3000`

---

## Routes

| Route | Méthode | Faille |
|-------|---------|--------|
| `/` | GET | A02 + A03 (login inline GET) |
| `/login` | GET / POST | A03 SQLi + A09 logging |
| `/register` | GET / POST | A02 + A03 + A04 |
| `/logout` | GET | A07 session non détruite |
| `/profile/:id` | GET | A01 IDOR |
| `/post/:id` | GET | A03 XSS stored |
| `/post/:id/comment` | POST | A03 XSS stored + SQLi |
| `/search?q=` | GET | A03 SQLi |
| `/admin` | GET | A01 bypass + A02 passwords visibles |
| `/tools` | GET | — |
| `/tools/ping?host=` | GET | A03 Command Injection |
| `/tools/fetch?url=` | GET | A10 SSRF + A06 |
| `/tools/file?name=` | GET | A01 Path Traversal |
