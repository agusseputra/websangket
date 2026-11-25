import { useMemo, useState } from 'react';
import StrukPreview from '../components/printer/StrukPreview';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import PageHeader from '../components/ui/PageHeader';
import usePrinterTersimpan from '../hooks/usePrinterTersimpan';
import { androidTersedia, cetakViaBluetooth, lupakanPrinter, pesanGagalCetak, simpanPrinter, tautanRawBt, webBluetoothTersedia } from '../lib/bluetooth';
import { buatBytesStruk, CONTOH_STRUK, keBase64 } from '../lib/escpos';

export default function UjiPrinter() {
    const [catatan, setCatatan] = useState([]);
    const [mencetak, setMencetak] = useState(false);
    const [hasil, setHasil] = useState(null);
    const printer = usePrinterTersimpan();

    const bytes = useMemo(() => buatBytesStruk(CONTOH_STRUK), []);
    const tersedia = webBluetoothTersedia();
    const android = androidTersedia();

    function catat(pesan) {
        setCatatan((sebelumnya) => [...sebelumnya, pesan]);
    }

    async function cetak(pilihUlang = false) {
        setCatatan([]);
        setHasil(null);
        setMencetak(true);

        try {
            const perangkat = await cetakViaBluetooth(bytes, catat, { pilihUlang });
            setHasil({ berhasil: true, pesan: `Data terkirim ke ${perangkat.name ?? 'printer'}. Printer ini dipakai otomatis saat mencetak struk pembayaran.` });
        } catch (error) {
            setHasil({ berhasil: false, pesan: pesanGagalCetak(error) });
        } finally {
            setMencetak(false);
        }
    }

    return (
        <>
            <PageHeader judul="Setting printer" deskripsi="Sambungkan printer thermal 58 mm sekali di HP ini. Struk pembayaran berikutnya langsung dicetak ke printer yang sama." />

            <Card judul="Printer di HP ini">
                {printer ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="font-medium">{printer.nama}</p>
                            <p className="text-sm text-redup">{printer.metode === 'rawbt' ? 'Lewat aplikasi RawBT (Bluetooth klasik)' : 'Lewat Web Bluetooth'}</p>
                        </div>
                        <Button varian="garis" ukuran="kecil" onClick={() => { lupakanPrinter(); setHasil(null); }}>Lupakan printer</Button>
                    </div>
                ) : (
                    <p className="text-sm text-redup">Belum ada printer. Cetak struk uji di bawah untuk menyambungkan printer.</p>
                )}
            </Card>

            <div className="grid items-start gap-6 lg:grid-cols-2">
                <div className="grid min-w-0 gap-6">
                    <Card judul="Cetak langsung lewat Bluetooth">
                        {tersedia ? (
                            <p className="text-sm text-redup">Nyalakan printer 58 mm. Saat pertama kali, pilih printer pada dialog browser.</p>
                        ) : (
                            <Alert>Browser ini tidak mendukung Web Bluetooth. Di iPhone, buka halaman ini lewat aplikasi Bluefy. Di Android, gunakan Chrome.</Alert>
                        )}
                        <div className="flex flex-wrap gap-2">
                            <Button onClick={() => cetak()} disabled={!tersedia || mencetak}>
                                {mencetak ? 'Mencetak...' : printer?.metode === 'bluetooth' ? `Cetak uji ke ${printer.nama}` : 'Cetak struk uji'}
                            </Button>
                            {printer?.metode === 'bluetooth' && (
                                <Button varian="garis" onClick={() => cetak(true)} disabled={!tersedia || mencetak}>Ganti printer</Button>
                            )}
                        </div>
                        {hasil && <Alert nada={hasil.berhasil ? 'berhasil' : 'gagal'}>{hasil.pesan}</Alert>}
                        {catatan.length > 0 && <pre className="overflow-x-auto rounded bg-kertas p-3 text-xs">{catatan.join('\n')}</pre>}
                    </Card>
                    <Card judul="Cadangan untuk Android">
                        <p className="text-sm text-redup">
                            Untuk printer Bluetooth klasik yang tidak muncul di dialog browser. Aplikasi RawBT harus sudah terpasang dan terhubung ke printer.
                            {!android && ' Hanya bisa dipakai di HP Android.'}
                        </p>
                        <Button
                            as="a"
                            varian="garis"
                            href={tautanRawBt(keBase64(bytes))}
                            onClick={() => {
                                simpanPrinter({ metode: 'rawbt', nama: 'RawBT' });
                                setHasil({ berhasil: true, pesan: 'Struk uji dikirim ke RawBT. Struk pembayaran berikutnya juga dicetak lewat RawBT.' });
                            }}
                        >
                            Kirim ke RawBT
                        </Button>
                    </Card>
                </div>
                <section className="grid min-w-0 gap-3">
                    <h2 className="font-semibold">Pratinjau struk 58 mm</h2>
                    <StrukPreview struk={CONTOH_STRUK} />
                </section>
            </div>
        </>
    );
}
