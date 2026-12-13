# Product Requirements Document (PRD)

## Workroom

**Versi dokumen:** 1.0  
**Status:** Draft siap implementasi  
**Produk:** SaaS manajemen pekerjaan untuk tim kecil  
**Platform awal:** Web desktop dan mobile-responsive  
**Backend:** Laravel REST API  
**Frontend:** React SPA  
**Database lokal:** SQLite  
**Database produksi:** PostgreSQL

---

## 1. Ringkasan produk

Workroom adalah aplikasi SaaS manajemen pekerjaan untuk tim kecil. Aplikasi membantu sebuah tim melihat:

- pekerjaan apa yang harus dilakukan;
- pekerjaan tersebut berada dalam proyek apa;
- siapa penanggung jawabnya;
- kapan tenggatnya;
- apakah pekerjaannya belum dimulai, sedang dikerjakan, atau sudah selesai.

Setiap tim bekerja di dalam **workspace**. Satu pengguna dapat bergabung ke beberapa workspace dan mempunyai peran berbeda pada masing-masing workspace. Data antar-workspace harus terpisah dan tidak boleh dapat diakses oleh anggota workspace lain.

### Struktur produk

```text
User
└── bergabung ke satu atau lebih Workspace
    ├── Members
    ├── Projects
    │   └── Tasks
    └── Plan: Free atau Pro simulasi
```

---

## 2. Latar belakang masalah

Tim kecil sering membagi pekerjaan melalui chat, spreadsheet, catatan pribadi, atau komunikasi lisan. Cara tersebut menimbulkan beberapa masalah:

1. Anggota tidak mengetahui pekerjaan mana yang menjadi tanggung jawabnya.
2. Status pekerjaan sulit dipantau.
3. Tenggat mudah terlewat.
4. Informasi proyek tersebar di beberapa tempat.
5. Pemilik tim kesulitan melihat beban kerja anggota.
6. Data beberapa tim atau perusahaan dapat tercampur.

Workroom menyelesaikan masalah tersebut dengan menyediakan satu tempat terstruktur untuk workspace, anggota, proyek, dan tugas.

---

## 3. Tujuan produk

### 3.1 Tujuan utama

1. Membantu tim kecil mengatur pekerjaan dalam satu aplikasi.
2. Memperjelas hubungan antara workspace, project, task, dan assignee.
3. Memungkinkan anggota melihat dan memperbarui tugasnya.
4. Memungkinkan owner mengelola anggota dan pekerjaan tim.
5. Menjamin data setiap workspace terisolasi.
6. Menjadi proyek pembelajaran SaaS lengkap menggunakan Laravel dan React.

### 3.2 Indikator keberhasilan MVP

MVP dianggap berhasil jika:

- pengguna dapat registrasi, login, mempertahankan sesi, dan logout;
- pengguna dapat membuat dan berpindah workspace;
- owner dapat mengundang serta mengelola anggota;
- pengguna dapat membuat project dan task sesuai izin;
- task dapat diberikan kepada anggota workspace;
- status task dapat berubah dari `todo` hingga `done`;
- dashboard menunjukkan pekerjaan yang relevan;
- paket Free/Pro simulasi membatasi penggunaan;
- pengujian membuktikan data dua workspace tidak dapat saling diakses;
- aplikasi dapat di-deploy melalui HTTPS dan menggunakan PostgreSQL.

---

## 4. Batas produk

### 4.1 Termasuk dalam MVP

- Registrasi pengguna.
- Login dan logout.
- Informasi pengguna aktif.
- Pembuatan dan pengelolaan workspace.
- Workspace switcher.
- Role Owner dan Member.
- Undangan anggota menggunakan tautan/token.
- Daftar dan pengelolaan anggota.
- CRUD project.
- CRUD task.
- Assignee task.
- Status task.
- Tenggat task.
- Filter, pencarian, dan pengurutan task.
- Dashboard workspace.
- Simulasi paket Free dan Pro.
- Validasi, authorization, dan isolasi tenant.
- Backend tests, frontend tests, dan satu alur end-to-end.
- Dokumentasi penggunaan dan API.
- Deployment dan backup dasar.

### 4.2 Tidak termasuk dalam MVP

- Pembayaran asli atau payment gateway.
- Chat internal.
- Notifikasi real-time.
- Aplikasi Android/iOS native.
- Penyimpanan attachment besar.
- Video meeting.
- Integrasi Google Calendar, Slack, atau layanan lain.
- Automasi workflow kompleks.
- Subtask dan dependency task.
- Laporan analitik tingkat lanjut.
- Role selain Owner dan Member.

Fitur di luar MVP dapat dipertimbangkan untuk versi 1.1 atau setelah menerima feedback pengguna.

---

## 5. Pengguna sasaran

### 5.1 Persona: Owner

**Contoh:** Pemilik agensi kecil atau ketua tim proyek kampus.

**Kebutuhan:**

- membuat ruang kerja tim;
- mengundang dan mengelola anggota;
- membuat proyek dan tugas;
- melihat seluruh pekerjaan;
- mengatur paket workspace;
- memastikan pekerjaan selesai tepat waktu.

### 5.2 Persona: Member

**Contoh:** Desainer, developer, penulis, atau anggota organisasi.

**Kebutuhan:**

- melihat workspace yang diikuti;
- melihat proyek dan tugas;
- mengetahui tugas yang diberikan kepadanya;
- memperbarui status pekerjaan;
- membuat atau memperbarui tugas sesuai izin.

---

## 6. Istilah domain

| Istilah | Definisi |
|---|---|
| User | Akun seorang pengguna di Workroom. |
| Workspace | Ruang kerja sebuah tim atau perusahaan. |
| Workspace Member | Hubungan antara user dan workspace yang juga menyimpan role. |
| Owner | Anggota yang dapat mengelola workspace, anggota, plan, project, dan task. |
| Member | Anggota biasa yang bekerja pada project dan task. |
| Project | Kelompok pekerjaan untuk mencapai satu tujuan dalam workspace. |
| Task | Satu unit pekerjaan yang berada dalam project. |
| Creator | User yang membuat task. |
| Assignee | Anggota yang bertanggung jawab mengerjakan task. |
| Tenant | Batas data pelanggan. Dalam Workroom, tenant adalah workspace. |
| Plan | Paket penggunaan workspace: Free atau Pro simulasi. |

---

## 7. Model peran dan izin

| Tindakan | Owner | Member |
|---|---:|---:|
| Melihat workspace yang diikuti | Ya | Ya |
| Mengubah nama/pengaturan workspace | Ya | Tidak |
| Mengubah plan simulasi | Ya | Tidak |
| Mengundang anggota | Ya | Tidak |
| Mengubah role anggota | Ya | Tidak |
| Mengeluarkan anggota | Ya | Tidak |
| Melihat anggota | Ya | Ya |
| Membuat project | Ya | Ya, untuk MVP |
| Mengubah project | Ya | Ya, jika diizinkan kebijakan MVP |
| Menghapus project | Ya | Tidak |
| Melihat project dan task | Ya | Ya |
| Membuat task | Ya | Ya |
| Mengubah seluruh task | Ya | Tidak |
| Mengubah task yang dibuat atau ditugaskan kepadanya | Ya | Ya |
| Menghapus task | Ya | Hanya task yang dibuat, jika kebijakan mengizinkan |
| Mengubah status task yang ditugaskan kepadanya | Ya | Ya |

### Aturan khusus

1. Workspace harus selalu mempunyai minimal satu Owner.
2. Owner terakhir tidak boleh diturunkan menjadi Member.
3. Owner terakhir tidak boleh dikeluarkan dari workspace.
4. UI boleh menyembunyikan tombol berdasarkan role, tetapi Laravel harus memeriksa izin pada setiap request.

---

## 8. Alur pengguna utama

### 8.1 Alur Owner baru

```text
Registrasi
→ Login
→ Membuat workspace
→ Menjadi Owner otomatis
→ Membuat project
→ Mengundang anggota
→ Membuat task
→ Memilih assignee dan due date
→ Memantau dashboard
```

### 8.2 Alur Member

```text
Menerima tautan undangan
→ Registrasi/Login
→ Menerima undangan
→ Workspace muncul pada workspace switcher
→ Membuka project
→ Melihat tugas
→ Mengubah status todo → in progress → done
```

### 8.3 Alur perpindahan workspace

```text
Pengguna memilih workspace
→ URL dan context workspace berubah
→ Data lama dibersihkan dari state
→ Frontend mengambil data workspace baru
→ Backend memeriksa membership
→ Hanya data workspace baru yang dikembalikan
```

---

## 9. Kebutuhan fungsional

### FR-01 — Registrasi

**Deskripsi:** Pengunjung dapat membuat akun.

**Input:**

- nama;
- email;
- password;
- konfirmasi password.

**Aturan:**

- email wajib valid dan unik;
- password harus memenuhi batas keamanan minimum;
- password disimpan dalam bentuk hash;
- response tidak boleh memuat password.

**Acceptance criteria:**

- registrasi valid berhasil;
- email duplikat menghasilkan status 422;
- input invalid menampilkan pesan pada field terkait;
- pengguna dapat login setelah registrasi.

### FR-02 — Login, sesi, dan logout

**Deskripsi:** Pengguna dapat masuk dan keluar dari aplikasi.

**Aturan:**

- autentikasi SPA menggunakan Laravel Sanctum;
- session diregenerasi setelah login;
- login diberi rate limit;
- logout menghapus atau menginvalidasi session;
- refresh browser tidak langsung mengeluarkan user yang masih mempunyai session valid.

### FR-03 — Informasi pengguna aktif

Endpoint `GET /api/me` mengembalikan:

- id;
- nama;
- email;
- daftar workspace yang dapat diakses;
- informasi minimal yang diperlukan frontend.

Pengguna anonim menerima status 401.

### FR-04 — Membuat workspace

**Deskripsi:** Pengguna dapat membuat workspace baru.

**Aturan:**

- pembuat otomatis menjadi Owner;
- pembuatan workspace dan membership Owner terjadi dalam transaction;
- nama workspace wajib diisi;
- paket awal adalah Free;
- batas plan harus diperiksa sebelum membuat workspace.

### FR-05 — Melihat dan memilih workspace

Pengguna hanya melihat workspace tempat ia menjadi anggota. Workspace aktif harus terlihat pada navigasi dan disimpan pada URL, misalnya:

```text
/w/{workspaceId}/dashboard
/w/{workspaceId}/projects
```

### FR-06 — Mengubah workspace

Hanya Owner yang dapat mengubah nama atau pengaturan workspace. Pengguna non-member tidak boleh melihat workspace tersebut.

### FR-07 — Daftar anggota

Owner dan Member dapat melihat daftar anggota workspace yang diikuti. Data minimal:

- user id;
- nama;
- email;
- role;
- tanggal bergabung.

### FR-08 — Membuat undangan

Hanya Owner yang dapat membuat undangan.

Undangan menyimpan:

- workspace;
- email tujuan;
- role;
- hash token;
- waktu kedaluwarsa;
- waktu diterima.

Untuk MVP pembelajaran, tautan dapat ditampilkan di UI atau log tanpa mengirim email asli.

### FR-09 — Menerima undangan

**Aturan:**

- token harus valid;
- token belum pernah digunakan;
- undangan belum kedaluwarsa;
- email user sesuai dengan email undangan;
- membership belum ada;
- pembuatan membership dan perubahan status undangan dilakukan dalam transaction.

### FR-10 — Mengubah role dan mengeluarkan anggota

Hanya Owner yang boleh melakukan tindakan ini. Sistem tidak boleh menghapus atau menurunkan Owner terakhir.

Jika Member dikeluarkan:

- membership dihapus;
- user tidak dapat mengakses workspace lagi;
- assignee pada task aktif miliknya menjadi `null`;
- creator/history tetap tercatat jika struktur data mengizinkan.

### FR-11 — Project

Setiap project harus berada dalam satu workspace.

Field awal:

- id;
- workspace_id;
- name;
- description;
- timestamps.

Fitur:

- daftar project;
- detail project;
- membuat project;
- mengubah project;
- menghapus project dengan konfirmasi.

### FR-12 — Task

Setiap task harus berada dalam satu project dan workspace.

Field awal:

- title;
- description;
- status;
- creator;
- assignee opsional;
- due date opsional;
- completed_at;
- timestamps.

Fitur:

- daftar task;
- detail task;
- membuat task;
- mengubah task;
- menghapus task;
- mengubah status;
- memilih assignee;
- menentukan due date.

### FR-13 — Validasi assignee

Assignee harus merupakan anggota aktif workspace tempat task dibuat. Memeriksa bahwa user ID ada di tabel `users` saja tidak cukup.

### FR-14 — Status task

| Nilai database | Label UI |
|---|---|
| `todo` | Belum Dikerjakan |
| `in_progress` | Sedang Dikerjakan |
| `done` | Selesai |

Aturan:

- ketika status berubah menjadi `done`, isi `completed_at`;
- ketika task dibuka kembali, kosongkan `completed_at`;
- nilai selain enum yang ditentukan harus ditolak.

### FR-15 — Filter, pencarian, dan sorting task

Filter minimum:

- status;
- assignee;
- project;
- due date;
- overdue;
- task milik pengguna aktif.

Pencarian dilakukan pada title dan description. Sorting minimum: terbaru dan due date.

Filter disimpan pada query URL agar dapat dipertahankan setelah refresh.

### FR-16 — Dashboard

Dashboard workspace menampilkan informasi yang dapat ditindaklanjuti:

1. Tugas saya.
2. Task overdue.
3. Task yang segera jatuh tempo.
4. Jumlah task berdasarkan status.
5. Tautan ke daftar task yang sudah difilter.

Dashboard tidak boleh menampilkan data workspace lain.

### FR-17 — Paket Free dan Pro simulasi

| Batas | Free | Pro simulasi |
|---|---:|---:|
| Workspace yang dimiliki user | 1 | 10 |
| Project per workspace | 3 | 100 |
| Member per workspace | 5 | 50 |

Aturan limit dipusatkan dalam `EntitlementService`, bukan tersebar di berbagai controller.

Tidak ada pembayaran asli pada MVP. UI harus menyatakan bahwa perubahan plan adalah simulasi.

### FR-18 — Empty state dan onboarding

Workspace kosong menampilkan urutan tindakan:

1. Undang anggota.
2. Buat project.
3. Buat task.

Halaman tidak boleh hanya menampilkan ruang kosong tanpa petunjuk.

---

## 10. Arsitektur sistem

```text
React SPA
    │
    │ JSON + session cookie
    ▼
Laravel REST API
    │
    ├── Sanctum authentication
    ├── Workspace membership middleware
    ├── Authorization policies
    ├── Form Request validation
    ├── Domain services
    ├── Eloquent models/scopes
    └── API Resources
    │
    ▼
SQLite (development)
PostgreSQL (production)
```

### 10.1 Perjalanan request tenant

```text
POST /api/workspaces/10/projects/21/tasks
→ auth:sanctum
→ EnsureWorkspaceMember
→ TaskPolicy::create
→ workspace 10 mencari project 21
→ validasi assignee anggota workspace 10
→ TaskService membuat task dalam transaction
→ TaskResource mengembalikan JSON
```

### 10.2 Keputusan arsitektur

- Menggunakan modular monolith Laravel, bukan microservices.
- React berfungsi sebagai SPA terpisah.
- Laravel menjadi sumber kebenaran untuk validasi dan authorization.
- Workspace adalah tenant boundary.
- Business rule kompleks ditempatkan dalam service.
- Policy digunakan untuk izin berbasis user dan role.
- Form Request digunakan untuk validasi.
- API Resource menjaga format response.

---

## 11. Desain data

### 11.1 Hubungan utama

```text
users M ↔ N workspaces melalui workspace_members
workspace 1 → banyak projects
project 1 → banyak tasks
workspace 1 → banyak invitations
user 1 → banyak task sebagai creator
user 1 → banyak task sebagai assignee
```

### 11.2 Tabel users

| Kolom | Tipe konseptual | Aturan |
|---|---|---|
| id | bigint/uuid | Primary key |
| name | string | Wajib |
| email | string | Wajib, unique |
| password | string | Wajib, hash |
| timestamps | timestamp | Otomatis |

### 11.3 Tabel workspaces

| Kolom | Tipe konseptual | Aturan |
|---|---|---|
| id | bigint/uuid | Primary key |
| owner_id | foreign key | Referensi users |
| name | string | Wajib |
| slug | string | Wajib, unique |
| plan | enum/string | `free` atau `pro` |
| timestamps | timestamp | Otomatis |

### 11.4 Tabel workspace_members

| Kolom | Tipe konseptual | Aturan |
|---|---|---|
| id | bigint/uuid | Primary key |
| workspace_id | foreign key | Wajib, indexed |
| user_id | foreign key | Wajib, indexed |
| role | enum/string | `owner` atau `member` |
| joined_at | timestamp | Wajib |

Constraint:

```text
UNIQUE(workspace_id, user_id)
```

Role disimpan pada membership karena user dapat memiliki role berbeda di workspace berbeda.

### 11.5 Tabel projects

| Kolom | Tipe konseptual | Aturan |
|---|---|---|
| id | bigint/uuid | Primary key |
| workspace_id | foreign key | Wajib, indexed |
| name | string | Wajib |
| description | text | Opsional |
| timestamps | timestamp | Otomatis |

### 11.6 Tabel tasks

| Kolom | Tipe konseptual | Aturan |
|---|---|---|
| id | bigint/uuid | Primary key |
| workspace_id | foreign key | Wajib, indexed |
| project_id | foreign key | Wajib, indexed |
| creator_id | foreign key | Wajib |
| assignee_id | foreign key | Opsional, indexed |
| title | string | Wajib |
| description | text | Opsional |
| status | enum/string | Wajib, indexed |
| due_date | date/timestamp | Opsional, indexed |
| completed_at | timestamp | Opsional |
| timestamps | timestamp | Otomatis |

Aturan aplikasi harus memastikan project dan assignee berada dalam workspace yang sama dengan task.

### 11.7 Tabel invitations

| Kolom | Tipe konseptual | Aturan |
|---|---|---|
| id | bigint/uuid | Primary key |
| workspace_id | foreign key | Wajib, indexed |
| email | string | Wajib |
| role | enum/string | Owner/Member sesuai kebijakan |
| token_hash | string | Wajib, unique |
| expires_at | timestamp | Wajib |
| accepted_at | timestamp | Opsional |
| timestamps | timestamp | Otomatis |

Token mentah tidak disimpan pada database.

### 11.8 Index minimum

- `workspace_members(workspace_id, user_id)` unique.
- `projects(workspace_id)`.
- `tasks(workspace_id)`.
- `tasks(project_id)`.
- `tasks(assignee_id)`.
- `tasks(status)`.
- `tasks(due_date)`.
- `invitations(workspace_id, email)`.
- `invitations(token_hash)` unique.

### 11.9 Perilaku penghapusan

- Owner terakhir tidak boleh dihapus.
- Workspace tidak boleh terhapus tanpa konfirmasi kuat.
- Project tidak boleh terhapus melalui satu klik tanpa konfirmasi.
- Mengeluarkan Member menghapus membership dan mengosongkan assignee task aktifnya.
- Histori creator sebaiknya tidak hilang.
- Keputusan soft delete untuk workspace/project harus ditetapkan sebelum migration final.

---

## 12. Kontrak API tingkat tinggi

### Authentication

```text
POST   /api/register
POST   /api/login
POST   /api/logout
GET    /api/me
```

### Workspaces

```text
GET    /api/workspaces
POST   /api/workspaces
GET    /api/workspaces/{workspace}
PATCH  /api/workspaces/{workspace}
DELETE /api/workspaces/{workspace}
```

### Members dan invitations

```text
GET    /api/workspaces/{workspace}/members
PATCH  /api/workspaces/{workspace}/members/{user}
DELETE /api/workspaces/{workspace}/members/{user}
POST   /api/workspaces/{workspace}/invitations
GET    /api/invitations/{token}
POST   /api/invitations/{token}/accept
```

### Projects

```text
GET    /api/workspaces/{workspace}/projects
POST   /api/workspaces/{workspace}/projects
GET    /api/workspaces/{workspace}/projects/{project}
PATCH  /api/workspaces/{workspace}/projects/{project}
DELETE /api/workspaces/{workspace}/projects/{project}
```

### Tasks

```text
GET    /api/workspaces/{workspace}/tasks
GET    /api/workspaces/{workspace}/projects/{project}/tasks
POST   /api/workspaces/{workspace}/projects/{project}/tasks
GET    /api/workspaces/{workspace}/tasks/{task}
PATCH  /api/workspaces/{workspace}/tasks/{task}
DELETE /api/workspaces/{workspace}/tasks/{task}
PATCH  /api/workspaces/{workspace}/tasks/{task}/status
```

### Dashboard dan plan

```text
GET    /api/workspaces/{workspace}/dashboard
GET    /api/workspaces/{workspace}/plan
PATCH  /api/workspaces/{workspace}/plan
```

### Format error minimum

- `401` — belum login.
- `403` — login tetapi tidak berizin.
- `404` — resource tidak ditemukan dalam tenant aktif.
- `422` — validasi gagal.
- `429` — rate limit tercapai.
- `500` — kesalahan server tanpa membocorkan stack trace pada production.

---

## 13. Kebutuhan nonfungsional

### NFR-01 — Keamanan

- Semua endpoint privat memerlukan autentikasi.
- Semua route tenant memerlukan pemeriksaan membership.
- Semua tindakan sensitif memerlukan Policy.
- Semua query project/task harus tenant-scoped.
- Password dan token tidak boleh dicatat dalam log.
- Secret hanya disimpan dalam environment variables.
- Production menggunakan HTTPS.
- Production menggunakan `APP_DEBUG=false`.

### NFR-02 — Kinerja

- Daftar besar menggunakan pagination.
- Dashboard membatasi jumlah item.
- Eager loading digunakan untuk mencegah N+1 query.
- Index dipasang pada foreign key dan kolom filter utama.
- Response API tidak mengirim data yang tidak diperlukan.

### NFR-03 — Reliabilitas

- Operasi multi-tabel penting menggunakan transaction.
- Backup database dijadwalkan.
- Satu backup harus pernah diuji restore.
- Health endpoint dan monitoring error tersedia.

### NFR-04 — Aksesibilitas

- Form mempunyai label.
- Seluruh alur penting dapat digunakan menggunakan keyboard.
- Focus indicator terlihat.
- Status tidak disampaikan melalui warna saja.
- Kontras teks memenuhi kebutuhan dasar WCAG AA.

### NFR-05 — Responsiveness

UI harus dapat digunakan pada:

- mobile sekitar 360 px;
- tablet sekitar 768 px;
- desktop 1280 px atau lebih.

### NFR-06 — Maintainability

- Controller tidak menyimpan seluruh business logic.
- Validation menggunakan Form Request.
- Authorization menggunakan Policy.
- Business rule lintas model menggunakan service.
- Response menggunakan API Resource.
- Test dibagi berdasarkan domain.

---

## 14. State UI yang wajib

Setiap halaman yang mengambil data harus mempertimbangkan:

1. Loading.
2. Empty.
3. Error.
4. Success.
5. Unauthorized/forbidden jika relevan.

Setiap form harus:

- menampilkan validation error di dekat field;
- menonaktifkan submit selama request;
- mempertahankan input ketika request gagal;
- memberikan feedback setelah berhasil.

---

## 15. Strategi pengujian

### 15.1 Backend feature test

Minimal mencakup:

- registrasi, login, logout, dan `/me`;
- pembuatan workspace dan membership Owner otomatis;
- permission Owner/Member;
- invitation valid, expired, dan reused;
- owner terakhir;
- CRUD project dan task;
- assignee lintas workspace ditolak;
- status dan `completed_at`;
- filter dan overdue;
- limit Free/Pro;
- seluruh matrix isolasi tenant.

### 15.2 Frontend test

Minimal mencakup:

- login berhasil dan gagal;
- validation error;
- workspace switcher;
- pembuatan task;
- perubahan status;
- loading, empty, dan error state.

### 15.3 End-to-end test

Satu alur utama:

```text
Login
→ membuat workspace
→ membuat project
→ membuat task
→ mengubah status sampai selesai
→ logout
```

### 15.4 Pengujian tenant wajib

Buat:

- User A + Workspace A;
- User B + Workspace B.

Kemudian coba membaca, mengubah, dan menghapus data Workspace A menggunakan User B. Semua percobaan harus ditolak tanpa membocorkan data.

---

## 16. Deployment

### Development

- Laravel development server.
- React Vite development server.
- SQLite.

### Staging/production

- Laravel production runtime.
- React production build.
- PostgreSQL.
- HTTPS.
- Environment variables terpisah.
- Scheduled backup.
- Uptime dan error monitoring.

Deployment harus diuji di staging sebelum production.

---

## 17. Tahapan rilis

### Milestone 1 — Foundation

- PRD, glossary, ERD, permission matrix, dan API contract.
- Repository Laravel dan React berjalan.

### Milestone 2 — Identity dan tenant

- Authentication.
- Workspace.
- Membership middleware.
- Policies.
- Tenant-isolation tests.

### Milestone 3 — Collaboration

- Members.
- Invitations.
- Projects.
- Tasks.

### Milestone 4 — Product experience

- Dashboard.
- Filters.
- Empty states.
- Responsive UI.
- Free/Pro simulation.

### Milestone 5 — Quality dan launch

- Security audit.
- Automated tests.
- CI.
- Documentation.
- Deployment.
- Backup/restore.
- QA Owner dan Member.

---

## 18. Definition of Done Workroom 1.0

Workroom 1.0 dianggap selesai jika:

- [ ] Scope MVP telah diimplementasikan.
- [ ] Owner dapat menjalankan alur lengkap.
- [ ] Member dapat menjalankan alur lengkap.
- [ ] Owner-only action ditolak untuk Member.
- [ ] Dua workspace terbukti terisolasi.
- [ ] Assignee lintas workspace ditolak.
- [ ] Seluruh backend test lulus.
- [ ] Seluruh frontend test lulus.
- [ ] End-to-end test lulus.
- [ ] CI lulus.
- [ ] Production build berhasil.
- [ ] Aplikasi berjalan melalui HTTPS.
- [ ] PostgreSQL production/staging berhasil digunakan.
- [ ] Backup berhasil direstore dalam pengujian.
- [ ] Monitoring error tersedia.
- [ ] README, API documentation, dan user guide selesai.
- [ ] Tidak ada bug blocker atau high.
- [ ] Versi Git `v1.0.0` dibuat.

---

## 19. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Data workspace bocor | Sangat tinggi | Membership middleware, Policy, tenant-scoped query, matrix test |
| Scope terus bertambah | Proyek tidak selesai | Kunci MVP dan pindahkan ide baru ke backlog 1.1 |
| Role hanya diatur frontend | Pengguna memperoleh akses ilegal | Seluruh authorization diperiksa Laravel |
| Assignee dari workspace lain | Integritas dan privasi data rusak | Validasi membership workspace |
| Owner terakhir terhapus | Workspace tidak dapat dikelola | Larangan pada service/policy dan test |
| Build lokal berhasil tetapi production gagal | Rilis tertunda | Staging, CI, production build, environment checklist |
| Kehilangan database | Kehilangan data pengguna | Scheduled backup dan restore drill |

---

## 20. Pertanyaan terbuka sebelum implementasi final

Pertanyaan berikut harus diputuskan sebelum migration dan Policy dikunci:

1. Apakah Member boleh membuat dan mengubah project, atau hanya Owner?
2. Apakah Member boleh menghapus task yang dibuatnya?
3. Apakah workspace dan project menggunakan soft delete?
4. Apakah invitation hanya dapat memberikan role Member pada MVP?
5. Apakah due date menggunakan tanggal saja atau tanggal dan waktu?
6. Apakah slug workspace harus unik secara global atau hanya digunakan sebagai label URL?
7. Apakah project memerlukan status aktif/arsip pada MVP?

### Rekomendasi awal

- Member boleh membuat project, tetapi hanya Owner yang boleh menghapus.
- Member hanya boleh menghapus task yang dibuatnya dan belum selesai; untuk versi paling sederhana, batasi delete ke Owner.
- Workspace menggunakan soft delete; project dapat menggunakan soft delete jika waktu implementasi cukup.
- Invitation hanya memberikan role Member pada MVP.
- Due date menggunakan tanggal dan waktu dengan penyimpanan UTC.
- Slug workspace unik global untuk URL sederhana.
- Status arsip project ditunda ke versi 1.1.

---

## 21. Backlog setelah MVP

- Email invitation sungguhan.
- Notifikasi deadline.
- Activity log.
- Project archive.
- Subtask.
- Attachment.
- Comments.
- Kanban drag-and-drop.
- Payment gateway.
- Custom roles.
- Audit log Owner.
- Integrasi calendar.
- Mobile application.

---

## Persetujuan produk

Dokumen ini menjadi acuan awal pembangunan Workroom. Perubahan pada scope, permission, data model, atau acceptance criteria harus dicatat agar implementasi, pengujian, dan dokumentasi tetap konsisten.
