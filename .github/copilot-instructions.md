# Perbaikan logika
Saya telah menambahkan kolom baru pada database untuk actualDiscount pada table invoices, dan finalPrice pada tabel invoiceItems

## Penambahan kolom database
- kolom actualDiscount adalah menghitung diskon setelah semua item di dijumlahkan dan actualDiscount ini juga juga berbentuk rupiah jadi meskipun diskon yang menggunakan persen itu akan menjadi rupiah dan di simpan pada kolom actualDiscount

- kolom finalPrice ini untuk menghitung barang setelah diskon dari setiap barang per pcs atau 1 kuantiti dan finalPrice ini juga juga berbentuk rupiah jadi meskipun diskon yang menggunakan persen itu akan menjadi rupiah dan di simpan pada kolom actualDiscount

## Masalah
Masalah yang saya hadapi saat ini adalah saat ada pengembalian barang ke gudang pada sistem masih mengurangi harga barang dengan harga aslinya tanpa menghitung diskon sehingga total pada invoice itu tidak akurat, begitu juga perhitungan total invoice saat ini sistem saya belum membaca diskon keseluruhan setelah menghitung ulang diskon.

## Solusi
Sehingga untuk mengatasinya saya membuat kolom baru yaitu finalPrice untuk menghitung harga item per 1 kuantiti supaya pengembalian barang dengan akurat.dan menambahkan actualDiscount untuk menghitung ulang total Diskon lebih akurat lagi.

## Modul yang harus di Perbaiki
ini adalah modul yang ada pengembalian barang serta perhitungan ulang total invoice: 

1. Credit Note (retur barang): 
Perbaiki dengan memperhatikan finalPrice dan ActualDiscount. 
   * Fungsi create
   * Fungsi delete

2. Tukar Barang (tukar guling):
Perbaiki hanya memperhatikan ActualDiscount. 
   * Form create
   * Fungsi create

Perbaiki dengan memperhatikan finalPrice dan ActualDiscount. 
   final price di perhatikan saat ada perubahan atau penghapusan item lama yang akan dimasukkan ke invoice
   * Form edit
   * Fungsi update
   * Fungsi delete