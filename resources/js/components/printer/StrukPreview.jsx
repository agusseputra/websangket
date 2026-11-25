import { susunStruk } from '../../lib/escpos';

/**
 * Pratinjau struk 58 mm. Barisnya sama dengan yang dikirim ke printer, ditampilkan seperti kertas thermal.
 */
export default function StrukPreview({ struk }) {
    return (
        <div className="struk-kertas w-fit max-w-full overflow-x-auto rounded bg-white px-3 py-4 text-black shadow-sm ring-1 ring-garis">
            <div className="font-mono text-[11px] leading-[1.45] whitespace-pre" aria-label="Pratinjau struk">
                {susunStruk(struk).map(({ teks, tebal }, indeks) => (
                    <div key={indeks} className={tebal ? 'font-bold' : undefined}>{teks || ' '}</div>
                ))}
            </div>
        </div>
    );
}
