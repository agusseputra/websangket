const ESC = 0x1b;
const GS = 0x1d;

/** Jumlah karakter per baris kertas thermal 58 mm dengan font standar. */
export const LEBAR_58MM = 32;

/** Penyusun perintah ESC/POS untuk printer thermal. */
export class EscPos {
    constructor() {
        this.bytes = [ESC, 0x40];
    }

    teks(isi) {
        for (const char of isi) {
            const kode = char.charCodeAt(0);
            this.bytes.push(kode < 128 ? kode : 0x3f);
        }
        return this;
    }

    baris(isi = '') {
        return this.teks(isi).feed();
    }

    feed(jumlah = 1) {
        this.bytes.push(ESC, 0x64, jumlah);
        return this;
    }

    tebal(aktif) {
        this.bytes.push(ESC, 0x45, aktif ? 1 : 0);
        return this;
    }

    potong() {
        this.bytes.push(GS, 0x56, 0x42, 0x00);
        return this;
    }

    hasil() {
        return Uint8Array.from(this.bytes);
    }
}

/** Memecah teks per kata agar tidak terpotong di tengah kata. Kata yang terlalu panjang dipotong paksa. */
export function pecahKata(teks, lebar = LEBAR_58MM) {
    const hasil = [];
    let baris = '';

    String(teks ?? '').split(/\s+/).filter(Boolean).forEach((kata) => {
        while (kata.length > lebar) {
            if (baris) {
                hasil.push(baris);
                baris = '';
            }
            hasil.push(kata.slice(0, lebar));
            kata = kata.slice(lebar);
        }

        if (!baris) baris = kata;
        else if (baris.length + 1 + kata.length <= lebar) baris += ` ${kata}`;
        else {
            hasil.push(baris);
            baris = kata;
        }
    });

    if (baris) hasil.push(baris);

    return hasil.length > 0 ? hasil : [''];
}

function tengah(teks) {
    return teks.padStart(Math.floor((LEBAR_58MM + teks.length) / 2)).padEnd(LEBAR_58MM);
}

/**
 * Label di kiri dan nilai di kanan. Nilai yang tidak muat dilanjutkan ke baris berikutnya, rata kanan,
 * dengan potongan pertama tetap di samping label agar struk tidak terlalu panjang.
 */
function kolom(kiri, kanan) {
    const nilai = String(kanan ?? '');
    const sisaBarisPertama = LEBAR_58MM - kiri.length - 1;

    if (nilai.length <= sisaBarisPertama) {
        return [`${kiri}${' '.repeat(LEBAR_58MM - kiri.length - nilai.length)}${nilai}`];
    }

    const [pertama, ...lanjutan] = pecahKata(nilai, sisaBarisPertama);
    const sisa = pecahKata(lanjutan.join(' '), LEBAR_58MM).filter(Boolean);

    return [`${kiri} ${pertama.padStart(sisaBarisPertama)}`, ...sisa.map((potongan) => potongan.padStart(LEBAR_58MM))];
}

const GARIS = { teks: '-'.repeat(LEBAR_58MM) };

/**
 * Menyusun struk ringkas menjadi baris-baris 32 karakter. Hasilnya dipakai bersama oleh printer dan pratinjau di layar,
 * sehingga yang terlihat di layar sama dengan yang tercetak.
 *
 * @returns {{ teks: string, tebal?: boolean }[]}
 */
export function susunStruk(struk) {
    const baris = [];
    const tambahKolom = (pasangan, gaya = {}) => pasangan.forEach(([kiri, kanan]) => kolom(kiri, kanan).forEach((teks) => baris.push({ teks, ...gaya })));
    // Teks boleh berupa daftar baris agar frasa seperti "Desa Adat Sangket" tidak terpisah.
    const pecah = (teks) => [].concat(teks).filter(Boolean).flatMap((bagian) => pecahKata(bagian, LEBAR_58MM));

    pecah(struk.kop).forEach((teks) => baris.push({ teks: tengah(teks), tebal: true }));
    pecah(struk.identitas).forEach((teks) => baris.push({ teks }));
    baris.push(GARIS);
    tambahKolom(struk.rincian);
    tambahKolom([struk.total], { tebal: true });
    tambahKolom(struk.catatan ?? []);
    baris.push(GARIS);
    pecah(struk.pesan).forEach((teks) => baris.push({ teks: tengah(teks) }));
    if (struk.tanda) baris.push({ teks: tengah(struk.tanda), tebal: true });

    return baris;
}

/** Perintah ESC/POS siap kirim ke printer thermal 58 mm. */
export function buatBytesStruk(struk) {
    const printer = new EscPos();

    susunStruk(struk).forEach(({ teks, tebal = false }) => {
        printer.tebal(tebal).baris(teks.trimEnd());
    });

    return printer.tebal(false).feed(3).potong().hasil();
}

/** Contoh isi struk untuk uji cetak. Datanya bukan data krama sebenarnya. */
export const CONTOH_STRUK = {
    kop: ['KASUKRETAN KRAMA', 'DESA ADAT SANGKET'],
    identitas: ['UJI-0001/Contoh Krama/2026', '01/03/2026/Tunai', 'Petugas Uji'],
    rincian: [
        ['Dudukan 2026', 'Rp200.000'],
        ['Penanjung Batu 2026', 'Rp1.000.000'],
    ],
    total: ['TOTAL', 'Rp1.200.000'],
    catatan: [['Sisa tunggakan', 'Rp0']],
    pesan: 'Salin ke Kartu Dudukan',
    tanda: 'STRUK UJI CETAK',
};

export function keBase64(bytes) {
    return btoa(String.fromCharCode(...bytes));
}
