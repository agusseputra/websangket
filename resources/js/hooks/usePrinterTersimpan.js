import { useEffect, useState } from 'react';
import { printerTersimpan } from '../lib/bluetooth';

/** Printer terakhir yang dipakai di HP ini, ikut berubah saat printer diganti di halaman lain. */
export default function usePrinterTersimpan() {
    const [printer, setPrinter] = useState(printerTersimpan);

    useEffect(() => {
        const perbarui = () => setPrinter(printerTersimpan());

        window.addEventListener('printer-berubah', perbarui);
        window.addEventListener('storage', perbarui);

        return () => {
            window.removeEventListener('printer-berubah', perbarui);
            window.removeEventListener('storage', perbarui);
        };
    }, []);

    return printer;
}
