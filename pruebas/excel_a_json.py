# Exporta las hojas REPORTE IMPRESIÓN y REPORTE LAMINADORA de un Excel «Base de
# datos impresión captura» a JSON, para pruebas/calculo.test.js.
#   python3 pruebas/excel_a_json.py "Base de datos impresión captura 2026.xlsx" /tmp/excel.json
# El JSON trae nombres de personas: no se sube al repositorio.
import sys, json, datetime, openpyxl
def conv(v):
    if isinstance(v, datetime.datetime): return v.strftime('%Y-%m-%d')
    if isinstance(v, datetime.time): return v.strftime('%H:%M')
    return v
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
out = {}
for sh in ['REPORTE IMPRESIÓN', 'REPORTE LAMINADORA']:
    if sh not in wb.sheetnames: continue
    rows = list(wb[sh].iter_rows(min_row=5, values_only=True))
    out[sh] = {'hdr': ['' if v is None else str(v) for v in rows[0]],
               'rows': [[conv(v) for v in r] for r in rows[1:] if any(v not in (None, '', 0) for v in r[:12])]}
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, default=str)
print({k: len(v['rows']) for k, v in out.items()})
