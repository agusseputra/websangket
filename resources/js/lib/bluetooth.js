// Layanan BLE yang umum dipakai printer thermal. Chrome hanya mengizinkan layanan yang disebut di sini.
const LAYANAN_PRINTER = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000fff0-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    '0000ae30-0000-1000-8000-00805f9b34fb',
    '0000fee7-0000-1000-8000-00805f9b34fb',
];

const UKURAN_POTONGAN = 20;
const JEDA_POTONGAN_MS = 20;
const KUNCI_PRINTER = 'printer-struk';

// Printer yang dipilih tetap diingat selama aplikasi terbuka, agar cetak berikutnya tidak membuka dialog lagi.
let perangkatAktif = null;

// Setelah printer tersimpan gagal dihubungi, klik berikutnya langsung membuka dialog pilih printer.
let lewatiTersimpan = false;

export function webBluetoothTersedia() {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function androidTersedia() {
    return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
}

/**
 * Printer terakhir yang berhasil dipakai di HP ini.
 *
 * @returns {{ metode: 'bluetooth' | 'rawbt', nama?: string, id?: string } | null}
 */
export function printerTersimpan() {
    try {
        return JSON.parse(localStorage.getItem(KUNCI_PRINTER) ?? 'null');
    } catch {
        return null;
    }
}

export function simpanPrinter(printer) {
    try {
        if (printer) localStorage.setItem(KUNCI_PRINTER, JSON.stringify(printer));
        else localStorage.removeItem(KUNCI_PRINTER);
    } catch {
        // Penyimpanan tidak tersedia; printer cukup diingat selama halaman terbuka.
    }

    window.dispatchEvent(new Event('printer-berubah'));
}

export function lupakanPrinter() {
    perangkatAktif = null;
    simpanPrinter(null);
}

export function pesanGagalCetak(error) {
    if (error.name === 'NotFoundError') {
        return 'Tidak ada printer yang dipilih. Jika printer tidak muncul, kemungkinan printer memakai Bluetooth klasik: gunakan RawBT.';
    }

    if (error.name === 'SecurityError') {
        return 'Printer tersimpan tidak bisa dihubungi. Tekan Cetak sekali lagi untuk memilih printer.';
    }

    if (error.name === 'NetworkError') {
        return 'Printer tidak bisa dihubungi. Pastikan printer menyala dan dekat dengan HP, lalu coba lagi.';
    }

    return `Gagal mencetak: ${error.message}`;
}

async function cariPenulis(server, catat) {
    const layanan = await server.getPrimaryServices();

    for (const satu of layanan) {
        catat(`Layanan: ${satu.uuid}`);
        const daftar = await satu.getCharacteristics();

        for (const karakteristik of daftar) {
            const { write, writeWithoutResponse } = karakteristik.properties;
            if (write || writeWithoutResponse) {
                catat(`Jalur tulis: ${karakteristik.uuid}`);
                return { karakteristik, tanpaRespons: writeWithoutResponse };
            }
        }
    }

    throw new Error('Printer tersambung, tetapi jalur tulisnya tidak ditemukan.');
}

/**
 * Printer yang sudah diizinkan sebelumnya: dari memori, atau dari izin browser setelah halaman dimuat ulang.
 */
async function cariPerangkatTersimpan() {
    if (lewatiTersimpan) return null;
    if (perangkatAktif) return perangkatAktif;

    const tersimpan = printerTersimpan();

    if (tersimpan?.metode !== 'bluetooth' || !tersimpan.id || !navigator.bluetooth.getDevices) return null;

    try {
        const daftar = await navigator.bluetooth.getDevices();

        return daftar.find((perangkat) => perangkat.id === tersimpan.id) ?? null;
    } catch {
        return null;
    }
}

async function pilihPerangkat(catat) {
    catat('Meminta izin Bluetooth...');

    return navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: LAYANAN_PRINTER,
    });
}

async function kirim(perangkat, bytes, catat) {
    const server = await perangkat.gatt.connect();

    try {
        const { karakteristik, tanpaRespons } = await cariPenulis(server, catat);

        for (let awal = 0; awal < bytes.length; awal += UKURAN_POTONGAN) {
            const potongan = bytes.slice(awal, awal + UKURAN_POTONGAN);
            if (tanpaRespons) {
                await karakteristik.writeValueWithoutResponse(potongan);
            } else {
                await karakteristik.writeValueWithResponse(potongan);
            }
            await new Promise((selesai) => setTimeout(selesai, JEDA_POTONGAN_MS));
        }

        catat(`Terkirim ${bytes.length} byte.`);
    } finally {
        server.disconnect();
    }
}

/**
 * Mencetak lewat Web Bluetooth. Printer yang pernah dipilih dipakai lagi tanpa dialog;
 * dialog hanya muncul untuk printer pertama, saat ganti printer, atau jika printer lama tidak bisa dihubungi.
 * Harus dipanggil dari klik pengguna, karena dialog browser membutuhkannya.
 */
export async function cetakViaBluetooth(bytes, catat = () => {}, { pilihUlang = false } = {}) {
    let perangkat = pilihUlang ? null : await cariPerangkatTersimpan();

    if (perangkat) {
        catat(`Memakai printer tersimpan: ${perangkat.name ?? 'tanpa nama'}`);

        try {
            await kirim(perangkat, bytes, catat);
            perangkatAktif = perangkat;

            return perangkat;
        } catch (error) {
            catat(`Printer tersimpan gagal dihubungi (${error.message}). Pilih printer lagi.`);
            perangkatAktif = null;
            lewatiTersimpan = true;
        }
    }

    // Jika menghubungi printer lama terlalu lama, browser bisa menolak dialog; pesan galat meminta tekan Cetak lagi.
    perangkat = await pilihPerangkat(catat);
    catat(`Perangkat dipilih: ${perangkat.name ?? 'tanpa nama'}`);
    await kirim(perangkat, bytes, catat);

    perangkatAktif = perangkat;
    lewatiTersimpan = false;
    simpanPrinter({ metode: 'bluetooth', nama: perangkat.name ?? 'Printer Bluetooth', id: perangkat.id });

    return perangkat;
}

/** Tautan untuk mengirim struk ke aplikasi RawBT di Android (printer Bluetooth klasik). */
export function tautanRawBt(base64) {
    return `intent:base64,${base64}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}
