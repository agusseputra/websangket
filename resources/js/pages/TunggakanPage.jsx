import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Alert from '../components/ui/Alert';
import PageHeader from '../components/ui/PageHeader';
import Pagination from '../components/ui/Pagination';
import SelectField from '../components/ui/SelectField';
import TextField from '../components/ui/TextField';
import { JENIS_TAGIHAN } from '../config/tagihan';
import useDebouncedValue from '../hooks/useDebouncedValue';
import usePeriodeTahun from '../hooks/usePeriodeTahun';
import api from '../lib/api';
import { rupiah } from '../lib/format';
import { pesanGalat } from '../lib/galat';

function alamat(krama) {
    return [krama.perumahan, krama.nomor_rumah].filter(Boolean).join(' · ') || 'Belum diisi';
}

export default function TunggakanPage() {
    const [cari, setCari] = useState('');
    const [params] = useSearchParams();
    const [jenis, setJenis] = useState(params.get('jenis') ?? '');
    const [tahun, setTahun] = useState(params.get('tahun') ?? '');
    const [halaman, setHalaman] = useState(1);
    const [data, setData] = useState(null);
    const [galat, setGalat] = useState('');
    const cariTertunda = useDebouncedValue(cari);
    const { pilihanTahun } = usePeriodeTahun();

    useEffect(() => {
        setHalaman(1);
    }, [cariTertunda, jenis, tahun]);

    useEffect(() => {
        let batal = false;

        api.get('/tunggakan', { params: { q: cariTertunda || undefined, jenis: jenis || undefined, tahun: tahun || undefined, page: halaman } })
            .then((res) => {
                if (!batal) {
                    setGalat('');
                    setData(res.data);
                }
            })
            .catch((error) => {
                if (!batal) setGalat(pesanGalat(error, 'Tunggakan gagal dimuat.'));
            });

        return () => {
            batal = true;
        };
    }, [cariTertunda, jenis, tahun, halaman]);

    const labelTotal = `Total tunggakan${data?.meta.last_page > 1 ? ` (${data.meta.total} krama)` : ''}`;

    return (
        <>
            <PageHeader judul="Tunggakan" deskripsi={data ? `Total tunggakan ${rupiah(data.total)}` : 'Krama yang masih punya kewajiban.'} />
            <div className="grid gap-3 sm:grid-cols-3">
                <TextField id="cari-tunggakan" type="search" label="Cari nama" value={cari} onChange={(e) => setCari(e.target.value)} />
                <SelectField id="filter-jenis-tunggakan" label="Jenis tunggakan" kosong="Semua" value={jenis} onChange={(e) => setJenis(e.target.value)} pilihan={JENIS_TAGIHAN} />
                <SelectField id="filter-tahun-tunggakan" label="Periode tahun" kosong="Semua" value={tahun} onChange={(e) => setTahun(e.target.value)} pilihan={pilihanTahun} />
            </div>
            {galat && <Alert nada="gagal" role="alert">{galat}</Alert>}
            {data && data.data.length === 0 && <p className="rounded border border-garis bg-panel p-6 text-center text-redup">Tidak ada tunggakan.</p>}
            {data && data.data.length > 0 && (
                <>
                    <div className="overflow-x-auto rounded border border-garis bg-panel">
                        <table className="w-full text-sm">
                            <caption className="sr-only">Daftar krama yang masih punya tunggakan</caption>
                            <thead className="border-b border-garis bg-kertas text-left text-xs font-semibold tracking-wide text-redup uppercase">
                                <tr>
                                    <th scope="col" className="w-10 px-3 py-2 text-right">No</th>
                                    <th scope="col" className="px-3 py-2">Nama</th>
                                    <th scope="col" className="hidden px-3 py-2 sm:table-cell">Alamat</th>
                                    <th scope="col" className="px-3 py-2 text-right">Tunggakan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-garis">
                                {data.data.map((krama, indeks) => (
                                    <tr key={krama.id} className="hover:bg-kertas">
                                        <td className="px-3 py-2 text-right text-redup tabular-nums">{(data.meta.from ?? 1) + indeks}</td>
                                        <td className="px-3 py-2">
                                            <Link to={`/krama/${krama.id}/bayar`} className="font-medium break-words text-utama hover:underline" title="Buka pembayaran">
                                                {krama.nama}
                                            </Link>
                                            {/* Di layar sempit kolom alamat disembunyikan, jadi alamat tampil di bawah nama. */}
                                            <span className="block text-xs text-redup sm:hidden">{alamat(krama)}</span>
                                        </td>
                                        <td className="hidden px-3 py-2 text-redup sm:table-cell">{alamat(krama)}</td>
                                        <td className="px-3 py-2 text-right font-semibold whitespace-nowrap tabular-nums">{rupiah(krama.tunggakan)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="border-t-2 border-garis font-semibold">
                                <tr>
                                    {/* Jumlah kolom berbeda karena kolom alamat disembunyikan di layar sempit. */}
                                    <td colSpan={2} className="px-3 py-2 text-right sm:hidden">{labelTotal}</td>
                                    <td colSpan={3} className="hidden px-3 py-2 text-right sm:table-cell">{labelTotal}</td>
                                    <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{rupiah(data.total)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <Pagination meta={data.meta} onPindah={setHalaman} />
                </>
            )}
        </>
    );
}
