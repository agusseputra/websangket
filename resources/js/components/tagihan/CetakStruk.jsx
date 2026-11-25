import { Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import usePrinterTersimpan from '../../hooks/usePrinterTersimpan';
import { androidTersedia, cetakViaBluetooth, pesanGagalCetak, simpanPrinter, tautanRawBt, webBluetoothTersedia } from '../../lib/bluetooth';
import { buatBytesStruk, keBase64 } from '../../lib/escpos';
import { buatDataStruk } from '../../lib/struk';
import StrukPreview from '../printer/StrukPreview';
import Alert from '../ui/Alert';
import Button from '../ui/Button';

/**
 * Tombol cetak struk. Tombol utama memakai printer terakhir yang berhasil dipakai di HP ini,
 * jadi petugas cukup sekali tekan setelah membayar.
 */
export default function CetakStruk({ hasil, krama, petugas, cetakUlang = false, ringkas = false }) {
    const [sudahCetak, setSudahCetak] = useState(cetakUlang);
    const [mencetak, setMencetak] = useState(false);
    const [areaAktif, setAreaAktif] = useState(false);
    const [pesan, setPesan] = useState(null);
    const printer = usePrinterTersimpan();

    const struk = buatDataStruk({ hasil, krama, petugas, cetakUlang: sudahCetak });
    const bluetooth = webBluetoothTersedia();
    const android = androidTersedia();
    const ukuran = ringkas ? 'kecil' : 'biasa';
    const metode = printer?.metode === 'rawbt' && android ? 'rawbt' : bluetooth ? 'bluetooth' : android ? 'rawbt' : 'browser';

    useEffect(() => {
        const selesai = () => {
            setAreaAktif(false);
            setSudahCetak(true);
        };

        if (!areaAktif) return undefined;

        window.addEventListener('afterprint', selesai);

        return () => window.removeEventListener('afterprint', selesai);
    }, [areaAktif]);

    async function cetakBluetooth(pilihUlang = false) {
        setPesan(null);
        setMencetak(true);

        try {
            const perangkat = await cetakViaBluetooth(buatBytesStruk(struk), undefined, { pilihUlang });
            setSudahCetak(true);
            setPesan({ nada: 'berhasil', isi: `Struk terkirim ke ${perangkat.name ?? 'printer'}.` });
        } catch (error) {
            setPesan({ nada: 'gagal', isi: pesanGagalCetak(error) });
        } finally {
            setMencetak(false);
        }
    }

    function cetakRawBt() {
        simpanPrinter({ metode: 'rawbt', nama: 'RawBT' });
        setSudahCetak(true);
        setPesan({ nada: 'berhasil', isi: 'Struk dikirim ke aplikasi RawBT.' });
    }

    function cetakBrowser() {
        setPesan(null);

        // Area cetak hanya ada saat dipakai, agar dialog cetak hanya berisi struk ini.
        flushSync(() => setAreaAktif(true));
        window.print();
    }

    const labelUtama = mencetak
        ? 'Mencetak...'
        : ringkas
            ? 'Cetak'
            : metode === 'bluetooth' && printer?.metode === 'bluetooth'
                ? `Cetak ke ${printer.nama}`
                : metode === 'rawbt' ? 'Cetak via RawBT' : 'Cetak struk';

    return (
        <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
                {metode === 'bluetooth' && (
                    <Button varian={ringkas ? 'garis' : 'utama'} ukuran={ukuran} onClick={() => cetakBluetooth()} disabled={mencetak} aria-label={`Cetak struk ${hasil.no_struk}`}>
                        <Printer className="size-4" aria-hidden="true" />
                        {labelUtama}
                    </Button>
                )}
                {metode === 'rawbt' && (
                    // Tautan intent baru dibuat saat diklik agar isi struk (cetak ulang atau bukan) selalu terbaru.
                    <Button as="a" varian={ringkas ? 'garis' : 'utama'} ukuran={ukuran} href={tautanRawBt(keBase64(buatBytesStruk(struk)))} onClick={cetakRawBt} aria-label={`Cetak struk ${hasil.no_struk} lewat RawBT`}>
                        <Printer className="size-4" aria-hidden="true" />
                        {labelUtama}
                    </Button>
                )}
                {metode === 'browser' && (
                    <Button varian={ringkas ? 'garis' : 'utama'} ukuran={ukuran} onClick={cetakBrowser} aria-label={`Cetak struk ${hasil.no_struk}`}>
                        <Printer className="size-4" aria-hidden="true" />
                        {ringkas ? 'Cetak' : 'Cetak struk'}
                    </Button>
                )}

                {!ringkas && (
                    <>
                        {metode === 'bluetooth' && printer?.metode === 'bluetooth' && (
                            <Button varian="hantu" ukuran="kecil" onClick={() => cetakBluetooth(true)} disabled={mencetak}>Ganti printer</Button>
                        )}
                        {metode === 'bluetooth' && android && (
                            <Button as="a" varian="hantu" ukuran="kecil" href={tautanRawBt(keBase64(buatBytesStruk(struk)))} onClick={cetakRawBt}>Pakai RawBT</Button>
                        )}
                        {metode === 'rawbt' && bluetooth && (
                            <Button varian="hantu" ukuran="kecil" onClick={() => cetakBluetooth(true)} disabled={mencetak}>Pakai Bluetooth</Button>
                        )}
                        {metode !== 'browser' && (
                            <Button varian="hantu" ukuran="kecil" onClick={cetakBrowser} aria-label={`Cetak struk ${hasil.no_struk} lewat browser`}>Cetak lewat browser</Button>
                        )}
                    </>
                )}
            </div>
            {pesan && <Alert nada={pesan.nada}>{pesan.isi}</Alert>}
            {areaAktif && createPortal(
                <div className="area-cetak hidden print:block">
                    <StrukPreview struk={struk} />
                </div>,
                document.body,
            )}
        </div>
    );
}
