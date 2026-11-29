# Reset kata sandi

Alur reset menggunakan PKCE dari `@supabase/ssr` dan template email bawaan Supabase yang berisi `{{ .ConfirmationURL }}`. Template email tidak perlu diubah.

Atur environment server berikut:

```text
SUPABASE_PASSWORD_RESET_REDIRECT_URL=https://alamat-aplikasi.example/auth/reset-password
```

URL tersebut harus ditambahkan ke daftar **Redirect URLs** pada konfigurasi Supabase Auth. Untuk pengembangan lokal, tambahkan URL lokal yang persis sama, misalnya `http://localhost:3000/auth/reset-password`, dan gunakan nilai lokal itu pada environment pengembangan.

`NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` tetap diperlukan seperti pada alur login. `SUPABASE_RESET_SESSION_SECRET` milik alur `token_hash` lama tidak lagi digunakan dan dapat dihapus dari konfigurasi deployment setelah memastikan tidak ada versi aplikasi lama yang masih bergantung padanya.

`/auth/reset-password` menukar kode PKCE dari Supabase menjadi sesi cookie, lalu mengarahkan pengguna ke `/reset-password`. Form hanya menerima sesi recovery yang tervalidasi dan mengakhiri sesi browser lokal setelah kata sandi berhasil diperbarui.

Route lama `/reset-kata-sandi` tetap tersedia dan menampilkan penjelasan untuk meminta tautan baru. Tautan lama berbasis `token_hash` tidak diperlakukan sebagai sesi recovery PKCE.
