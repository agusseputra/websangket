import { rupiah } from './format';

function formatTanggal(tanggal) {
    const [tahun, bulan, hari] = String(tanggal ?? '').split('-');

    return hari ? `${hari}/${bulan}/${tahun}` : '-';
}

/** Menyusun isi struk 58 mm dari hasil pembayaran. NIK sengaja tidak dicetak. */
export function buatDataStruk({ hasil, krama, petugas, cetakUlang = false }) {
    const [pertama] = hasil.tagihan;
    const total = hasil.tagihan.reduce((jumlah, baris) => jumlah + baris.nominal_bayar, 0);
    const daftarTahun = [...new Set(hasil.tagihan.map((baris) => baris.tahun))].sort((a, b) => a - b);
    const metode = pertama.metode === 'transfer' ? 'Transfer' : 'Tunai';

    return {
        kop: ['KASUKRETAN KRAMA', 'DESA ADAT SANGKET'],
        identitas: [
            `${hasil.no_struk}/${krama.nama}/${daftarTahun.join(', ')}`,
            `${formatTanggal(pertama.tanggal_bayar)}/${metode}${pertama.status === 'pending' ? '/Pending' : ''}`,
            petugas.name,
        ],
        // Urut dari tahun terlama, Dudukan sebelum Penanjung Batu, sama seperti urutan di kartu.
        rincian: [...hasil.tagihan]
            .sort((a, b) => a.tahun - b.tahun || a.jenis_label.localeCompare(b.jenis_label))
            .map((baris) => [`${baris.jenis_label} ${baris.tahun}`, rupiah(baris.nominal_bayar)]),
        total: ['TOTAL', rupiah(total)],
        catatan: [['Sisa tunggakan', rupiah(hasil.tunggakan)]],
        pesan: 'Salin ke Kartu Dudukan',
        tanda: cetakUlang ? 'CETAK ULANG' : null,
    };
}
