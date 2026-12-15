# Lab 4 — Membuat workspace (panduan pemula)

> Status: implementasi tersedia untuk dipelajari; **belum di-commit**.

## Apa tujuan lab ini?

Pada Lab 3, kita sudah membuat **tabel** dan **model**. Itu seperti menyiapkan buku catatan kosong. Lab 4 menyediakan cara bagi user yang sudah login untuk berkata, “Buat ruang kerja bernama Studio Nusantara”.

Satu permintaan `POST /api/workspaces` akan menghasilkan **dua baris data**:

| Tabel | Data yang dibuat |
| --- | --- |
| `workspaces` | nama, slug, paket Free, dan `owner_id` |
| `workspace_members` | user yang sama sebagai anggota dengan role `owner` |

Keduanya wajib dibuat bersamaan. Workspace tanpa anggota owner adalah data yang tidak lengkap.

## Peta file: siapa mengerjakan apa?

| File | Tugasnya | Analogi |
| --- | --- | --- |
| `backend/routes/api.php` | Memetakan URL ke controller dan meminta user login | Alamat loket + pemeriksaan identitas |
| `backend/app/Http/Requests/StoreWorkspaceRequest.php` | Menolak nama kosong, bukan teks, atau lebih dari 100 karakter | Pemeriksa formulir |
| `backend/app/Http/Controllers/Api/WorkspaceController.php` | Mengatur urutan penyimpanan | Petugas loket |
| `backend/app/Http/Resources/WorkspaceResource.php` | Menentukan JSON yang boleh dikirim ke pemanggil | Kemasan jawaban |
| `backend/tests/Feature/WorkspaceStoreTest.php` | Menguji sukses, penolakan, dan pembatalan saat gagal | Simulasi sebelum loket dibuka |

Tidak perlu mengubah model `User` dan `Workspace` untuk lab ini: relasi yang dibuat di Lab 3 sudah digunakan di controller.

## Ikuti satu permintaan dari awal sampai akhir

Misalnya user dengan ID **7** sudah login lalu mengirim:

```http
POST /api/workspaces
Content-Type: application/json

{"name":"Studio Nusantara"}
```

1. **Route** memilih `WorkspaceController::store` dan `auth:sanctum` mengecek identitas user. Tanpa login hasilnya **401**.
2. **Form Request** memeriksa `name`. Nama kosong atau terlalu panjang menghasilkan **422**; controller tidak dijalankan.
3. **Controller** mengambil nama yang sudah valid lewat `$request->validated('name')`, bukan langsung menyalin semua input user.
4. Controller membuat `Workspace` dengan nama, slug otomatis (`studio-nusantara-xxxxxxxx`), dan paket `Free`.
5. `$workspace->owner()->associate($user)` mengisi `owner_id` dengan user yang **sedang login**. Jangan percaya `owner_id` kiriman browser.
6. `$workspace->save()` menyimpan workspace dan menghasilkan ID.
7. `$workspace->members()->attach(...)` menambah baris di `workspace_members` dengan `role = owner` dan waktu bergabung.
8. **Resource** membentuk JSON yang berisi hanya data yang dibutuhkan, lalu mengirim status **201 Created**.

Contoh bentuk jawaban (ID, slug acak, dan tanggal bisa berbeda):

```json
{
  "data": {
    "id": 1,
    "name": "Studio Nusantara",
    "slug": "studio-nusantara-a1b2c3d4",
    "plan": "free",
    "owner": {
      "id": 7,
      "name": "Andi",
      "email": "andi@workroom.test"
    },
    "created_at": "2026-12-13T10:00:00+00:00"
  }
}
```

## Kenapa ada `DB::transaction()`?

Bayangkan dua langkah tadi sebagai satu paket. Tanpa transaction, langkah menyimpan workspace bisa berhasil, lalu menambah owner gagal. Akibatnya workspace tidak memiliki owner.

```text
Transaction:
  simpan workspace ── berhasil
  simpan membership ── gagal
  hasil akhir ───────── kedua perubahan dibatalkan
```

Test `test_workspace_creation_is_rolled_back_if_membership_creation_fails` sengaja membuat proses menambah anggota gagal, kemudian memeriksa bahwa **kedua tabel tetap kosong**.

**Perhatikan:** transaction di controller ini berbeda dari factory di test. Controller membuat workspace menggunakan `new Workspace(...)`, *bukan* `Workspace::factory()`. Factory proyek ini sudah punya callback yang otomatis menambahkan owner, sehingga tidak boleh dipakai sebagai pengganti alur bisnis controller (akan mencoba membuat owner dua kali).

## Kenapa nama enum dan pivot berbeda dari contoh roadmap?

- Roadmap memakai `PlanType`, proyek ini memakai `App\Enums\WorkspacePlan`. Nilainya sama (`free` dan `pro`).
- Roadmap memakai pivot biasa dengan `withTimestamps()`. Proyek ini memakai model pivot `WorkspaceMember`, alias `membership`, dan hanya menyimpan `joined_at`. Tidak ada `created_at`/`updated_at` pada tabel `workspace_members`, jadi **jangan tambahkan `withTimestamps()`**.
- `WorkspacePlan::Free` adalah nilai enum di PHP; `$workspace->plan->value` di Resource mengirim teks `"free"` dalam JSON.
- `WorkspaceRole::Owner->value` menghasilkan teks `"owner"` untuk disimpan di database.

## Apa saja yang sudah diuji?

Di `backend/`, jalankan:

```bash
php artisan route:list --path=api/workspaces
php artisan test --compact tests/Feature/WorkspaceStoreTest.php
php artisan test --compact
```

Enam skenario test khusus lab ini:

1. User login berhasil membuat workspace Free, menjadi owner, dan menerima **201**.
2. `owner_id`, `plan`, serta `slug` palsu dari browser **diabaikan**; server menentukan nilainya sendiri.
3. Nama kosong ditolak dengan **422** tanpa membuat data.
4. Nama lebih dari 100 karakter ditolak dengan **422**.
5. Pengunjung belum login ditolak dengan **401**.
6. Jika pembuatan membership gagal, transaction menghapus workspace yang sempat dibuat.

`actingAs($user)` di test berpura-pura menjadi user login. Saat Lab 4 dibuat, login dari browser belum tersedia. Endpoint login session ditambahkan pada Lab 6; test Lab 4 tetap memakai `actingAs()` agar hanya menguji pembuatan workspace.

## Batas lab ini

Lab ini **hanya membuat** workspace. Endpoint untuk melihat workspace dan middleware membership ditambahkan pada Lab 5; login session ditambahkan pada Lab 6. Endpoint untuk mengubah/menghapus workspace dan aturan batas jumlah workspace paket Free/Pro masih menjadi pekerjaan berikutnya.

**Pertanyaan latihan:** Mengapa `owner_id` tidak diambil dari JSON yang dikirim browser? Apa yang terjadi pada tabel `workspaces` jika `attach()` gagal?
