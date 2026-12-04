import type { MarkbookClass } from '../../engine/markbookTypes';

export interface BlankWallRegisterSheetProps {
  markbook: MarkbookClass;
}

/**
 * Strictly monochrome, ink-saving A4 Landscape Blank Wall Register.
 * Hidden on screen (.print-only-register) and rendered full-width under @media print.
 */
export function BlankWallRegisterSheet({
  markbook,
}: BlankWallRegisterSheetProps) {
  const rows =
    markbook.students.length > 0
      ? markbook.students.map((s) => ({ rollNo: s.rollNo, name: s.name }))
      : Array.from({ length: 20 }, (_, i) => ({ rollNo: i + 1, name: '' }));

  // Adjust cell height slightly for larger rosters so typical classes fit cleanly on 1 A4 Landscape page
  const compactRows = rows.length > 22;

  return (
    <section
      aria-label="Blank Wall Register Print Sheet"
      className="print-only-register bg-white text-[#111111]"
    >
      <style>{'@page { size: A4 landscape; margin: 10mm; }'}</style>

      {/* Monochrome Wall Chart Header */}
      <div className="mb-3 flex items-baseline justify-between border-b-2 border-[#111111] pb-1.5">
        <h1 className="text-[20px] font-bold tracking-[-0.02em] text-[#111111]">
          {markbook.title || 'Mental Maths'}
        </h1>
        <div className="flex items-baseline gap-6 text-[14px] font-semibold text-[#111111]">
          <span>Class: {markbook.className || '____'}</span>
          <span>Grade {markbook.grade}</span>
          <span className="font-normal">Term: ________</span>
        </div>
      </div>

      {/* Monochrome Marks Grid */}
      <table className="w-full border-collapse text-[#111111]">
        <thead>
          <tr>
            <th
              scope="col"
              className="w-[34px] border border-[#111111] px-1.5 py-1.5 text-center text-[12px] font-bold"
            >
              No.
            </th>
            <th
              scope="col"
              className="w-[215px] border border-[#111111] px-2.5 py-1.5 text-left text-[12px] font-bold"
            >
              Student Name
            </th>
            {markbook.tests.map((test) => (
              <th
                key={test.id}
                scope="col"
                className="tabular-nums border border-[#111111] px-1 py-1.5 text-center text-[12px] font-bold"
              >
                {test.label}
              </th>
            ))}
          </tr>
          <tr>
            <th
              colSpan={2}
              scope="row"
              className="border border-[#111111] px-2.5 py-1 text-right text-[11.5px] font-semibold"
            >
              Marks out of
            </th>
            {markbook.tests.map((test) => (
              <th
                key={test.id}
                scope="col"
                className="tabular-nums border border-[#111111] px-1 py-1 text-center text-[11.5px] font-bold"
              >
                {test.maxMarks}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.rollNo}>
              <td
                className={`tabular-nums border border-[#111111] px-1.5 text-center text-[11.5px] font-medium ${
                  compactRows ? 'py-1' : 'py-1.5'
                }`}
              >
                {row.rollNo}
              </td>
              <td
                className={`border border-[#111111] px-2.5 text-left text-[12px] font-medium ${
                  compactRows ? 'py-1' : 'py-1.5'
                }`}
              >
                {row.name}
              </td>
              {markbook.tests.map((test) => (
                <td
                  key={test.id}
                  className={`border border-[#111111] px-1 ${
                    compactRows ? 'h-[22px]' : 'h-[27px]'
                  }`}
                >
                  &nbsp;
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
