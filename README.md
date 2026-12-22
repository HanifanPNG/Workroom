# Workroom

Aplikasi manajemen pekerjaan untuk tim kecil. Setiap tim bekerja di dalam **workspace** yang punya anggota, project, dan task sendiri; data antar-workspace terpisah.

## Fitur

- **Workspace & anggota** — undangan lewat email, peran owner/member, transfer owner, dan penghapusan workspace dengan konfirmasi nama.
- **Paket workspace** — Free: 3 project dan 5 slot anggota; Pro: 50 project dan 25 slot. Satu owner maksimal punya 1 workspace Free dan 10 workspace total.
- **Project & task** — status, penanggung jawab, tenggat, filter, serta papan **Kanban** dengan drag-and-drop.
- **Komentar task** — diskusi pada detail task.
- **Notifikasi** — undangan, komentar baru pada task yang dibuat/ditangani, penanda belum dibaca, dan pengingat tenggat.
- **Aktivitas** — riwayat perubahan penting per workspace, di-cache singkat di sisi browser.

Pembayaran/langganan Pro belum tersedia; paket Pro saat ini dipakai sebagai simulasi batas kuota.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Backend | Laravel 13 REST API, Sanctum (cookie session), SQLite (lokal) / PostgreSQL (produksi) |
| Frontend | React 19 + TypeScript, Vite, Tailwind CSS 4, framer-motion |

## Struktur

```text
backend/    Laravel API (app, routes, migrations, tests)
frontend/   React SPA (src/components/ui berisi layar Workroom)
PRD.md      Product Requirements Document
```

## Menjalankan secara lokal

Butuh PHP 8.3+, Composer, Node.js 20+, dan SQLite.

**Backend**

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:5173`. Frontend memanggil API di `VITE_API_URL` (default `http://localhost:8000`). Gunakan hostname yang sama (`localhost` atau `127.0.0.1`) di kedua sisi agar cookie session Sanctum valid — daftar host diatur lewat `SANCTUM_STATEFUL_DOMAINS` pada `backend/.env`.

## Tes

```bash
cd backend && php artisan test
cd frontend && npm run lint && npm run build
```
